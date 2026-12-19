import type { ChangeEventHandler, ComponentProps } from "react";
import Field, { type FieldProps } from "./Field";
import styles from "./Field.module.css";

type NativeProps = Omit<
    ComponentProps<"textarea">,
    keyof FieldProps | "onChange" | "defaultValue" | "placeholder"
>;

type TextAreaProps = FieldProps & NativeProps & {
    onChange: ChangeEventHandler<HTMLTextAreaElement>;
};

export default function TextArea({
    label,
    value,
    helpText,
    error,
    characterLimit,
    className,
    id,
    rows = 1,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    ...rest
}: TextAreaProps) {
    return (
        <Field
            label={label}
            value={value}
            helpText={helpText}
            error={error}
            characterLimit={characterLimit}
            required={rest.required}
            multiline
            className={className}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
        >
            {(control) => (
                <div className={styles.grow} data-value={value}>
                    <textarea {...rest} {...control} rows={rows} value={value} className={styles.control} />
                </div>
            )}
        </Field>
    );
}
