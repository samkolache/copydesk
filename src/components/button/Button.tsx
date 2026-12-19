"use client"
import type { ComponentProps, MouseEvent } from "react"
import styles from "./Button.module.css"


type ButtonProps = ComponentProps<"button"> & {
    variant?: "main" | "secondary" | "quiet"
    loading?: boolean;
    loadingLabel?: string; 
};


export default function Button({
    variant = "secondary",
    type = "button",
    loading = false,
    loadingLabel,
    children,
    className,
    onClick,
    ...rest
}: ButtonProps) {

    function handleClick(event:MouseEvent<HTMLButtonElement>) {
        if (loading) {
            event.preventDefault();
            return;
        }
        onClick?.(event);
    }

    const classes = [styles.button, styles[variant], className]
        .filter(Boolean)
        .join(" ")


    return (
        <button 
        type={type} 
        className={classes} 
        {...rest} 
        onClick={handleClick}
        aria-busy={loading}
        aria-disabled={loading || rest["aria-disabled"]}
        >
            <span className={loading ? styles.hiddenLabel : styles.label}>{children}</span>
            {loading && (
                <span className={styles.loadingContent}>
                    <span className={styles.spinner} aria-hidden="true" />
                    {loadingLabel ?? children}
                </span>
            )}
        </button>
    )
}