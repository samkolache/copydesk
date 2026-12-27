"use client";
import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useIsShown } from "@/hooks/useIsShown";
import type { RewriteTask } from "@/lib/draft/buildPartPrompt";
import type { DraftStatus } from "./announcements";
import { sentBanner } from "./draftMessages";
import type { Flag, StoryPart } from "./placeholderStory";
import ReviewSidebar from "./review-sidebar/ReviewSidebar";
import { hasFinishedSuggestions, hasSuggestions, hasWords, type AddedKind, type Exchange, type MoveDirection, type PartField, type Review, type Rewrite, type SendCheck, type StorySummary } from "./storyReducer";
import StoryCard from "./story-card/StoryCard";
import { useAnnouncer } from "./useAnnouncer";
import styles from "./EditorScreen.module.css";

type EditorScreenProps = {
    kindLabel: string;
    date: { iso: string; label: string };
    banner: ComponentProps<typeof StoryCard>["banner"];
    action?: ComponentProps<typeof StoryCard>["action"];
    draft: DraftStatus;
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
    sendCheck: SendCheck;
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
    draft,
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
    sendCheck,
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
    const sendCheckRef = useRef<HTMLParagraphElement>(null);
    const wasChecking = useRef(false);
    const isSent = summary !== null;
    const isChecking = sendCheck.status === "running";
    const isEditable = canEdit && !isChecking;
    const openerRef = useRef<HTMLButtonElement>(null);
    const [barRef, isPhone] = useIsShown();
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [checkStatus, setCheckStatus] = useState(sendCheck.status);
    const focusedRef = useRef<Element | null>(null);
    const { announcement, announce } = useAnnouncer({ draft, parts, flags, review, sendCheck, isSent, rewrites, chat });

    if (sendCheck.status !== checkStatus) {
        setCheckStatus(sendCheck.status);
        if (sendCheck.status === "blocked" || sendCheck.status === "error") setIsSheetOpen(true);
    }

    useEffect(() => {
        if (wasChecking.current && !isChecking) (sendCheckRef.current ?? bannerRef.current)?.focus();
        wasChecking.current = isChecking;
    }, [isChecking]);

    useEffect(() => {
        if (!focusedRef.current || focusedRef.current.isConnected) return;
        focusedRef.current = null;
        if (document.activeElement !== document.body) return;
        (sendCheckRef.current ?? bannerRef.current)?.focus({ preventScroll: true });
    });

    function focusSelectedPart() {
        stageRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    }

    function handleSelect(partId: string) {
        const isSelected = partId === selectedPartId;
        if (isSelected && isPhone) {
            setIsSheetOpen(true);
            return;
        }
        if (isSelected) focusSelectedPart();
        setIsSheetOpen(!isSelected);
        onSelectPart(partId);
    }

    function handleAdd(kind: AddedKind) {
        setIsSheetOpen(true);
        onAddPart(kind);
    }

    function handleOpenSheet() {
        if (selectedPart) onClosePart();
        setIsSheetOpen(true);
    }

    function handleCloseSheet() {
        if (selectedPart) {
            handleClose();
            return;
        }
        flushSync(() => setIsSheetOpen(false));
        openerRef.current?.focus();
    }

    function handleClose() {
        focusSelectedPart();
        setIsSheetOpen(false);
        onClosePart();
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        if (selectedPart || (isPhone && isSheetOpen)) handleCloseSheet();
    }

    function handleAccept(partId: string) {
        focusSelectedPart();
        setIsSheetOpen(false);
        onAcceptPart(partId);
        announce("Accepted.");
    }

    function handleReject(partId: string) {
        const buttons = Array.from(
            stageRef.current?.querySelectorAll<HTMLButtonElement>("[aria-pressed]") ?? [],
        );
        const index = parts.findIndex((part) => part.id === partId);
        (buttons[index + 1] ?? buttons[index - 1])?.focus();
        setIsSheetOpen(false);
        onRejectPart(partId);
        announce("Rejected.");
    }

    function focusPartAbove(index: number) {
        const buttons = stageRef.current?.querySelectorAll<HTMLButtonElement>("[aria-pressed]");
        buttons?.[Math.max(index - 1, 0)]?.focus();
    }

    function handleDelete(partId: string) {
        const index = parts.findIndex((part) => part.id === partId);
        flushSync(() => {
            setIsSheetOpen(false);
            onDeletePart(partId);
        });
        focusPartAbove(index);
    }

    function handleUndo() {
        const index = parts.findIndex((part) => part.id === selectedPartId);
        flushSync(onUndo);
        const partClosed = index !== -1 && !stageRef.current?.querySelector('[aria-pressed="true"]');
        if (partClosed) {
            setIsSheetOpen(false);
            focusPartAbove(index);
        }
        announce("Undone.");
    }

    function handleAcceptAll() {
        onAcceptAll();
        announce("Accepted.");
    }

    function handleDiscardAll() {
        onDiscardAll();
        announce("Discarded.");
    }

    function handleAcceptRewrite(partId: string) {
        onAcceptRewrite(partId);
        announce("Accepted.");
    }

    function handleRejectRewrite(partId: string) {
        onRejectRewrite(partId);
        announce("Rejected.");
    }

    function handleShow(partId: string) {
        flushSync(() => {
            setIsSheetOpen(false);
            if (partId !== selectedPartId) onSelectPart(partId);
        });
        const part = stageRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
        part?.focus({ preventScroll: true });
        part?.scrollIntoView({ block: "center" });
    }

    function handleBackToEditing() {
        flushSync(() => {
            setIsSheetOpen(false);
            onBackToEditing();
        });
        bannerRef.current?.focus();
    }

    return (
        <div
            className={styles.screen}
            onKeyDown={handleKeyDown}
            onFocus={(event) => {
                focusedRef.current = event.target;
            }}
            onBlur={() => {
                focusedRef.current = null;
            }}
        >
            <div ref={stageRef} className={styles.stage}>
                <StoryCard
                    kindLabel={kindLabel}
                    date={date}
                    banner={isSent ? sentBanner : banner}
                    bannerRef={bannerRef}
                    action={isSent || isChecking ? undefined : action}
                    isBusy={draft.status === "writing"}
                    readMode={isSent}
                    parts={parts}
                    flags={flags}
                    selectedPartId={selectedPartId}
                    canEdit={isEditable}
                    onSelectPart={handleSelect}
                    onAdd={handleAdd}
                />
            </div>
            <ReviewSidebar
                sheet={{
                    isPhone,
                    isOpen: isSheetOpen,
                    barRef,
                    onOpen: handleOpenSheet,
                    onClose: handleCloseSheet,
                }}
                openerRef={openerRef}
                liveRegion={
                    <p role="status" className={styles.announcer}>
                        <span key={announcement.id}>{announcement.text}</span>
                    </p>
                }
                status={status}
                voice={voice}
                canAcceptAll={isEditable && hasFinishedSuggestions(parts)}
                canDiscardAll={isEditable && hasSuggestions(parts)}
                canUndo={canUndo && !isChecking}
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
                onAcceptAll={handleAcceptAll}
                onDiscardAll={handleDiscardAll}
                onUndo={handleUndo}
                onSend={onSend}
                onBackToEditing={handleBackToEditing}
                review={review}
                unreviewed={unreviewed}
                sendCheck={sendCheck}
                sendCheckRef={sendCheckRef}
                canReview={isEditable && parts.some(hasWords)}
                onReview={onReview}
                rewrites={rewrites}
                onRewrite={onRewrite}
                onStopRewrite={onStopRewrite}
                onAcceptRewrite={handleAcceptRewrite}
                onRejectRewrite={handleRejectRewrite}
                chat={chat}
                onAsk={onAsk}
                onStopAnswer={onStopAnswer}
            />
        </div>
    );
}
