"use client";
import { useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { ChevronUp } from "lucide-react";
import Badge from "@/components/badge/Badge";
import Banner from "@/components/banner/Banner";
import Button from "@/components/button/Button";
import { Card, CardActions, CardBody, CardInset } from "@/components/card/Card";
import SegmentedControl from "@/components/segmented-control/SegmentedControl";
import TextArea from "@/components/text-field/TextArea";
import type { RewriteTask } from "@/lib/draft/buildPartPrompt";
import BottomSheet from "../bottom-sheet/BottomSheet";
import AskAi from "../ask-ai/AskAi";
import { count } from "../count";
import { isBlank, partFields } from "../findFlags";
import type { Flag, FlagType, StoryPart } from "../placeholderStory";
import RewriteSuggestion from "../rewrite-suggestion/RewriteSuggestion";
import { canMove, isMovable, type Exchange, type MoveDirection, type PartField, type Review, type Rewrite, type SendCheck, type StorySummary } from "../storyReducer";
import styles from "./ReviewSidebar.module.css";

type FlagActions = {
    onUseSuggestion: (flagId: string) => void;
    onKeepFlag: (flagId: string) => void;
    onShowPart: (partId: string) => void;
};

type Sheet = {
    isPhone: boolean;
    isOpen: boolean;
    barRef: Ref<HTMLDivElement>;
    onOpen: () => void;
    onClose: () => void;
};

type ReviewSidebarProps = FlagActions & {
    sheet: Sheet;
    openerRef: RefObject<HTMLButtonElement | null>;
    liveRegion: ReactNode;
    status: string;
    voice: string;
    canAcceptAll: boolean;
    canDiscardAll: boolean;
    canUndo: boolean;
    canSend: boolean;
    summary: StorySummary | null;
    flags: Flag[];
    parts: StoryPart[];
    selectedPart: StoryPart | null;
    onEditPart: (partId: string, field: PartField, value: string) => void;
    onClosePart: () => void;
    onAcceptPart: (partId: string) => void;
    onRejectPart: (partId: string) => void;
    onMovePart: (partId: string, direction: MoveDirection) => void;
    onDeletePart: (partId: string) => void;
    onAcceptAll: () => void;
    onDiscardAll: () => void;
    onUndo: () => void;
    onSend: () => void;
    onBackToEditing: () => void;
    review: Review;
    canReview: boolean;
    unreviewed: StoryPart[];
    sendCheck: SendCheck;
    sendCheckRef: Ref<HTMLParagraphElement>;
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

const badgeFor: Record<FlagType, { type: "legal" | "brand" | "draft"; words: string }> = {
    legal: { type: "legal", words: "Legal" },
    brand: { type: "brand", words: "Brand" },
    style: { type: "brand", words: "Style" },
    toFill: { type: "draft", words: "To fill in" },
};

const noFlags = "Wording problems show up here as you write.";

function FlagCard({ flag, onUseSuggestion, onKeepFlag, onShowPart }: FlagActions & { flag: Flag }) {
    const badge = badgeFor[flag.type];

    return (
        <Card>
            <CardBody className={styles.flagBody}>
                <div className={styles.row}>
                    <Badge type={badge.type}>{badge.words}</Badge>
                    {flag.source && <Badge type="draft">AI</Badge>}
                </div>
                <p className={styles.flagWhy}>
                    <strong>{isBlank(flag) ? flag.words : `“${flag.words}”`}</strong> {flag.why}
                </p>
                {flag.suggestion && (
                    <CardInset label="Try" className={styles.try}>
                        <p className={styles.tryText}>{flag.suggestion}</p>
                    </CardInset>
                )}
                <CardActions className={styles.flagActions}>
                    {flag.suggestion && (
                        <Button variant="secondary" onClick={() => onUseSuggestion(flag.id)}>Use this</Button>
                    )}
                    {!isBlank(flag) && (
                        <Button variant="quiet" onClick={() => onKeepFlag(flag.id)}>Keep mine</Button>
                    )}
                    <Button variant="quiet" onClick={() => onShowPart(flag.partId)}>Show me</Button>
                </CardActions>
            </CardBody>
        </Card>
    );
}

type FlagListProps = FlagActions & { flags: Flag[] };

function FlagCards({ flags, ...actions }: FlagListProps) {
    return (
        <ul className={styles.flagList}>
            {flags.map((flag) => (
                <li key={flag.id}>
                    <FlagCard flag={flag} {...actions} />
                </li>
            ))}
        </ul>
    );
}

const flagGroups: { label: string; hint: string; types: FlagType[] }[] = [
    { label: "Fill in", hint: "Facts the AI didn’t have.", types: ["toFill"] },
    { label: "Confirm", hint: "Claims that may need proof.", types: ["legal"] },
    { label: "Reword", hint: "Wording that breaks a brand or style rule.", types: ["brand", "style"] },
];

function NeedsInput({ flags, ...actions }: FlagListProps) {
    const groups = flagGroups
        .map((group) => ({ ...group, flags: flags.filter((flag) => group.types.includes(flag.type)) }))
        .filter((group) => group.flags.length > 0);

    if (groups.length === 0) return <p className={styles.quiet}>{noFlags}</p>;

    return (
        <>
            <h3 className={styles.groupLabel}>Needs your input</h3>
            {groups.map((group) => (
                <section key={group.label} aria-label={group.label} className={styles.group}>
                    <div>
                        <h4 className={styles.groupLabel}>{group.label}</h4>
                        <p className={styles.quiet}>{group.hint}</p>
                    </div>
                    <FlagCards flags={group.flags} {...actions} />
                </section>
            ))}
        </>
    );
}

function reviewMessage(review: Review) {
    switch (review.status) {
        case "idle":
            return null;
        case "running":
            return { variant: "primary", text: "AI is reviewing your story..." } as const;
        case "error":
            return { variant: "error", text: review.message } as const;
        case "done":
            if (review.found === 0) return { variant: "success", text: "AI review finished. Nothing new to check." } as const;
            return {
                variant: "primary",
                text: `AI review finished. It found ${count(review.found, "thing", "things")} to check, marked AI.`,
            } as const;
    }
}

function changedMessage(parts: StoryPart[]) {
    const onlyParagraphs = parts.every(({ kind }) => kind === "opening" || kind === "paragraph");
    const changed = onlyParagraphs
        ? count(parts.length, "paragraph", "paragraphs")
        : count(parts.length, "part", "parts");
    return `You’ve changed ${changed} since the last review.`;
}

function ReviewRequest({
    review,
    canReview,
    unreviewed,
    onReview,
}: Pick<ReviewSidebarProps, "review" | "canReview" | "unreviewed" | "onReview">) {
    const message = reviewMessage(review);

    return (
        <>
            <div className={styles.row}>
                <Button
                    variant="secondary"
                    disabled={!canReview}
                    loading={review.status === "running"}
                    loadingLabel="Reviewing…"
                    onClick={onReview}
                >
                    Review with AI
                </Button>
            </div>
            {unreviewed.length > 0 && review.status !== "running" && (
                <p className={styles.quiet}>{changedMessage(unreviewed)}</p>
            )}
            {message && <Banner variant={message.variant}>{message.text}</Banner>}
        </>
    );
}

function sendCheckMessage(sendCheck: SendCheck, flags: Flag[]) {
    switch (sendCheck.status) {
        case "idle":
            return null;
        case "running":
            return { variant: "primary", text: "AI is checking the whole story before it’s sent..." } as const;
        case "error":
            return { variant: "error", text: `Your story wasn’t sent. ${sendCheck.message}` } as const;
        case "blocked":
            return flags.length > 0 ? ({ variant: "warning", text: "Fix these before you send." } as const) : null;
    }
}

function SendCheckResult({
    sendCheck,
    sendCheckRef,
    flags,
    canSend,
    onSend,
}: Pick<ReviewSidebarProps, "sendCheck" | "sendCheckRef" | "flags" | "canSend" | "onSend">) {
    const message = sendCheckMessage(sendCheck, flags);
    if (!message) return null;

    return (
        <section aria-label="Final check" className={styles.group}>
            <Banner ref={sendCheckRef} tabIndex={-1} variant={message.variant}>{message.text}</Banner>
            {sendCheck.status === "error" && (
                <div className={styles.row}>
                    <Button variant="secondary" disabled={!canSend} onClick={onSend}>Try again</Button>
                </div>
            )}
        </section>
    );
}

type SidebarTab = "checks" | "ask";

type OverviewProps = Pick<
    ReviewSidebarProps,
    | "sheet"
    | "status"
    | "voice"
    | "canAcceptAll"
    | "canDiscardAll"
    | "canUndo"
    | "canSend"
    | "flags"
    | "onAcceptAll"
    | "onDiscardAll"
    | "onUndo"
    | "onSend"
    | "review"
    | "canReview"
    | "unreviewed"
    | "sendCheck"
    | "sendCheckRef"
    | "onReview"
    | "rewrites"
    | "onAcceptRewrite"
    | "onRejectRewrite"
    | "chat"
    | "onAsk"
    | "onStopAnswer"
    | keyof FlagActions
> & {
    parts: StoryPart[];
    tab: SidebarTab;
    onTabChange: (tab: SidebarTab) => void;
    question: string;
    onQuestionChange: (question: string) => void;
};

function Overview({
    sheet,
    status,
    voice,
    canAcceptAll,
    canDiscardAll,
    canUndo,
    canSend,
    flags,
    onAcceptAll,
    onDiscardAll,
    onUndo,
    onSend,
    review,
    canReview,
    unreviewed,
    sendCheck,
    sendCheckRef,
    onReview,
    rewrites,
    onAcceptRewrite,
    onRejectRewrite,
    chat,
    onAsk,
    onStopAnswer,
    onUseSuggestion,
    onKeepFlag,
    onShowPart,
    parts,
    tab,
    onTabChange,
    question,
    onQuestionChange,
}: OverviewProps) {
    const statusRef = useRef<HTMLHeadingElement>(null);
    const isChecking = sendCheck.status === "running";
    const openEdits = rewrites.filter((rewrite) => rewrite.task === "chat").length;
    const tabs = [
        { value: "checks", label: `Checks (${flags.length})` },
        { value: "ask", label: openEdits > 0 ? `Ask AI (${openEdits})` : "Ask AI" },
    ] as const;

    function handleAcceptAll() {
        statusRef.current?.focus();
        onAcceptAll();
    }

    function handleDiscardAll() {
        statusRef.current?.focus();
        onDiscardAll();
    }

    function handleSend() {
        onTabChange("checks");
        onSend();
    }

    function handleUse(flagId: string) {
        statusRef.current?.focus();
        onUseSuggestion(flagId);
    }

    function handleKeep(flagId: string) {
        statusRef.current?.focus();
        onKeepFlag(flagId);
    }

    return (
        <>
            <div className={styles.partHeader}>
                <h2 ref={statusRef} tabIndex={-1} className={styles.status}>{status}</h2>
                {sheet.isPhone && <Button variant="quiet" onClick={sheet.onClose}>Done</Button>}
            </div>
            <p className={styles.voice}>{voice}</p>
            {canDiscardAll && (
                <div className={styles.row}>
                    {canAcceptAll && <Button variant="main" onClick={handleAcceptAll}>Accept all</Button>}
                    <Button variant="secondary" onClick={handleDiscardAll}>Discard all</Button>
                </div>
            )}
            <SegmentedControl
                label="Sidebar view"
                hideLabel
                size="small"
                options={tabs}
                value={tab}
                onChange={onTabChange}
            />
            <SendCheckResult
                sendCheck={sendCheck}
                sendCheckRef={sendCheckRef}
                flags={flags}
                canSend={canSend}
                onSend={handleSend}
            />
            {tab === "checks" ? (
                !isChecking && (
                    <>
                        <ReviewRequest
                            review={review}
                            canReview={canReview}
                            unreviewed={unreviewed}
                            onReview={onReview}
                        />
                        <NeedsInput
                            flags={flags}
                            onUseSuggestion={handleUse}
                            onKeepFlag={handleKeep}
                            onShowPart={onShowPart}
                        />
                    </>
                )
            ) : (
                <AskAi
                    chat={chat}
                    parts={parts}
                    rewrites={rewrites}
                    canAsk={canReview}
                    question={question}
                    onQuestionChange={onQuestionChange}
                    onAsk={onAsk}
                    onStop={onStopAnswer}
                    onAcceptEdit={onAcceptRewrite}
                    onRejectEdit={onRejectRewrite}
                    onShowPart={onShowPart}
                />
            )}
            <footer className={styles.footer}>
                <Button
                    variant="quiet"
                    className={styles.footerAction}
                    aria-disabled={!canUndo}
                    onClick={() => canUndo && onUndo()}
                >
                    Undo
                </Button>
                <Button
                    variant="main"
                    disabled={!canSend}
                    loading={isChecking}
                    loadingLabel="Checking…"
                    onClick={handleSend}
                >
                    Send
                </Button>
            </footer>
        </>
    );
}

type SheetBarProps = Pick<
    ReviewSidebarProps,
    "openerRef" | "flags" | "canAcceptAll" | "canSend" | "sendCheck" | "onAcceptAll" | "onSend"
> & {
    isOpen: boolean;
    onOpen: () => void;
};

function SheetBar({
    openerRef,
    isOpen,
    onOpen,
    flags,
    canAcceptAll,
    canSend,
    sendCheck,
    onAcceptAll,
    onSend,
}: SheetBarProps) {
    function handleAcceptAll() {
        openerRef.current?.focus();
        onAcceptAll();
    }

    return (
        <>
            <Button
                ref={openerRef}
                variant="quiet"
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                onClick={onOpen}
            >
                <span className={styles.barLabel}>
                    {`Checks (${flags.length})`}
                    <ChevronUp size="1em" aria-hidden="true" />
                </span>
            </Button>
            {canAcceptAll ? (
                <Button key="accept" variant="main" onClick={handleAcceptAll}>Accept all</Button>
            ) : (
                <Button
                    key="send"
                    variant="main"
                    disabled={!canSend}
                    loading={sendCheck.status === "running"}
                    loadingLabel="Checking…"
                    onClick={onSend}
                >
                    Send
                </Button>
            )}
        </>
    );
}

function SentOverview({ summary, onBackToEditing }: { summary: StorySummary; onBackToEditing: () => void }) {
    const { accepted, edited, fixed } = summary;

    return (
        <>
            <h2 className={styles.status}>Summary</h2>
            <ul className={styles.summary}>
                <li>{count(accepted, "AI suggestion accepted", "AI suggestions accepted")}</li>
                <li>{count(edited, "part edited by you", "parts edited by you")}</li>
                <li>{count(fixed, "flag fixed", "flags fixed")}</li>
            </ul>
            <div className={styles.row}>
                <Button variant="secondary" onClick={onBackToEditing}>Back to editing</Button>
            </div>
        </>
    );
}

function fieldLabel(field: PartField, kind: StoryPart["kind"]) {
    if (field === "dateline") return "Dateline";
    if (field === "heading") return "Heading";
    if (field === "attribution") return "Who said it";
    if (kind === "image") return "Caption";
    return kind === "quote" ? "Quote" : "Text";
}

type PartEditorProps = FlagActions & {
    part: StoryPart;
    flags: Flag[];
    onEdit: (field: PartField, value: string) => void;
    onClose: () => void;
    canUndo: boolean;
    onAccept: () => void;
    onReject: () => void;
    canMoveUp: boolean;
    canMoveDown: boolean;
    onMove: (direction: MoveDirection) => void;
    onDelete: () => void;
    onUndo: () => void;
    rewrite: Rewrite | null;
    onRewrite: (task: RewriteTask) => void;
    onStopRewrite: () => void;
    onAcceptRewrite: () => void;
    onRejectRewrite: () => void;
};

function PartEditor({
    part,
    flags,
    onEdit,
    onClose,
    canUndo,
    onAccept,
    onReject,
    canMoveUp,
    canMoveDown,
    onMove,
    onDelete,
    onUndo,
    onUseSuggestion,
    onKeepFlag,
    onShowPart,
    rewrite,
    onRewrite,
    onStopRewrite,
    onAcceptRewrite,
    onRejectRewrite,
}: PartEditorProps) {
    const headingRef = useRef<HTMLHeadingElement>(null);
    const firstFieldRef = useRef<HTMLTextAreaElement>(null);
    const fields = partFields.filter((field) => part[field] !== undefined);

    useEffect(() => {
        headingRef.current?.focus();
    }, []);

    function handleUse(flagId: string) {
        firstFieldRef.current?.focus();
        onUseSuggestion(flagId);
    }

    function handleKeep(flagId: string) {
        firstFieldRef.current?.focus();
        onKeepFlag(flagId);
    }

    function handleAcceptRewrite() {
        firstFieldRef.current?.focus();
        onAcceptRewrite();
    }

    function handleRejectRewrite() {
        firstFieldRef.current?.focus();
        onRejectRewrite();
    }

    const task = rewrite?.task;
    const isWriting = (name: RewriteTask) => rewrite?.status === "writing" && task === name;

    return (
        <>
            <div className={styles.partHeader}>
                <h2 ref={headingRef} tabIndex={-1} className={styles.status}>{part.heading || part.name}</h2>
                <Button variant="quiet" onClick={onClose}>Done</Button>
            </div>
            {part.suggestion && !rewrite && (
                <>
                    <Badge type="draft" className={styles.suggestion}>AI suggestion</Badge>
                    {part.suggestion === "unfinished" && (
                        <p className={styles.quiet}>The AI may not have finished this part. Check how it ends.</p>
                    )}
                    <div className={styles.row}>
                        <Button variant="main" onClick={onAccept}>Accept</Button>
                        <Button variant="secondary" onClick={onReject}>Reject</Button>
                    </div>
                </>
            )}
            {fields.map((field, index) => (
                <TextArea
                    key={field}
                    ref={index === 0 ? firstFieldRef : undefined}
                    label={fieldLabel(field, part.kind)}
                    value={part[field] ?? ""}
                    rows={field === "text" ? 3 : 1}
                    onChange={(event) => onEdit(field, event.target.value)}
                />
            ))}
            <div className={styles.row}>
                <Button
                    variant="secondary"
                    disabled={!part.text.trim()}
                    loading={isWriting("rewrite")}
                    loadingLabel="Writing…"
                    onClick={() => onRewrite("rewrite")}
                >
                    Rewrite with AI
                </Button>
                <Button
                    variant="quiet"
                    disabled={!part.text.trim()}
                    loading={isWriting("shorten")}
                    loadingLabel="Writing…"
                    onClick={() => onRewrite("shorten")}
                >
                    Shorten
                </Button>
            </div>
            {rewrite && (
                <RewriteSuggestion
                    rewrite={rewrite}
                    part={part}
                    onAccept={handleAcceptRewrite}
                    onReject={handleRejectRewrite}
                    onTryAnother={task === undefined || task === "chat" ? undefined : () => onRewrite(task)}
                    onStop={onStopRewrite}
                />
            )}
            <p className={styles.quiet}>{flags.length > 0 ? "Checks for this part." : noFlags}</p>
            {flags.length > 0 && (
                <FlagCards flags={flags} onUseSuggestion={handleUse} onKeepFlag={handleKeep} onShowPart={onShowPart} />
            )}
            <footer className={styles.footer}>
                {isMovable(part) && (
                    <div className={styles.row}>
                        <Button
                            variant="quiet"
                            className={styles.footerAction}
                            aria-disabled={!canMoveUp}
                            onClick={() => canMoveUp && onMove("up")}
                        >
                            Move up
                        </Button>
                        <Button
                            variant="quiet"
                            className={styles.footerAction}
                            aria-disabled={!canMoveDown}
                            onClick={() => canMoveDown && onMove("down")}
                        >
                            Move down
                        </Button>
                    </div>
                )}
                <div className={styles.row}>
                    <Button
                        variant="quiet"
                        className={styles.footerAction}
                        aria-disabled={!canUndo}
                        onClick={() => canUndo && onUndo()}
                    >
                        Undo
                    </Button>
                    {isMovable(part) && <Button variant="secondary" onClick={onDelete}>Delete</Button>}
                </div>
            </footer>
        </>
    );
}

export default function ReviewSidebar({
    sheet,
    openerRef,
    liveRegion,
    summary,
    onBackToEditing,
    parts,
    selectedPart,
    flags,
    onEditPart,
    onClosePart,
    onAcceptPart,
    onRejectPart,
    onMovePart,
    onDeletePart,
    onRewrite,
    onStopRewrite,
    ...rest
}: ReviewSidebarProps) {
    const [tab, setTab] = useState<SidebarTab>("checks");
    const [question, setQuestion] = useState("");

    function handleOpen() {
        setTab("checks");
        sheet.onOpen();
    }

    function handleBarSend() {
        setTab("checks");
        rest.onSend();
    }

    return (
        <BottomSheet
            label="Review"
            isPhone={sheet.isPhone}
            isOpen={sheet.isOpen}
            barRef={sheet.barRef}
            liveRegion={liveRegion}
            onClose={sheet.onClose}
            bar={!summary && (
                <SheetBar
                    openerRef={openerRef}
                    isOpen={sheet.isOpen}
                    onOpen={handleOpen}
                    flags={flags}
                    canAcceptAll={rest.canAcceptAll}
                    canSend={rest.canSend}
                    sendCheck={rest.sendCheck}
                    onAcceptAll={rest.onAcceptAll}
                    onSend={handleBarSend}
                />
            )}
        >
            {summary ? (
                <SentOverview summary={summary} onBackToEditing={onBackToEditing} />
            ) : selectedPart ? (
                <PartEditor
                    key={selectedPart.id}
                    part={selectedPart}
                    flags={flags.filter((flag) => flag.partId === selectedPart.id)}
                    onEdit={(field, value) => onEditPart(selectedPart.id, field, value)}
                    onClose={onClosePart}
                    canUndo={rest.canUndo}
                    onAccept={() => onAcceptPart(selectedPart.id)}
                    onReject={() => onRejectPart(selectedPart.id)}
                    canMoveUp={canMove(parts, selectedPart.id, "up")}
                    canMoveDown={canMove(parts, selectedPart.id, "down")}
                    onMove={(direction) => onMovePart(selectedPart.id, direction)}
                    onDelete={() => onDeletePart(selectedPart.id)}
                    onUndo={rest.onUndo}
                    onUseSuggestion={rest.onUseSuggestion}
                    onKeepFlag={rest.onKeepFlag}
                    onShowPart={rest.onShowPart}
                    rewrite={rest.rewrites.find((rewrite) => rewrite.partId === selectedPart.id) ?? null}
                    onRewrite={(task) => onRewrite(selectedPart.id, task)}
                    onStopRewrite={onStopRewrite}
                    onAcceptRewrite={() => rest.onAcceptRewrite(selectedPart.id)}
                    onRejectRewrite={() => rest.onRejectRewrite(selectedPart.id)}
                />
            ) : (
                <Overview
                    sheet={sheet}
                    flags={flags}
                    parts={parts}
                    tab={tab}
                    onTabChange={setTab}
                    question={question}
                    onQuestionChange={setQuestion}
                    {...rest}
                />
            )}
        </BottomSheet>
    );
}
