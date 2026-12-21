"use client";
import { useDraftStream, type DraftBrief, type DraftStreamState } from "@/hooks/useDraftStream";
import { parseDraft } from "@/lib/draft/parseDraft";
import DraftCard from "./draft-card/DraftCard";

type PageEditorProps = DraftBrief & {
    date: { iso: string; label: string };
};

const kindLabels = {
    newsroom: "Newsroom post",
    story: "Story",
} as const;

function bannerFor(state: DraftStreamState) {
    switch (state.status) {
        case "loading":
        case "streaming":
            return { variant: "primary", text: "AI is creating your draft..." } as const;
        case "stopped":
            return { variant: "warning", text: "Stopped. What was written so far is kept." } as const;
        case "error":
            return { variant: "error", text: state.message } as const;
        case "done":
            if (state.stopReason === "max_tokens") {
                return { variant: "warning", text: "The draft was cut off before the end. Try again." } as const;
            }
            if (state.stopReason === "refusal") {
                return { variant: "warning", text: "The AI declined to write this draft. Change the brief and try again." } as const;
            }
            return {
                variant: "primary",
                text: "This is an AI draft. Read it through, then Accept all, or click any part to check it first.",
            } as const;
    }
}

export default function PageEditor({ date, ...brief }: PageEditorProps) {
    const { state, draft, writing, stop, tryAgain } = useDraftStream(brief);

    const finishedWell = state.status === "done" && state.stopReason === "end_turn";
    const action = writing
        ? { label: "Stop", onClick: stop }
        : finishedWell
          ? undefined
          : { label: "Try again", onClick: tryAgain };

    return (
        <DraftCard
            parts={parseDraft(draft)}
            kindLabel={kindLabels[brief.kind]}
            date={date}
            banner={bannerFor(state)}
            action={action}
        />
    );
}
