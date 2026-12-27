"use client";
import { useEffect, useRef, type FormEvent, type MouseEvent } from "react";
import Banner from "@/components/banner/Banner";
import Button from "@/components/button/Button";
import TextField from "@/components/text-field/TextField";
import { maxExchanges, maxQuestionLength } from "@/lib/draft/buildChatPrompt";
import type { StoryPart } from "../placeholderStory";
import RewriteSuggestion from "../rewrite-suggestion/RewriteSuggestion";
import type { ChatEdit, Exchange, Rewrite } from "../storyReducer";
import styles from "./AskAi.module.css";

type EditActions = {
    onAcceptEdit: (partId: string) => void;
    onRejectEdit: (partId: string) => void;
    onShowPart: (partId: string) => void;
};

type AskAiProps = EditActions & {
    chat: Exchange[];
    parts: StoryPart[];
    rewrites: Rewrite[];
    canAsk: boolean;
    question: string;
    onQuestionChange: (question: string) => void;
    onAsk: (question: string) => void;
    onStop: () => void;
};

const chips = ["Make it shorter", "Write a new headline", "Add a quote"];

function statusFor(exchange: Exchange | undefined) {
    if (exchange?.status === "answering") return "AI is answering.";
    if (exchange?.status === "stopped") return "Stopped.";
    if (exchange?.status !== "done") return "";
    if (exchange.edits.length === 0) return "The AI answered.";
    return `The AI answered and suggested ${exchange.edits.length === 1 ? "1 edit" : `${exchange.edits.length} edits`}.`;
}

type EditViewProps = EditActions & {
    edit: ChatEdit;
    part: StoryPart | undefined;
    rewrite: Rewrite | undefined;
};

function EditView({ edit, part, rewrite, onAcceptEdit, onRejectEdit, onShowPart }: EditViewProps) {
    if (!rewrite || !part) {
        return (
            <p className={styles.quiet}>
                {edit.partName}: {edit.accepted ? "you accepted this edit." : "this edit wasn’t used."}
            </p>
        );
    }

    return (
        <>
            <div className={styles.editHeader}>
                <p className={styles.partName}>{edit.partName}</p>
                <Button variant="quiet" onClick={() => onShowPart(part.id)}>Show me</Button>
            </div>
            <RewriteSuggestion
                rewrite={rewrite}
                part={part}
                onAccept={() => onAcceptEdit(part.id)}
                onReject={() => onRejectEdit(part.id)}
            />
        </>
    );
}

type ExchangeItemProps = EditActions & {
    exchange: Exchange;
    parts: StoryPart[];
    rewrites: Rewrite[];
};

function ExchangeItem({ exchange, parts, rewrites, onAcceptEdit, onRejectEdit, onShowPart }: ExchangeItemProps) {
    const itemRef = useRef<HTMLLIElement>(null);
    const { question, reply, edits, skipped, status } = exchange;
    const isAnswering = status === "answering";

    useEffect(() => {
        if (isAnswering) itemRef.current?.scrollIntoView?.({ block: "nearest" });
    }, [isAnswering]);

    function handleAccept(partId: string) {
        itemRef.current?.focus();
        onAcceptEdit(partId);
    }

    function handleReject(partId: string) {
        itemRef.current?.focus();
        onRejectEdit(partId);
    }

    return (
        <li ref={itemRef} tabIndex={-1} className={styles.exchange}>
            <p className={styles.question}><span className={styles.hidden}>You: </span>{question}</p>
            {reply && <p className={styles.reply}><span className={styles.hidden}>AI: </span>{reply}</p>}
            {isAnswering && !reply && <p className={styles.quiet}>AI is answering…</p>}
            {status === "stopped" && <p className={styles.quiet}>Stopped. Your story hasn’t changed.</p>}
            {status === "error" && <Banner variant="error">{exchange.message}</Banner>}
            {edits.map((edit) => (
                <EditView
                    key={edit.id}
                    edit={edit}
                    part={parts.find((part) => part.id === edit.partId)}
                    rewrite={rewrites.find((rewrite) => rewrite.editId === edit.id)}
                    onAcceptEdit={handleAccept}
                    onRejectEdit={handleReject}
                    onShowPart={onShowPart}
                />
            ))}
            {skipped.map((message, index) => (
                <Banner key={index} variant="warning">{message}</Banner>
            ))}
        </li>
    );
}

export default function AskAi({
    chat,
    parts,
    rewrites,
    canAsk,
    question,
    onQuestionChange,
    onAsk,
    onStop,
    ...actions
}: AskAiProps) {
    const last = chat.at(-1);
    const isAnswering = last?.status === "answering";
    const isReady = canAsk && question.trim() !== "" && question.length <= maxQuestionLength;

    const canUseChips = canAsk && !isAnswering;

    function handleChip(chip: string) {
        if (canUseChips) onAsk(chip);
    }

    function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (isAnswering || !isReady) return;
        onAsk(question);
        onQuestionChange("");
    }

    function handleStop(event: MouseEvent) {
        event.preventDefault();
        onStop();
    }

    return (
        <>
            {chat.length === 0 ? (
                <p className={styles.quiet}>
                    Ask about your story, or ask for a change. Nothing changes until you accept it.
                </p>
            ) : (
                <ol className={styles.list} aria-label="Conversation">
                    {chat.map((exchange, index) => (
                        <ExchangeItem key={index} exchange={exchange} parts={parts} rewrites={rewrites} {...actions} />
                    ))}
                </ol>
            )}
            <p role="status" className={styles.hidden}>{statusFor(last)}</p>
            {chat.length > maxExchanges && (
                <p className={styles.quiet}>This is a long chat, so the AI only sees the latest messages.</p>
            )}
            <div className={styles.chips}>
                {chips.map((chip) => (
                    <Button
                        key={chip}
                        variant="quiet"
                        className={styles.chip}
                        aria-disabled={!canUseChips}
                        onClick={() => handleChip(chip)}
                    >
                        {chip}
                    </Button>
                ))}
            </div>
            <form className={styles.form} onSubmit={handleSubmit}>
                <TextField
                    label="Ask AI"
                    value={question}
                    autoComplete="off"
                    error={
                        question.length > maxQuestionLength
                            ? `Keep it to ${maxQuestionLength.toLocaleString("en-US")} characters or fewer.`
                            : undefined
                    }
                    onChange={(event) => onQuestionChange(event.target.value)}
                />
                <Button
                    type={isAnswering ? "button" : "submit"}
                    className={styles.ask}
                    aria-disabled={!isAnswering && !isReady}
                    onClick={isAnswering ? handleStop : undefined}
                >
                    {isAnswering ? "Stop" : "Ask"}
                </Button>
            </form>
        </>
    );
}
