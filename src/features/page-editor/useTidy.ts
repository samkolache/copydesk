"use client";
import { useEffect, type Dispatch } from "react";
import type { DraftBrief } from "@/hooks/useDraftStream";
import { getPendingFiles } from "@/lib/draft/pendingFiles";
import { requestReview } from "./requestReview";
import type { StoryAction, StoryState } from "./storyReducer";

const maxWait = 30_000;

export function useTidy({ isTidying, parts }: StoryState, dispatch: Dispatch<StoryAction>, brief: DraftBrief) {
    const { kind, product, detail } = brief;

    useEffect(() => {
        if (!isTidying) return;
        const controller = new AbortController();
        const timer = setTimeout(() => dispatch({ type: "tidyStop" }), maxWait);

        requestReview(parts, kind, controller.signal, { product, detail, files: getPendingFiles() })
            .then((result) => {
                if (controller.signal.aborted) return;
                dispatch("findings" in result ? { type: "tidyDone", findings: result.findings, kind } : { type: "tidyStop" });
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                console.error(error);
                dispatch({ type: "tidyStop" });
            });

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [isTidying, parts, kind, product, detail, dispatch]);
}
