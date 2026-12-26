"use client";
import { useId, useState, type SubmitEvent } from "react";
import Button from "@/components/button/Button";
import { Card } from "@/components/card/Card";
import SegmentedControl from "@/components/segmented-control/SegmentedControl";
import TextField from "@/components/text-field/TextField";
import styles from "./NewPageForm.module.css";
import { useRouter } from "next/navigation";
import { setPendingFiles } from "@/lib/draft/pendingFiles";
import ContextFiles from "./context-files/ContextFiles";

const kinds = [
    { value: "newsroom", label: "Newsroom post" },
    { value: "story", label: "Story" },
] as const;

type Kind = (typeof kinds)[number]["value"];

// What each kind changes: the line under the switch, and the second field
const kindDetails: Record<Kind, { description: string; detailLabel: string; detailHint?: string }> = {
    newsroom: {
        description: "News about a product. Facts first, a quote, then price and availability.",
        detailLabel: "What is great about it?",
        detailHint: "For example: a lamp that wakes you up gently",
    },
    story: {
        description: "Told through people. Warm, personal, no prices or sales talk.",
        detailLabel: "What is the story?",
    },
};

const modes = [
    { value: "ai", label: "AI writes a draft" },
    { value: "self", label: "I'll write it" },
] as const;

type Mode = (typeof modes)[number]["value"];

const PRODUCT_LIMIT = 30;
const DETAIL_LIMIT = 80;

function isReady(text: string, limit: number) {
    return text.trim().length > 0 && text.length <= limit;
}

export default function NewPageForm() {
    const router = useRouter();
    const [kind, setKind] = useState<Kind>("newsroom");
    const [mode, setMode] = useState<Mode>("ai");
    const [product, setProduct] = useState("");
    const [detail, setDetail] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const descriptionId = useId();

    const { description, detailLabel, detailHint } = kindDetails[kind];
    const aiWrites = mode === "ai";
    const canSubmit = isReady(product, PRODUCT_LIMIT) && (!aiWrites || isReady(detail, DETAIL_LIMIT));

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!canSubmit) return;

        if (!aiWrites) {
            console.log({ kind, mode, product: product.trim() });
            return;
        }

        const params = new URLSearchParams({
            kind,
            product: product.trim(),
            detail: detail.trim()
        })

        setPendingFiles(files);
        router.push(`/draft?${params}`)
    }

    return (
        <Card>
            <form className={styles.form} onSubmit={handleSubmit}>
                <div className={styles.kind}>
                    <SegmentedControl
                        label="What are you writing?"
                        options={kinds}
                        value={kind}
                        onChange={setKind}
                        aria-describedby={descriptionId}
                    />
                    <p id={descriptionId} className={styles.description}>{description}</p>
                </div>

                <SegmentedControl
                    label="Who writes the first draft?"
                    options={modes}
                    value={mode}
                    onChange={setMode}
                />

                <TextField
                    label="Product name"
                    value={product}
                    onChange={(event) => setProduct(event.target.value)}
                    characterLimit={PRODUCT_LIMIT}
                    required
                />

                {aiWrites && (
                    <TextField
                        label={detailLabel}
                        value={detail}
                        onChange={(event) => setDetail(event.target.value)}
                        characterLimit={DETAIL_LIMIT}
                        helpText={detailHint}
                        required
                    />
                )}

                {aiWrites && <ContextFiles files={files} onChange={setFiles} />}

                <Button variant="main" type="submit" disabled={!canSubmit} className={styles.submit}>
                    {aiWrites ? "Write my draft" : "Open a blank page"}
                </Button>
            </form>
        </Card>
    );
}
