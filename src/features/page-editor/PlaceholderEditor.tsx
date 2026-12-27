"use client";
import { useReducer } from "react";
import { aiDraft, yourDraft } from "./draftMessages";
import EditorScreen from "./EditorScreen";
import { placeholderStory } from "./placeholderStory";
import { canSend, emptyStory, hasSuggestions, openFlags, storyReducer, summarize, unreviewedParts } from "./storyReducer";
import { useChat } from "./useChat";
import { useReview } from "./useReview";
import { useRewrite } from "./useRewrite";

const { kindLabel, date, voice, parts, flags } = placeholderStory;

export default function PlaceholderEditor() {
    const [story, dispatch] = useReducer(
        storyReducer,
        storyReducer(emptyStory, { type: "load", parts, flags, cutOff: false }),
    );
    const { askForRewrite, stopRewrite } = useRewrite(story, dispatch, "newsroom");
    const { askForReview, askToSend } = useReview(story, dispatch, "newsroom");
    const { ask, stopAnswer } = useChat(story, dispatch, "newsroom");
    const messages = hasSuggestions(story.parts) ? aiDraft : yourDraft;

    return (
        <EditorScreen
            kindLabel={kindLabel}
            date={date}
            banner={messages.banner}
            draft={{ status: "ready" }}
            status={messages.status}
            voice={voice}
            canEdit
            canUndo={story.past.length > 0}
            canSend={canSend(story)}
            summary={story.sent ? summarize(story) : null}
            parts={story.parts}
            flags={openFlags(story)}
            selectedPartId={story.selectedPartId}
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
