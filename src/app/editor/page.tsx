import Link from "next/link";
import TopBar from "@/components/top-bar/TopBar";
import PlaceholderEditor from "@/features/page-editor/PlaceholderEditor";
import styles from "../page.module.css";

export default function EditorPage() {
    return (
        <>
            <TopBar left={<Link href="/" className={styles.brand}>Copydesk</Link>} />
            <main>
                <PlaceholderEditor />
            </main>
        </>
    );
}
