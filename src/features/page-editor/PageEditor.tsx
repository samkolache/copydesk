"use client";
import { useEffect, useReducer } from "react";
import { useDraftStream, type DraftBrief, type DraftStreamState } from "@/hooks/useDraftStream";
import { parseDraft } from "@/lib/draft/parseDraft";
import type { DraftStatus } from "./announcements";
import { aiDraft, tidyingDraft, yourDraft } from "./draftMessages";
import EditorScreen from "./EditorScreen";
import { canSend, emptyStory, hasSuggestions, openFlags, storyReducer, summarize, unreviewedParts } from "./storyReducer";
import { forDisplay, toFlags, toStoryParts } from "./toStory";
import { useChat } from "./useChat";
import { useReview } from "./useReview";
import { useRewrite } from "./useRewrite";
import { useTidy } from "./useTidy";

type PageEditorProps = DraftBrief & {
    date: { iso: string; label: string };
};

const kindLabels = {
    newsroom: "Newsroom post",
    story: "Story",
} as const;

const voices = {
    newsroom: "Voice: newsroom post. Dateline first, facts, a quote with “said”, then price and availability.",
    story: "Voice: story. A clear lead, short sections, and quotes that sound like real people.",
} as const;

function statusFor(state: DraftStreamState) {
    switch (state.status) {
        case "loading":
        case "streaming":
            return "AI is writing your draft. You can read along.";
        case "done":
            return state.stopReason === "end_turn" ? aiDraft.status : "Read what was written, or try again.";
        default:
            return "Read what was written, or try again.";
    }
}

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
            return aiDraft.banner;
    }
}

function draftFor(state: DraftStreamState, isTidying: boolean): DraftStatus {
    if (isTidying) return { status: "tidying" };
    switch (state.status) {
        case "loading":
        case "streaming":
            return { status: "writing" };
        case "stopped":
            return { status: "ended", message: "Stopped. Your draft so far is kept." };
        case "error":
            return { status: "ended", message: `Draft failed. ${state.message}` };
        case "done":
            return state.stopReason === "end_turn"
                ? { status: "ready" }
                : { status: "ended", message: bannerFor(state).text };
    }
}

export default function PageEditor({ date, ...brief }: PageEditorProps) {
    const { state, draft, writing, stop, tryAgain } = useDraftStream(brief);
    const [story, dispatch] = useReducer(storyReducer, emptyStory);
    const { askForRewrite, stopRewrite } = useRewrite(story, dispatch, brief.kind);
    const { askForReview, askToSend } = useReview(story, dispatch, brief.kind);
    const { ask, stopAnswer } = useChat(story, dispatch, brief.kind);
    useTidy(story, dispatch, brief);
    const finishedWell = state.status === "done" && state.stopReason === "end_turn";

    useEffect(() => {
        if (writing) {
            dispatch({ type: "clear" });
            return;
        }
        const parts = toStoryParts(parseDraft(draft));
        dispatch({ type: "load", parts: forDisplay(parts), flags: toFlags(parts), cutOff: !finishedWell, tidy: finishedWell });
    }, [writing, draft, finishedWell]);

    function handleTryAgain() {
        if (story.past.length > 0 && !window.confirm("Try again? The new draft will replace your changes.")) return;
        tryAgain();
    }

    const isLoaded = !writing && story.parts.length > 0;
    const parts = isLoaded ? story.parts : forDisplay(toStoryParts(parseDraft(draft)));
    const isTidying = finishedWell && parts.length > 0 && (!isLoaded || story.isTidying);
    const canEdit = isLoaded && !isTidying;
    const isYours = canEdit && !hasSuggestions(story.parts);
    const messages = isTidying ? tidyingDraft : isYours ? yourDraft : { banner: bannerFor(state), status: statusFor(state) };

    function actionFor() {
        if (writing) return { label: "Stop", onClick: stop };
        if (isTidying) return { label: "Stop", onClick: () => dispatch({ type: "tidyStop" }) };
        return finishedWell ? undefined : { label: "Try again", onClick: handleTryAgain };
    }

    return (
        <EditorScreen
            kindLabel={kindLabels[brief.kind]}
            date={date}
            banner={messages.banner}
            action={actionFor()}
            draft={draftFor(state, isTidying)}
            status={messages.status}
            voice={voices[brief.kind]}
            canEdit={canEdit}
            canUndo={story.past.length > 0}
            canSend={canEdit && canSend(story)}
            summary={story.sent ? summarize(story) : null}
            parts={parts}
            flags={canEdit ? openFlags(story) : []}
            selectedPartId={canEdit ? story.selectedPartId : null}
            onSelectPart={(partId) => dispatch({ type: "select", partId })}
            onEditPart={(partId, field, value) => dispatch({ type: "edit", partId, field, value })}
            onClosePart={() => dispatch({ type: "close" })}
            onAcceptPart={(partId) => dispatch({ type: "accept", partId })}
            onRejectPart={(partId) => dispatch({ type: "reject", partId })}
            onAddPart={(kind) => dispatch({ type: "add", kind })}
            onMovePart={(partId, direction) => dispatch({ type: "move", partId, direction })}
            onDeletePart={(partId) => dispatch({ type: "delete", partId })}
            onUseSuggestion={(flagId) => dispatch({ type: "useSuggestion", flagId })}
            onKeepFlag={(flagId) => dispatch({ type: "keep", flagId })}
            onAcceptAll={() => dispatch({ type: "acceptAll" })}
            onDiscardAll={() => dispatch({ type: "discardAll" })}
            onUndo={() => dispatch({ type: "undo" })}
            onSend={askToSend}
            onBackToEditing={() => dispatch({ type: "backToEditing" })}
            review={story.review}
            unreviewed={unreviewedParts(story)}
            sendCheck={story.sendCheck}
            onReview={askForReview}
            rewrites={story.rewrites}
            onRewrite={askForRewrite}
            onStopRewrite={stopRewrite}
            onAcceptRewrite={(partId) => dispatch({ type: "rewriteAccept", partId })}
            onRejectRewrite={(partId) => dispatch({ type: "rewriteReject", partId })}
            chat={story.chat}
            onAsk={ask}
            onStopAnswer={stopAnswer}
        />
    );
}
