"use client";
import { useEffect, useRef, useState } from "react";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import { readDraftEvents } from "@/lib/draft/draftEvents";
import { getPendingFiles } from "@/lib/draft/pendingFiles";

export type DraftBrief = {
    kind: DraftKind;
    product: string;
    detail: string;
    force?: string;
};

export type DraftStreamState =
    | { status: "loading" }
    | { status: "streaming"; draft: string }
    | { status: "done"; draft: string; stopReason: string | null }
    | { status: "stopped"; draft: string }
    | { status: "error"; draft: string; message: string };

const brokeMessage = "The connection dropped partway through. What was written so far is kept. Try again.";

export function useDraftStream({ kind, product, detail, force }: DraftBrief) {
    const [state, setState] = useState<DraftStreamState>({ status: "loading" });
    const [attempt, setAttempt] = useState(0);
    const controllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        controllerRef.current = controller;
        let draft = "";
        let finished = false;

        async function requestDraft() {
            setState({ status: "loading" });

            try {
                const form = new FormData();
                form.append("kind", kind);
                form.append("product", product);
                form.append("detail", detail);
                if (force) form.append("force", force);
                for (const file of getPendingFiles()) {
                    form.append("files", file);
                }

                const response = await fetch("/api/draft", {
                    method: "POST",
                    body: form,
                    signal: controller.signal,
                });

                if (!response.ok) {
                    const data = await response.json().catch(() => null);
                    setState({ status: "error", draft, message: data?.error ?? `Server said ${response.status}` });
                    return;
                }

                await readDraftEvents(response.body!, (event) => {
                    if (event.type === "text") {
                        draft += event.text;
                        setState({ status: "streaming", draft });
                    } else if (event.type === "done") {
                        finished = true;
                        setState({ status: "done", draft, stopReason: event.stopReason });
                    } else {
                        finished = true;
                        setState({ status: "error", draft, message: event.message });
                    }
                });

                if (!finished) {
                    setState({ status: "error", draft, message: brokeMessage });
                }
            } catch (error) {
                if (controller.signal.aborted) {
                    if (controller.signal.reason === "stopped") setState({ status: "stopped", draft });
                    return;
                }
                console.error(error);
                setState({ status: "error", draft, message: brokeMessage });
            }
        }

        requestDraft();
        return () => controller.abort();
    }, [kind, product, detail, force, attempt]);

    function stop() {
        controllerRef.current?.abort("stopped");
    }

    function tryAgain() {
        setAttempt((count) => count + 1);
    }

    const draft = state.status === "loading" ? "" : state.draft;
    const writing = state.status === "loading" || state.status === "streaming";

    return { state, draft, writing, stop, tryAgain };
}
