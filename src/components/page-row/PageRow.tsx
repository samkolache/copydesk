"use client"
import type {ComponentProps} from "react"
import Badge from "../badge/Badge";
import styles from "./PageRow.module.css"
import { Page } from "playwright/test";

type BadgeType = ComponentProps<typeof Badge>["type"];

type PageRowProps = Omit<ComponentProps<"button">,
"children" | "type"> & {
    name: string,
    caption: string,
    status: BadgeType
}



export default function PageRow({name, caption, status,className, ...rest}: PageRowProps) {

    const classes = [styles.row, className].filter(Boolean).join(" ")

    return (
        <button {...rest} type="button" className={classes}>
            <span className={styles.text}>
                <span className={styles.name}>{name}</span>
                <span className={styles.line}>{caption}</span>
            </span>
            <Badge type={status} />
        </button>
    )
}