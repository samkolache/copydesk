"use client";
import { useEffect, useRef, useState } from "react";
import { checkDraft } from "@/lib/draft/checkDraft";
import { readDraftEvents } from "@/lib/draft/draftEvents";
import { findPlaceholders } from "@/lib/draft/findPlaceholders";
import { parseDraft, type PartType } from "@/lib/draft/parseDraft";
import { getPendingFiles } from "@/lib/draft/pendingFiles";

const labels: Record<PartType, string> = {
    headline: "Headline",
    subhead: "Subhead",
    dateline: "Dateline",
    section: "Section",
    bullet: "Bullet",
    quote: "Quote",
    attribution: "Said by",
    caption: "Caption",
    paragraph: "Paragraph",
    unknown: "Unknown",
};

const brokeMessage = "The connection dropped partway through. What was written so far is kept. Try again.";

type LabDraftProps = {
    kind: "newsroom" | "story";
    product: string;
    detail: string;
    force?: string;
};

type State =
    | { status: "loading" }
    | { status: "streaming"; draft: string }
    | { status: "done"; draft: string; stopReason: string | null }
    | { status: "stopped"; draft: string }
    | { status: "error"; draft: string; message: string };

function doneMessage(stopReason: string | null) {
    if (stopReason === "max_tokens") return "The draft was cut off before the end. Try again.";
    if (stopReason === "refusal") return "The AI declined to write this draft. Change the brief and try again.";
    return "Done";
}

export default function LabDraft({ kind, product, detail, force }: LabDraftProps) {
    const [state, setState] = useState<State>({ status: "loading" });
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

    const writing = state.status === "loading" || state.status === "streaming";
    const draft = state.status === "loading" ? "" : state.draft;
    const parts = parseDraft(draft);
    const placeholders = findPlaceholders(draft);
    const checks = state.status === "done" ? checkDraft(parts, kind) : [];

    return (
        <section>
            <h2>Draft</h2>

            {state.status === "loading" && <p>Claude is writing…</p>}
            {state.status === "streaming" && <p>Writing…</p>}
            {state.status === "done" && <p role="status">{doneMessage(state.stopReason)}</p>}
            {state.status === "stopped" && <p role="status">Stopped. What was written so far is kept.</p>}
            {state.status === "error" && <p role="alert">{state.message}</p>}

            {writing ? (
                <button type="button" onClick={stop}>Stop</button>
            ) : (
                <button type="button" onClick={tryAgain}>Try again</button>
            )}

            {parts.map((part, index) => (
                <div key={index}>
                    <small>{labels[part.type]}</small>
                    <div>{part.text}</div>
                </div>
            ))}

            {placeholders.length > 0 && (
                <>
                    <h3>To fill in ({placeholders.length})</h3>
                    <ul>
                        {placeholders.map((placeholder, index) => (
                            <li key={index}>{placeholder.label}: {placeholder.need}</li>
                        ))}
                    </ul>
                </>
            )}

            {checks.length > 0 && (
                <>
                    <h3>Checks</h3>
                    <ul>
                        {checks.map((check) => (
                            <li key={check.rule}>
                                {check.passed ? "Pass" : "Fail"}: {check.rule}
                                {check.problems.length > 0 && (
                                    <ul>
                                        {check.problems.map((problem) => <li key={problem}>{problem}</li>)}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
