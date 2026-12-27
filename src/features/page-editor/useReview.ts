"use client";
import { useEffect, useRef, type Dispatch } from "react";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import { requestReview } from "./requestReview";
import { hasWords, type StoryAction, type StoryState } from "./storyReducer";

const brokeMessage = "The connection dropped before the AI review finished. Try again.";

export function useReview(story: StoryState, dispatch: Dispatch<StoryAction>, kind: DraftKind) {
    const controllerRef = useRef<AbortController | null>(null);
    const isRunning = story.review.status === "running";

    useEffect(() => {
        if (!isRunning) controllerRef.current?.abort();
    }, [isRunning]);

    useEffect(() => () => controllerRef.current?.abort(), []);

    async function askForReview() {
        if (!story.parts.some(hasWords)) return;

        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;

        function finish(action: StoryAction) {
            if (!controller.signal.aborted) dispatch(action);
        }

        dispatch({ type: "reviewStart" });

        try {
            const result = await requestReview(story.parts, kind, controller.signal);
            finish(
                "findings" in result
                    ? { type: "reviewDone", findings: result.findings }
                    : { type: "reviewError", message: result.problem },
            );
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error(error);
            finish({ type: "reviewError", message: brokeMessage });
        }
    }

    return { askForReview };
}
