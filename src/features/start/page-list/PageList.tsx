"use client";
import PageRow from "@/components/page-row/PageRow";
import type { Page } from "../placeholderPages";
import styles from "./PageList.module.css";

type PageListProps = {
    pages: readonly Page[];
};

// A client component, because this is where the click handlers are made
export default function PageList({ pages }: PageListProps) {
    return (
        <section className={styles.section}>
            <h2 className={styles.heading}>Your pages</h2>

            {pages.length === 0 ? (
                <p className={styles.empty}>No pages yet</p>
            ) : (
                <ul className={styles.list}>
                    {pages.map((page) => (
                        <li key={page.id}>
                            <PageRow
                                name={page.name}
                                caption={page.line}
                                status={page.status}
                                onClick={() => console.log(page.id)}
                            />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
