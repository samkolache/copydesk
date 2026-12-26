"use client";
import { useState } from "react";
import Badge from "@/components/badge/Badge";
import Button from "@/components/button/Button";
import { Card, CardActions, CardBody, CardInset } from "@/components/card/Card";
import SegmentedControl from "@/components/segmented-control/SegmentedControl";
import TextArea from "@/components/text-field/TextArea";
import type { Flag, FlagType, StoryPart } from "../placeholderStory";
import styles from "./ReviewSidebar.module.css";

type ReviewSidebarProps = {
    status: string;
    voice: string;
    hasAiDraft: boolean;
    flags: Flag[];
    selectedPart: StoryPart | null;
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

function Overview({ status, voice, hasAiDraft, flags }: Omit<ReviewSidebarProps, "selectedPart">) {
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

function PartEditor({ part, flags }: { part: StoryPart; flags: Flag[] }) {
    const [text, setText] = useState(part.text);
    const [heading, setHeading] = useState(part.heading ?? "");
    const [dateline, setDateline] = useState(part.dateline ?? "");

    return (
        <>
            <div className={styles.partHeader}>
                <h2 className={styles.status}>{part.name}</h2>
                <Button variant="quiet" onClick={() => console.log("done")}>Done</Button>
            </div>
            {part.dateline !== undefined && (
                <TextArea label="Dateline" value={dateline} onChange={(e) => setDateline(e.target.value)} />
            )}
            {part.heading !== undefined && (
                <TextArea label="Heading" value={heading} onChange={(e) => setHeading(e.target.value)} />
            )}
            <TextArea label="Text" value={text} rows={3} onChange={(e) => setText(e.target.value)} />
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

export default function ReviewSidebar({ selectedPart, flags, ...rest }: ReviewSidebarProps) {
    return (
        <aside className={styles.sidebar} aria-label="Review">
            {selectedPart ? (
                <PartEditor
                    key={selectedPart.id}
                    part={selectedPart}
                    flags={flags.filter((flag) => flag.partId === selectedPart.id)}
                />
            ) : (
                <Overview flags={flags} {...rest} />
            )}
        </aside>
    );
}
