"use client";
import { useEffect, useRef, type Dispatch } from "react";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import type { ReviewRequest } from "@/lib/draft/buildReviewPrompt";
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
        const parts = story.parts.filter(hasWords);
        if (parts.length === 0) return;

        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;

        const body: ReviewRequest = {
            kind,
            parts: parts.map(({ id, kind: type, text, heading, dateline, attribution }) => ({
                id,
                type,
                text,
                heading,
                dateline,
                attribution,
            })),
        };

        function finish(action: StoryAction) {
            if (!controller.signal.aborted) dispatch(action);
        }

        dispatch({ type: "reviewStart" });

        try {
            const response = await fetch("/api/review", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: controller.signal,
            });
            const data = await response.json().catch(() => null);

            if (response.ok && Array.isArray(data?.findings)) {
                finish({ type: "reviewDone", findings: data.findings });
            } else {
                finish({ type: "reviewError", message: data?.error ?? `Server said ${response.status}` });
            }
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error(error);
            finish({ type: "reviewError", message: brokeMessage });
        }
    }

    return { askForReview };
}
