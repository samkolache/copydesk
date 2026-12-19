import type { ComponentProps } from "react";
import styles from "./Badge.module.css";

const words = {
    draft: "Draft",
    inReview: "In review",
    brand: "Brand",
    legal: "Legal",
    approved: "Approved",
    sentBack: "Sent back",
};

type BadgeProps = Omit<ComponentProps<"span">, "children"> & {
    type: keyof typeof words;
    children?: string;
};

export default function Badge({ type, children, className, ...rest }: BadgeProps) {
    const classes = [styles.badge, styles[type], className]
        .filter(Boolean)
        .join(" ");

    // Blank text falls back to the default words, so color is never the only clue
    return (
        <span {...rest} className={classes}>
            {children?.trim() ? children : words[type]}
        </span>
    );
}
