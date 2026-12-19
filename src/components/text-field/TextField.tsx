import type { ChangeEventHandler, ComponentProps } from "react";
import Field, { type FieldProps } from "./Field";
import styles from "./Field.module.css";

type InputProps = Omit<
    ComponentProps<"input">,
    keyof FieldProps | "onChange" | "defaultValue" | "placeholder" | "type"
>;

type TextFieldProps = FieldProps & InputProps & {
    onChange: ChangeEventHandler<HTMLInputElement>;
    type?: "text" | "email" | "url" | "tel" | "search" | "password";
};

export default function TextField({
    label,
    value,
    helpText,
    error,
    characterLimit,
    className,
    id,
    type = "text",
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    ...rest
}: TextFieldProps) {
    return (
        <Field
            label={label}
            value={value}
            helpText={helpText}
            error={error}
            characterLimit={characterLimit}
            required={rest.required}
            className={className}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
        >
            {(control) => (
                <input {...rest} {...control} type={type} value={value} className={styles.control} />
            )}
        </Field>
    );
}
