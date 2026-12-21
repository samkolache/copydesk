import Link from "next/link";
import TopBar from "@/components/top-bar/TopBar";
import EditorScreen from "@/features/page-editor/EditorScreen";
import { placeholderStory } from "@/features/page-editor/placeholderStory";
import styles from "../page.module.css";

const selectedPartId: string | null = null;

export default function EditorPage() {
    const { kindLabel, date, voice, parts, flags } = placeholderStory;

    return (
        <>
            <TopBar left={<Link href="/" className={styles.brand}>Copydesk</Link>} />
            <main>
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
                    parts={parts}
                    flags={flags}
                    selectedPartId={selectedPartId}
                />
            </main>
        </>
    );
}
