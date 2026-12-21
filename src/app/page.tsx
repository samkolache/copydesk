import Link from "next/link";
import TopBar from "@/components/top-bar/TopBar";
import styles from "./page.module.css";
import StartScreen from "@/features/start/StartScreen";
import PageEditor from "@/features/page-editor/PageEditor";

const showMain = true;

export default function Home() {
    return (
        <>
            <TopBar left={<Link href="/" className={styles.brand}>Copydesk</Link>} />
            <main>
                {showMain ? <PageEditor /> : <StartScreen /> }
            </main>
        </>
    );
}