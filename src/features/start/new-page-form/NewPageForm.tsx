"use client";
import { useState, type SubmitEvent } from "react";
import Button from "@/components/button/Button";
import { Card } from "@/components/card/Card";
import SegmentedControl from "@/components/segmented-control/SegmentedControl";
import TextField from "@/components/text-field/TextField";
import styles from "./NewPageForm.module.css";

const modes = [
    { value: "ai", label: "AI writes a draft" },
    { value: "self", label: "I'll write it" },
] as const;

type Mode = (typeof modes)[number]["value"];

const NAME_LIMIT = 30;
const IDEA_LIMIT = 80;

function isReady(text: string, limit: number) {
    return text.trim().length > 0 && text.length <= limit;
}

export default function NewPageForm() {
    const [mode, setMode] = useState<Mode>("ai");
    const [name, setName] = useState("");
    const [idea, setIdea] = useState("");

    const aiWrites = mode === "ai";
    const canSubmit = isReady(name, NAME_LIMIT) && (!aiWrites || isReady(idea, IDEA_LIMIT));

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!canSubmit) return;

        console.log(
            aiWrites
                ? { mode, name: name.trim(), idea: idea.trim() }
                : { mode, name: name.trim() },
        );
    }

    return (
        <Card>
            <form className={styles.form} onSubmit={handleSubmit}>
                <SegmentedControl
                    label="How do you want to start?"
                    hideLabel
                    options={modes}
                    value={mode}
                    onChange={setMode}
                />

                <TextField
                    label="Product name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    characterLimit={NAME_LIMIT}
                    required
                />

                {aiWrites && (
                    <TextField
                        label="What is great about it?"
                        value={idea}
                        onChange={(event) => setIdea(event.target.value)}
                        characterLimit={IDEA_LIMIT}
                        helpText="For example: a lamp that wakes you up gently"
                        required
                    />
                )}

                <Button variant="main" type="submit" disabled={!canSubmit} className={styles.submit}>
                    {aiWrites ? "Write my draft" : "Open a blank page"}
                </Button>
            </form>
        </Card>
    );
}
