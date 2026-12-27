"use client";
import { useRef, type ComponentProps } from "react";
import type { Flag, StoryPart } from "./placeholderStory";
import ReviewSidebar from "./review-sidebar/ReviewSidebar";
import type { PartField } from "./storyReducer";
import StoryCard from "./story-card/StoryCard";
import styles from "./EditorScreen.module.css";

type EditorScreenProps = {
    kindLabel: string;
    date: { iso: string; label: string };
    banner: ComponentProps<typeof StoryCard>["banner"];
    action?: ComponentProps<typeof StoryCard>["action"];
    status: string;
    voice: string;
    hasAiDraft: boolean;
    parts: StoryPart[];
    flags: Flag[];
    selectedPartId: string | null;
    canEdit: boolean;
    onSelectPart: (partId: string) => void;
    onEditPart: (partId: string, field: PartField, value: string) => void;
    onClosePart: () => void;
};

export default function EditorScreen({
    kindLabel,
    date,
    banner,
    action,
    status,
    voice,
    hasAiDraft,
    parts,
    flags,
    selectedPartId,
    canEdit,
    onSelectPart,
    onEditPart,
    onClosePart,
}: EditorScreenProps) {
    const selectedPart = parts.find((part) => part.id === selectedPartId) ?? null;
    const stageRef = useRef<HTMLDivElement>(null);

    function focusSelectedPart() {
        stageRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    }

    function handleSelect(partId: string) {
        if (partId === selectedPartId) focusSelectedPart();
        onSelectPart(partId);
    }

    function handleClose() {
        focusSelectedPart();
        onClosePart();
    }

    return (
        <div className={styles.screen}>
            <div ref={stageRef} className={styles.stage}>
                <StoryCard
                    kindLabel={kindLabel}
                    date={date}
                    banner={banner}
                    action={action}
                    parts={parts}
                    flags={flags}
                    selectedPartId={selectedPartId}
                    canEdit={canEdit}
                    onSelectPart={handleSelect}
                    onAdd={(kind) => console.log("add", kind)}
                />
            </div>
            <ReviewSidebar
                status={status}
                voice={voice}
                hasAiDraft={hasAiDraft}
                flags={flags}
                selectedPart={selectedPart}
                onEditPart={onEditPart}
                onClosePart={handleClose}
            />
        </div>
    );
}
