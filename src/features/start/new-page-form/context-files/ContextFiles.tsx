"use client";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { Paperclip, X } from "lucide-react";
import Button from "@/components/button/Button";
import { ACCEPT, MAX_FILES, checkFiles, fileBadge, formatSize } from "@/lib/draft/contextFiles";
import styles from "./ContextFiles.module.css";

type ContextFilesProps = {
    files: File[];
    onChange: (files: File[]) => void;
};

function sameFile(a: File, b: File) {
    return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
}

export default function ContextFiles({ files, onChange }: ContextFilesProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const addRef = useRef<HTMLButtonElement>(null);
    const [error, setError] = useState<string | null>(null);
    const helpId = useId();
    const errorId = useId();

    const full = files.length >= MAX_FILES;

    function handlePick(event: ChangeEvent<HTMLInputElement>) {
        const picked = Array.from(event.target.files ?? []);
        event.target.value = "";

        const added = picked.filter((file) => !files.some((existing) => sameFile(existing, file)));
        const next = [...files, ...added];
        const problem = checkFiles(next);

        if (problem) {
            setError(problem);
            return;
        }

        setError(null);
        onChange(next);
    }

    function handleRemove(file: File) {
        setError(null);
        onChange(files.filter((existing) => existing !== file));
        requestAnimationFrame(() => addRef.current?.focus());
    }

    return (
        <div className={styles.context}>
            <div className={styles.row}>
                <Button
                    ref={addRef}
                    onClick={() => inputRef.current?.click()}
                    disabled={full}
                    aria-describedby={error ? `${helpId} ${errorId}` : helpId}
                >
                    <span className={styles.buttonLabel}>
                        <Paperclip size="1em" aria-hidden="true" />
                        Add context
                    </span>
                </Button>
                <span className={styles.count}>
                    {files.length === 0 ? "Optional" : `${files.length} of ${MAX_FILES}`}
                </span>
                <input
                    ref={inputRef}
                    type="file"
                    multiple
                    accept={ACCEPT}
                    onChange={handlePick}
                    hidden
                />
            </div>

            {files.length > 0 && (
                <ul className={styles.list}>
                    {files.map((file) => (
                        <li key={`${file.name}-${file.size}-${file.lastModified}`} className={styles.file}>
                            <span className={styles.badge}>{fileBadge(file.name)}</span>
                            <span className={styles.name} title={file.name}>{file.name}</span>
                            <span className={styles.size}>{formatSize(file.size)}</span>
                            <Button
                                variant="quiet"
                                className={styles.remove}
                                onClick={() => handleRemove(file)}
                                aria-label={`Remove ${file.name}`}
                            >
                                <X size="1em" aria-hidden="true" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            {error && (
                <p id={errorId} className={styles.error} role="alert">{error}</p>
            )}

            <p id={helpId} className={styles.help}>
                Briefs, fact sheets, interview notes or photos. AI uses them for facts, so it makes up less. Up to {MAX_FILES} files.
            </p>
        </div>
    );
}
