"use client";
import { useEffect, useRef, type Dispatch } from "react";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import { requestReview } from "./requestReview";
import { canSend, hasWords, type StoryAction, type StoryState } from "./storyReducer";

const brokeMessage = "The connection dropped before the AI review finished. Try again.";

export function useReview(story: StoryState, dispatch: Dispatch<StoryAction>, kind: DraftKind) {
    const controllerRef = useRef<AbortController | null>(null);
    const isChecking = story.sendCheck.status === "running";
    const isRunning = story.review.status === "running" || isChecking;

    useEffect(() => {
        if (!isRunning) controllerRef.current?.abort();
    }, [isRunning]);

    useEffect(() => () => controllerRef.current?.abort(), []);

    async function run(name: "review" | "send") {
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;

        function finish(action: StoryAction) {
            if (!controller.signal.aborted) dispatch(action);
        }

        dispatch({ type: `${name}Start` });

        try {
            const result = await requestReview(story.parts, kind, controller.signal);
            finish(
                "findings" in result
                    ? { type: `${name}Done`, findings: result.findings }
                    : { type: `${name}Error`, message: result.problem },
            );
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error(error);
            finish({ type: `${name}Error`, message: brokeMessage });
        }
    }

    function askForReview() {
        if (!isChecking && story.parts.some(hasWords)) run("review");
    }

    function askToSend() {
        if (!isChecking && canSend(story)) run("send");
    }

    return { askForReview, askToSend };
}
