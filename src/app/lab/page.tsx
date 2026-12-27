import { Suspense } from "react";
import LabDraft from "./LabDraft";

type LabPageProps = {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function LabPage({ searchParams }: LabPageProps) {
    return (
        <Suspense>
            <Lab searchParams={searchParams} />
        </Suspense>
    );
}

async function Lab({ searchParams }: LabPageProps) {
    const params = await searchParams;
    const kind = params.kind === "newsroom" || params.kind === "story" ? params.kind : null;
    const product = typeof params.product === "string" ? params.product : "";
    const detail = typeof params.detail === "string" ? params.detail : "";
    const force = typeof params.force === "string" ? params.force : undefined;

    if (!kind || !product) {
        return (
            <main>
                <h1>Lab</h1>
                <p>Missing inputs. Start from the form on the home page.</p>
            </main>
        );
    }

    return (
        <main>
            <h1>Lab</h1>
            <pre>{JSON.stringify({ kind, product, detail }, null, 2)}</pre>
            <LabDraft kind={kind} product={product} detail={detail} force={force} />
        </main>
    );
}
