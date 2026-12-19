import { useId, type AriaAttributes, type ReactNode } from "react";
import styles from "./Field.module.css";

export type FieldProps = {
    label: string;
    value: string;
    helpText?: string;
    error?: string;
    characterLimit?: number;
};

type ControlProps = {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: AriaAttributes["aria-invalid"];
};

type FieldShellProps = FieldProps & ControlProps & {
    required?: boolean;
    multiline?: boolean;
    className?: string;
    children: (control: ControlProps) => ReactNode;
};

function limitStatus(length: number, limit: number) {
    if (length > limit) return `Over the ${limit} character limit`;
    if (length >= limit * 0.9) return `Near the ${limit} character limit`;
    return "";
}

function joinClasses(...classes: (string | false | undefined)[]) {
    return classes.filter(Boolean).join(" ");
}

export default function Field({
    label,
    value,
    helpText,
    error,
    characterLimit,
    required = false,
    multiline = false,
    className,
    children,
    id,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
}: Omit<FieldShellProps, "id"> & { id?: string }) {
    const baseId = useId();
    const controlId = id ?? `${baseId}-control`;
    const messageId = `${baseId}-message`;
    const statusId = `${baseId}-status`;

    const message = error || helpText;
    const hasLimit = characterLimit !== undefined;
    const status = hasLimit ? limitStatus(value.length, characterLimit) : "";

    const descriptions = [describedBy, message && messageId, status && statusId]
        .filter(Boolean)
        .join(" ");

    return (
        <div className={joinClasses(styles.field, className)} data-error={Boolean(error)}>
            <div
                className={joinClasses(styles.box, multiline && styles.multiline)}
                data-filled={value !== ""}
                data-label={required ? `${label} *` : label}
            >
                <label className={styles.label} htmlFor={controlId}>
                    {label}
                    {required && <span aria-hidden="true"> *</span>}
                </label>
                {children({
                    id: controlId,
                    "aria-describedby": descriptions || undefined,
                    "aria-invalid": error ? true : invalid,
                })}
            </div>

            <div className={styles.below}>
                <p id={messageId} className={styles.message} aria-live="polite">{message}</p>
                {hasLimit && (
                    <>
                        <span className={joinClasses(styles.count, value.length > characterLimit && styles.over)}>
                            {value.length} / {characterLimit}
                        </span>
                        <span id={statusId} className={styles.status} aria-live="polite">{status}</span>
                    </>
                )}
            </div>
        </div>
    );
}
