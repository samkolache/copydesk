"use client";
import { useRef, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import type { RewriteTask } from "@/lib/draft/buildPartPrompt";
import type { Flag, StoryPart } from "./placeholderStory";
import ReviewSidebar from "./review-sidebar/ReviewSidebar";
import { hasFinishedSuggestions, hasSuggestions, type PartField, type Rewrite } from "./storyReducer";
import StoryCard from "./story-card/StoryCard";
import styles from "./EditorScreen.module.css";

type EditorScreenProps = {
    kindLabel: string;
    date: { iso: string; label: string };
    banner: ComponentProps<typeof StoryCard>["banner"];
    action?: ComponentProps<typeof StoryCard>["action"];
    status: string;
    voice: string;
    parts: StoryPart[];
    flags: Flag[];
    selectedPartId: string | null;
    canEdit: boolean;
    canUndo: boolean;
    onSelectPart: (partId: string) => void;
    onEditPart: (partId: string, field: PartField, value: string) => void;
    onClosePart: () => void;
    onAcceptPart: (partId: string) => void;
    onRejectPart: (partId: string) => void;
    onUseSuggestion: (flagId: string) => void;
    onKeepFlag: (flagId: string) => void;
    onAcceptAll: () => void;
    onDiscardAll: () => void;
    onUndo: () => void;
    rewrite: Rewrite | null;
    onRewrite: (partId: string, task: RewriteTask) => void;
    onStopRewrite: () => void;
    onAcceptRewrite: () => void;
    onRejectRewrite: () => void;
};

export default function EditorScreen({
    kindLabel,
    date,
    banner,
    action,
    status,
    voice,
    parts,
    flags,
    selectedPartId,
    canEdit,
    canUndo,
    onSelectPart,
    onEditPart,
    onClosePart,
    onAcceptPart,
    onRejectPart,
    onUseSuggestion,
    onKeepFlag,
    onAcceptAll,
    onDiscardAll,
    onUndo,
    rewrite,
    onRewrite,
    onStopRewrite,
    onAcceptRewrite,
    onRejectRewrite,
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

    function handleAccept(partId: string) {
        focusSelectedPart();
        onAcceptPart(partId);
    }

    function handleReject(partId: string) {
        const buttons = Array.from(
            stageRef.current?.querySelectorAll<HTMLButtonElement>("[aria-pressed]") ?? [],
        );
        const index = parts.findIndex((part) => part.id === partId);
        (buttons[index + 1] ?? buttons[index - 1])?.focus();
        onRejectPart(partId);
    }

    function handleShow(partId: string) {
        if (partId !== selectedPartId) flushSync(() => onSelectPart(partId));
        stageRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });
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
                canAcceptAll={hasFinishedSuggestions(parts)}
                canDiscardAll={hasSuggestions(parts)}
                canUndo={canUndo}
                canSend={canEdit && !hasSuggestions(parts)}
                flags={flags}
                selectedPart={selectedPart}
                onEditPart={onEditPart}
                onClosePart={handleClose}
                onAcceptPart={handleAccept}
                onRejectPart={handleReject}
                onUseSuggestion={onUseSuggestion}
                onKeepFlag={onKeepFlag}
                onShowPart={handleShow}
                onAcceptAll={onAcceptAll}
                onDiscardAll={onDiscardAll}
                onUndo={onUndo}
                rewrite={rewrite}
                onRewrite={onRewrite}
                onStopRewrite={onStopRewrite}
                onAcceptRewrite={onAcceptRewrite}
                onRejectRewrite={onRejectRewrite}
            />
        </div>
    );
}
