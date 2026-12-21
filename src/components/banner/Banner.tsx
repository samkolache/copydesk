import type { ComponentProps } from "react";
import styles from "./Banner.module.css";

type BannerProps = Omit<ComponentProps<"p">, "children" | "role"> & {
    variant?: "primary" | "success" | "warning" | "error";
    children: string;
};

export default function Banner({ variant = "primary", children, className, ...rest }: BannerProps) {
    const classes = [styles.banner, styles[variant], className]
        .filter(Boolean)
        .join(" ");

    return (
        <p {...rest} className={classes} role={variant === "error" ? "alert" : "status"}>
            {children}
        </p>
    );
}
