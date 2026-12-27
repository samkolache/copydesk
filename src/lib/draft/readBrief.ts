import type { DraftInput } from "./buildPrompt";
import { checkFiles, fileKind, imageMediaType, type ContextFile } from "./contextFiles";

async function readContextFile(file: File): Promise<ContextFile> {
    if (fileKind(file.name) === "text") {
        return { kind: "text", name: file.name, text: await file.text() };
    }

    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    return { kind: "image", name: file.name, mediaType: imageMediaType(file.name), data };
}

export async function readBrief(form: FormData): Promise<{ brief: DraftInput } | { problem: string }> {
    const kind = form.get("kind");
    const product = form.get("product");
    const detail = form.get("detail");
    const uploads = form.getAll("files").filter((value): value is File => value instanceof File);

    if (kind !== "newsroom" && kind !== "story") return { problem: "Pick Newsroom post or Story." };
    if (typeof product !== "string" || !product.trim()) return { problem: "Add a product name." };
    if (typeof detail !== "string") return { problem: "Add what's great about it." };

    const problem = checkFiles(uploads);
    if (problem) return { problem };

    return { brief: { kind, product, detail, files: await Promise.all(uploads.map(readContextFile)) } };
}
