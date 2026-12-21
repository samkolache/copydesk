"use client";
import { useDraftStream, type DraftBrief } from "@/hooks/useDraftStream";
import { checkDraft } from "@/lib/draft/checkDraft";
import { findPlaceholders } from "@/lib/draft/findPlaceholders";
import { parseDraft, type PartType } from "@/lib/draft/parseDraft";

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

type LabDraftProps = DraftBrief;

function doneMessage(stopReason: string | null) {
    if (stopReason === "max_tokens") return "The draft was cut off before the end. Try again.";
    if (stopReason === "refusal") return "The AI declined to write this draft. Change the brief and try again.";
    return "Done";
}

export default function LabDraft(brief: LabDraftProps) {
    const { state, draft, writing, stop, tryAgain } = useDraftStream(brief);
    const { kind } = brief;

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
