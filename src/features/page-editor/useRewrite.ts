"use client";
import { useEffect, useRef, type Dispatch } from "react";
import type { RewriteTask } from "@/lib/draft/buildPartPrompt";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import { readDraftEvents } from "@/lib/draft/draftEvents";
import type { StoryAction, StoryState } from "./storyReducer";
import { toPartRequest } from "./toPartRequest";

const brokeMessage = "The connection dropped before the AI finished. Your text hasn’t changed. Try another.";
const cutOffMessage = "The AI was cut off before the end. Your text hasn’t changed. Try another.";
const refusalMessage = "The AI declined to change this part. Your text hasn’t changed.";

export function useRewrite(story: StoryState, dispatch: Dispatch<StoryAction>, kind: DraftKind) {
    const controllerRef = useRef<AbortController | null>(null);
    const isWriting = story.rewrites.some(({ status }) => status === "writing");

    useEffect(() => {
        if (!isWriting) controllerRef.current?.abort();
    }, [isWriting]);

    useEffect(() => () => controllerRef.current?.abort(), []);

    async function askForRewrite(partId: string, task: RewriteTask) {
        const body = toPartRequest(story.parts, partId, task, kind);
        if (!body) return;

        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;
        let finished = false;

        function finish(action: StoryAction) {
            if (finished || controller.signal.aborted) return;
            finished = true;
            dispatch(action);
        }

        dispatch({ type: "rewriteStart", partId, task, kind });

        try {
            const response = await fetch("/api/rewrite", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: controller.signal,
            });

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                finish({ type: "rewriteError", message: data?.error ?? `Server said ${response.status}` });
                return;
            }

            await readDraftEvents(response.body!, (event) => {
                if (controller.signal.aborted) return;
                if (event.type === "text") {
                    dispatch({ type: "rewriteText", text: event.text });
                } else if (event.type === "error") {
                    finish({ type: "rewriteError", message: event.message });
                } else if (event.stopReason === "end_turn") {
                    finish({ type: "rewriteDone" });
                } else {
                    finish({
                        type: "rewriteError",
                        message: event.stopReason === "refusal" ? refusalMessage : cutOffMessage,
                    });
                }
            });

            finish({ type: "rewriteError", message: brokeMessage });
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error(error);
            finish({ type: "rewriteError", message: brokeMessage });
        }
    }

    function stopRewrite() {
        controllerRef.current?.abort();
        dispatch({ type: "rewriteStop" });
    }

    return { askForRewrite, stopRewrite };
}
