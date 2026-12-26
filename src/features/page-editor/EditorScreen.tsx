"use client";
import type { ComponentProps } from "react";
import type { Flag, StoryPart } from "./placeholderStory";
import ReviewSidebar from "./review-sidebar/ReviewSidebar";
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
    selectedPartId?: string | null;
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
    selectedPartId = null,
}: EditorScreenProps) {
    const selectedPart = parts.find((part) => part.id === selectedPartId) ?? null;

    return (
        <div className={styles.screen}>
            <div className={styles.stage}>
                <StoryCard
                    kindLabel={kindLabel}
                    date={date}
                    banner={banner}
                    action={action}
                    parts={parts}
                    flags={flags}
                    selectedPartId={selectedPartId}
                    onSelectPart={(id) => console.log("select", id)}
                    onAdd={(kind) => console.log("add", kind)}
                />
            </div>
            <ReviewSidebar
                status={status}
                voice={voice}
                hasAiDraft={hasAiDraft}
                flags={flags}
                selectedPart={selectedPart}
            />
        </div>
    );
}
