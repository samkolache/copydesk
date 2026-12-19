import type { ComponentProps } from "react";
import styles from "./Card.module.css";

type DivProps = ComponentProps<"div">;

type CardProps = DivProps & {
    selected?: boolean;
};

// Omit the native title, which would show a browser tooltip
type CardHeaderProps = Omit<DivProps, "title"> & {
    title: string;
    headingLevel?: 2 | 3 | 4;
};

type CardInsetProps = DivProps & {
    label?: string;
};

function joinClasses(...classes: (string | false | undefined)[]) {
    return classes.filter(Boolean).join(" ");
}

// selected is visual only. Pass aria-current when screen readers need it too.
export function Card({ selected = false, className, ...rest }: CardProps) {
    return (
        <div
            {...rest}
            className={joinClasses(styles.card, selected && styles.selected, className)}
        />
    );
}

export function CardHeader({
    title,
    headingLevel = 3,
    className,
    children,
    ...rest
}: CardHeaderProps) {
    const Heading = `h${headingLevel}` as const;

    return (
        <div {...rest} className={joinClasses(styles.header, className)}>
            <Heading className={styles.title}>{title}</Heading>
            {children}
        </div>
    );
}

export function CardBody({ className, ...rest }: DivProps) {
    return <div {...rest} className={joinClasses(styles.body, className)} />;
}

export function CardInset({ label, className, children, ...rest }: CardInsetProps) {
    return (
        <div {...rest} className={joinClasses(styles.inset, className)}>
            {label && <p className={styles.label}>{label}</p>}
            {children}
        </div>
    );
}

export function CardActions({ className, ...rest }: DivProps) {
    return <div {...rest} className={joinClasses(styles.actions, className)} />;
}
