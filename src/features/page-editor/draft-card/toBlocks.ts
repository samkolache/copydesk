import type { Part } from "@/lib/draft/parseDraft";

export type Block =
    | { kind: "part"; part: Part }
    | { kind: "bullets"; items: string[] }
    | { kind: "quote"; text: string; who: string | null };

export function toBlocks(parts: Part[]): Block[] {
    const blocks: Block[] = [];

    for (const part of parts) {
        const last = blocks[blocks.length - 1];

        if (part.type === "bullet") {
            if (last?.kind === "bullets") last.items.push(part.text);
            else blocks.push({ kind: "bullets", items: [part.text] });
        } else if (part.type === "quote") {
            blocks.push({ kind: "quote", text: part.text, who: null });
        } else if (part.type === "attribution" && last?.kind === "quote" && last.who === null) {
            last.who = part.text;
        } else {
            blocks.push({ kind: "part", part });
        }
    }

    return blocks;
}
