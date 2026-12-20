import Link from "next/link";
import TopBar from "@/components/top-bar/TopBar";
import styles from "./page.module.css";

export default function Home() {
    return (
        <>
            <TopBar left={<Link href="/" className={styles.brand}>Copydesk</Link>} />
            <main className={styles.main}>{/* StartScreen goes here */}</main>
        </>
    );
}