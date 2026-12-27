"use client";
import { useReducer } from "react";
import EditorScreen from "./EditorScreen";
import { placeholderStory } from "./placeholderStory";
import { emptyStory, openFlags, storyReducer } from "./storyReducer";

const { kindLabel, date, voice, parts, flags } = placeholderStory;

export default function PlaceholderEditor() {
    const [story, dispatch] = useReducer(storyReducer, { ...emptyStory, parts, flags });

    return (
        <EditorScreen
            kindLabel={kindLabel}
            date={date}
            banner={{
                variant: "primary",
                text: "This is an AI draft. Read it through, then Accept all, or click any part to check it first.",
            }}
            status="Read the draft. Accept all, or click a part to check it first."
            voice={voice}
            hasAiDraft
            canEdit
            parts={story.parts}
            flags={openFlags(story)}
            selectedPartId={story.selectedPartId}
            onSelectPart={(partId) => dispatch({ type: "select", partId })}
            onEditPart={(partId, field, value) => dispatch({ type: "edit", partId, field, value })}
            onClosePart={() => dispatch({ type: "close" })}
        />
    );
}
