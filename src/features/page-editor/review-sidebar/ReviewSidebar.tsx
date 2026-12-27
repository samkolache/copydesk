"use client";
import { useEffect, useRef, useState } from "react";
import Badge from "@/components/badge/Badge";
import Button from "@/components/button/Button";
import { Card, CardActions, CardBody, CardInset } from "@/components/card/Card";
import SegmentedControl from "@/components/segmented-control/SegmentedControl";
import TextArea from "@/components/text-field/TextArea";
import type { Flag, FlagType, StoryPart } from "../placeholderStory";
import type { PartField } from "../storyReducer";
import styles from "./ReviewSidebar.module.css";

type ReviewSidebarProps = {
    status: string;
    voice: string;
    hasAiDraft: boolean;
    flags: Flag[];
    selectedPart: StoryPart | null;
    onEditPart: (partId: string, field: PartField, value: string) => void;
    onClosePart: () => void;
};

const badgeFor: Record<FlagType, { type: "legal" | "brand" | "draft"; words: string }> = {
    legal: { type: "legal", words: "Legal" },
    brand: { type: "brand", words: "Brand" },
    style: { type: "brand", words: "Style" },
    toFill: { type: "draft", words: "To fill in" },
};

function FlagCard({ flag }: { flag: Flag }) {
    const badge = badgeFor[flag.type];

    return (
        <Card>
            <CardBody className={styles.flagBody}>
                <Badge type={badge.type}>{badge.words}</Badge>
                <p className={styles.flagWhy}>
                    <strong>{flag.words.startsWith("[") ? flag.words : `“${flag.words}”`}</strong> {flag.why}
                </p>
                {flag.suggestion && (
                    <CardInset label="Try" className={styles.try}>
                        <p className={styles.tryText}>{flag.suggestion}</p>
                    </CardInset>
                )}
                <CardActions className={styles.flagActions}>
                    {flag.suggestion && (
                        <Button variant="secondary" onClick={() => console.log("use", flag.id)}>Use this</Button>
                    )}
                    <Button variant="quiet" onClick={() => console.log("keep", flag.id)}>Keep mine</Button>
                    <Button variant="quiet" onClick={() => console.log("show", flag.id)}>Show me</Button>
                </CardActions>
            </CardBody>
        </Card>
    );
}

function FlagList({ flags, intro }: { flags: Flag[]; intro: string }) {
    if (flags.length === 0) {
        return <p className={styles.quiet}>Wording problems show up here as you write.</p>;
    }

    return (
        <>
            <p className={styles.quiet}>{intro}</p>
            <ul className={styles.flagList}>
                {flags.map((flag) => (
                    <li key={flag.id}>
                        <FlagCard flag={flag} />
                    </li>
                ))}
            </ul>
        </>
    );
}

function Overview({ status, voice, hasAiDraft, flags }: Pick<ReviewSidebarProps, "status" | "voice" | "hasAiDraft" | "flags">) {
    const [tab, setTab] = useState<"checks" | "ask">("checks");
    const tabs = [
        { value: "checks", label: `Checks (${flags.length})` },
        { value: "ask", label: "Ask AI" },
    ] as const;

    return (
        <>
            <h2 className={styles.status}>{status}</h2>
            <p className={styles.voice}>{voice}</p>
            {hasAiDraft && (
                <div className={styles.row}>
                    <Button variant="main" onClick={() => console.log("accept all")}>Accept all</Button>
                    <Button variant="secondary" onClick={() => console.log("discard all")}>Discard all</Button>
                </div>
            )}
            <SegmentedControl
                label="Sidebar view"
                hideLabel
                size="small"
                options={tabs}
                value={tab}
                onChange={setTab}
            />
            {tab === "checks" ? (
                <FlagList flags={flags} intro="Fix these before you send it for review." />
            ) : (
                <p className={styles.quiet}>Ask AI about this draft. Coming soon.</p>
            )}
            <footer className={styles.footer}>
                <Button variant="quiet" onClick={() => console.log("undo")}>Undo</Button>
                <Button variant="main" onClick={() => console.log("send for review")}>Send for review</Button>
            </footer>
        </>
    );
}

const partFields: PartField[] = ["dateline", "heading", "text", "attribution"];

function fieldLabel(field: PartField, kind: StoryPart["kind"]) {
    if (field === "dateline") return "Dateline";
    if (field === "heading") return "Heading";
    if (field === "attribution") return "Who said it";
    return kind === "quote" ? "Quote" : "Text";
}

type PartEditorProps = {
    part: StoryPart;
    flags: Flag[];
    onEdit: (field: PartField, value: string) => void;
    onClose: () => void;
};

function PartEditor({ part, flags, onEdit, onClose }: PartEditorProps) {
    const firstFieldRef = useRef<HTMLTextAreaElement>(null);
    const fields = partFields.filter((field) => part[field] !== undefined);

    useEffect(() => {
        firstFieldRef.current?.focus();
    }, []);

    return (
        <>
            <div className={styles.partHeader}>
                <h2 className={styles.status}>{part.heading || part.name}</h2>
                <Button variant="quiet" onClick={onClose}>Done</Button>
            </div>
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
                <Button variant="secondary" onClick={() => console.log("rewrite", part.id)}>Rewrite with AI</Button>
                <Button variant="quiet" onClick={() => console.log("shorten", part.id)}>Shorten</Button>
            </div>
            <FlagList flags={flags} intro="Checks for this part." />
            <footer className={styles.footer}>
                <div className={styles.row}>
                    <Button variant="quiet" onClick={() => console.log("move up", part.id)}>Move up</Button>
                    <Button variant="quiet" onClick={() => console.log("move down", part.id)}>Move down</Button>
                </div>
                <div className={styles.row}>
                    <Button variant="quiet" onClick={() => console.log("undo")}>Undo</Button>
                    <Button variant="secondary" onClick={() => console.log("delete", part.id)}>Delete</Button>
                </div>
            </footer>
        </>
    );
}

export default function ReviewSidebar({
    selectedPart,
    flags,
    onEditPart,
    onClosePart,
    ...rest
}: ReviewSidebarProps) {
    return (
        <aside className={styles.sidebar} aria-label="Review">
            {selectedPart ? (
                <PartEditor
                    key={selectedPart.id}
                    part={selectedPart}
                    flags={flags.filter((flag) => flag.partId === selectedPart.id)}
                    onEdit={(field, value) => onEditPart(selectedPart.id, field, value)}
                    onClose={onClosePart}
                />
            ) : (
                <Overview flags={flags} {...rest} />
            )}
        </aside>
    );
}
