"use client";
import { useRef, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import type { RewriteTask } from "@/lib/draft/buildPartPrompt";
import { sentBanner } from "./draftMessages";
import type { Flag, StoryPart } from "./placeholderStory";
import ReviewSidebar from "./review-sidebar/ReviewSidebar";
import { hasFinishedSuggestions, hasSuggestions, hasWords, type AddedKind, type Exchange, type MoveDirection, type PartField, type Review, type Rewrite, type StorySummary } from "./storyReducer";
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
    canSend: boolean;
    summary: StorySummary | null;
    onSelectPart: (partId: string) => void;
    onEditPart: (partId: string, field: PartField, value: string) => void;
    onClosePart: () => void;
    onAcceptPart: (partId: string) => void;
    onRejectPart: (partId: string) => void;
    onAddPart: (kind: AddedKind) => void;
    onMovePart: (partId: string, direction: MoveDirection) => void;
    onDeletePart: (partId: string) => void;
    onUseSuggestion: (flagId: string) => void;
    onKeepFlag: (flagId: string) => void;
    onAcceptAll: () => void;
    onDiscardAll: () => void;
    onUndo: () => void;
    onSend: () => void;
    onBackToEditing: () => void;
    review: Review;
    unreviewed: StoryPart[];
    isSendReminderOpen: boolean;
    onReview: () => void;
    rewrites: Rewrite[];
    onRewrite: (partId: string, task: RewriteTask) => void;
    onStopRewrite: () => void;
    onAcceptRewrite: (partId: string) => void;
    onRejectRewrite: (partId: string) => void;
    chat: Exchange[];
    onAsk: (question: string) => void;
    onStopAnswer: () => void;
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
    canSend,
    summary,
    onSelectPart,
    onEditPart,
    onClosePart,
    onAcceptPart,
    onRejectPart,
    onAddPart,
    onMovePart,
    onDeletePart,
    onUseSuggestion,
    onKeepFlag,
    onAcceptAll,
    onDiscardAll,
    onUndo,
    onSend,
    onBackToEditing,
    review,
    unreviewed,
    isSendReminderOpen,
    onReview,
    rewrites,
    onRewrite,
    onStopRewrite,
    onAcceptRewrite,
    onRejectRewrite,
    chat,
    onAsk,
    onStopAnswer,
}: EditorScreenProps) {
    const selectedPart = parts.find((part) => part.id === selectedPartId) ?? null;
    const stageRef = useRef<HTMLDivElement>(null);
    const bannerRef = useRef<HTMLParagraphElement>(null);
    const reminderRef = useRef<HTMLParagraphElement>(null);
    const isSent = summary !== null;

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

    function focusPartAbove(index: number) {
        const buttons = stageRef.current?.querySelectorAll<HTMLButtonElement>("[aria-pressed]");
        buttons?.[Math.max(index - 1, 0)]?.focus();
    }

    function handleDelete(partId: string) {
        const index = parts.findIndex((part) => part.id === partId);
        flushSync(() => onDeletePart(partId));
        focusPartAbove(index);
    }

    function handleUndo() {
        const index = parts.findIndex((part) => part.id === selectedPartId);
        flushSync(onUndo);
        const partClosed = index !== -1 && !stageRef.current?.querySelector('[aria-pressed="true"]');
        if (partClosed) focusPartAbove(index);
    }

    function handleShow(partId: string) {
        if (partId !== selectedPartId) flushSync(() => onSelectPart(partId));
        stageRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "center" });
    }

    function handleSend() {
        flushSync(onSend);
        (reminderRef.current ?? bannerRef.current)?.focus();
    }

    function handleBackToEditing() {
        flushSync(onBackToEditing);
        bannerRef.current?.focus();
    }

    return (
        <div className={styles.screen}>
            <div ref={stageRef} className={styles.stage}>
                <StoryCard
                    kindLabel={kindLabel}
                    date={date}
                    banner={isSent ? sentBanner : banner}
                    bannerRef={bannerRef}
                    action={isSent ? undefined : action}
                    readMode={isSent}
                    parts={parts}
                    flags={flags}
                    selectedPartId={selectedPartId}
                    canEdit={canEdit}
                    onSelectPart={handleSelect}
                    onAdd={onAddPart}
                />
            </div>
            <ReviewSidebar
                status={status}
                voice={voice}
                canAcceptAll={canEdit && hasFinishedSuggestions(parts)}
                canDiscardAll={canEdit && hasSuggestions(parts)}
                canUndo={canUndo}
                canSend={canSend}
                summary={summary}
                flags={flags}
                parts={parts}
                selectedPart={selectedPart}
                onEditPart={onEditPart}
                onClosePart={handleClose}
                onAcceptPart={handleAccept}
                onRejectPart={handleReject}
                onMovePart={onMovePart}
                onDeletePart={handleDelete}
                onUseSuggestion={onUseSuggestion}
                onKeepFlag={onKeepFlag}
                onShowPart={handleShow}
                onAcceptAll={onAcceptAll}
                onDiscardAll={onDiscardAll}
                onUndo={handleUndo}
                onSend={handleSend}
                onBackToEditing={handleBackToEditing}
                review={review}
                unreviewed={unreviewed}
                isSendReminderOpen={isSendReminderOpen}
                reminderRef={reminderRef}
                canReview={canEdit && parts.some(hasWords)}
                onReview={onReview}
                rewrites={rewrites}
                onRewrite={onRewrite}
                onStopRewrite={onStopRewrite}
                onAcceptRewrite={onAcceptRewrite}
                onRejectRewrite={onRejectRewrite}
                chat={chat}
                onAsk={onAsk}
                onStopAnswer={onStopAnswer}
            />
        </div>
    );
}
