"use client";
import { useEffect, useRef, type Dispatch } from "react";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import { readDraftEvents, type ChatEvent } from "@/lib/draft/draftEvents";
import type { StoryAction, StoryState } from "./storyReducer";
import { toChatRequest } from "./toChatRequest";

const brokeMessage = "The connection dropped before the AI finished. Your story hasn’t changed. Ask again.";
const cutOffMessage = "The AI was cut off before the end. Your story hasn’t changed. Ask again.";
const refusalMessage = "The AI declined to answer this. Your story hasn’t changed.";
const emptyMessage = "The AI sent back an empty answer. Ask again.";

export function useChat(story: StoryState, dispatch: Dispatch<StoryAction>, kind: DraftKind) {
    const controllerRef = useRef<AbortController | null>(null);
    const isAnswering = story.chat.at(-1)?.status === "answering";

    useEffect(() => {
        if (!isAnswering) controllerRef.current?.abort();
    }, [isAnswering]);

    useEffect(() => () => controllerRef.current?.abort(), []);

    async function ask(text: string) {
        const question = text.trim();
        if (!question || isAnswering) return;

        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;
        let finished = false;
        let hasReply = false;

        function finish(action: StoryAction) {
            if (finished || controller.signal.aborted) return;
            finished = true;
            dispatch(action);
        }

        dispatch({ type: "chatAsk", question, kind });

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(toChatRequest(story, question, kind)),
                signal: controller.signal,
            });

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                finish({ type: "chatError", message: data?.error ?? `Server said ${response.status}` });
                return;
            }

            await readDraftEvents<ChatEvent>(response.body!, (event) => {
                if (controller.signal.aborted) return;
                if (event.type === "text") {
                    hasReply ||= event.text.trim() !== "";
                    dispatch({ type: "chatText", text: event.text });
                } else if (event.type === "error") {
                    finish({ type: "chatError", message: event.message });
                } else if (event.stopReason === "end_turn" || event.stopReason === "tool_use") {
                    const { edits, skipped } = event;
                    const isEmpty = !hasReply && edits.length === 0 && skipped.length === 0;
                    finish(isEmpty ? { type: "chatError", message: emptyMessage } : { type: "chatDone", edits, skipped });
                } else {
                    finish({
                        type: "chatError",
                        message: event.stopReason === "refusal" ? refusalMessage : cutOffMessage,
                    });
                }
            });

            finish({ type: "chatError", message: brokeMessage });
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error(error);
            finish({ type: "chatError", message: brokeMessage });
        }
    }

    function stopAnswer() {
        controllerRef.current?.abort();
        dispatch({ type: "chatStop" });
    }

    return { ask, stopAnswer };
}
