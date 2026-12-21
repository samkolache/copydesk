import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import TopBar from "@/components/top-bar/TopBar";
import PageEditor from "@/features/page-editor/PageEditor";
import styles from "../page.module.css";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Draft({ searchParams }: { searchParams: SearchParams }) {
    const params = await searchParams;
    const kind = params.kind === "newsroom" || params.kind === "story" ? params.kind : null;
    const product = typeof params.product === "string" ? params.product : "";
    const detail = typeof params.detail === "string" ? params.detail : "";
    const force = typeof params.force === "string" ? params.force : undefined;

    if (!kind || !product) {
        return <p>Missing inputs. <Link href="/">Start a new page</Link>.</p>;
    }

    await connection();
    const now = new Date();
    const date = {
        iso: now.toISOString().slice(0, 10),
        label: now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    };

    return <PageEditor kind={kind} product={product} detail={detail} force={force} date={date} />;
}

export default function DraftPage({ searchParams }: { searchParams: SearchParams }) {
    return (
        <>
            <TopBar left={<Link href="/" className={styles.brand}>Copydesk</Link>} />
            <main>
                <Suspense>
                    <Draft searchParams={searchParams} />
                </Suspense>
            </main>
        </>
    );
}
