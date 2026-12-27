import type { DraftInput } from "./buildPrompt";
import { checkFiles, fileKind, imageMediaType, type ContextFile } from "./contextFiles";

export const maxBriefLength = 50_000;

async function readContextFile(file: File): Promise<ContextFile> {
    if (fileKind(file.name) === "text") {
        return { kind: "text", name: file.name, text: await file.text() };
    }

    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    return { kind: "image", name: file.name, mediaType: imageMediaType(file.name), data };
}

export async function readBrief(form: FormData): Promise<{ brief: DraftInput } | { problem: string; status: 400 | 413 }> {
    const kind = form.get("kind");
    const product = form.get("product");
    const detail = form.get("detail");
    const uploads = form.getAll("files").filter((value): value is File => value instanceof File);

    if (kind !== "newsroom" && kind !== "story") return { problem: "Pick Newsroom post or Story.", status: 400 };
    if (typeof product !== "string" || !product.trim()) return { problem: "Add a product name.", status: 400 };
    if (typeof detail !== "string") return { problem: "Add what's great about it.", status: 400 };
    if (product.length + detail.length > maxBriefLength) {
        const most = maxBriefLength.toLocaleString("en-US");
        return { problem: `This brief is too long. Shorten it to ${most} characters or fewer, then try again.`, status: 413 };
    }

    const problem = checkFiles(uploads);
    if (problem) return { problem, status: 400 };

    return { brief: { kind, product, detail, files: await Promise.all(uploads.map(readContextFile)) } };
}
