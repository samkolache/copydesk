import type { DraftKind, DraftPrompt, WritingFiles } from "./buildPrompt";

export const rewriteTasks = ["rewrite", "shorten"] as const;
export type RewriteTask = (typeof rewriteTasks)[number];

export const partLabels = {
    headline: "headline",
    subhead: "subhead",
    opening: "opening paragraph",
    paragraph: "paragraph",
    quote: "quote",
    image: "image caption",
    section: "section text",
    about: "about the company",
    contact: "press contact",
} as const;

export type RewritePartType = keyof typeof partLabels;

export type PartRequest = {
    kind: DraftKind;
    task: RewriteTask;
    part: { type: RewritePartType; text: string };
    before: string;
    after: string;
};

const taskInstructions: Record<RewriteTask, string> = {
    rewrite: "Rewrite the part. Keep its meaning and roughly its length, but make it clearer and more specific.",
    shorten: "Shorten the part. Cut it by about a third or more, and keep the most important point and its facts.",
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

export function readPartRequest(data: unknown): PartRequest | null {
    if (!isRecord(data) || !isRecord(data.part)) return null;
    const { kind, before, after } = data;
    const { type, text } = data.part;
    const task = rewriteTasks.find((name) => name === data.task);

    if (kind !== "newsroom" && kind !== "story") return null;
    if (!task) return null;
    if (typeof type !== "string" || !Object.hasOwn(partLabels, type)) return null;
    if (typeof text !== "string" || !text.trim()) return null;
    if (typeof before !== "string" || typeof after !== "string") return null;

    return { kind, task, part: { type: type as RewritePartType, text }, before, after };
}

export function safeText(text: string) {
    return text.replace(/<(\/?(?:before|part|after|task|story|message|brief|file|banned)\b[^>]*)>/gi, "[$1]");
}

export function buildPartPrompt(
    { kind, task, part, before, after }: PartRequest,
    files: Omit<WritingFiles, "instructions">,
    instructions: string,
): DraftPrompt {
    const kindFile = kind === "story" ? files.story : files.newsroom;

    const content = [
        `<before>\n${safeText(before)}\n</before>`,
        `<part type="${partLabels[part.type]}">\n${safeText(part.text)}\n</part>`,
        `<after>\n${safeText(after)}\n</after>`,
        `<task>\n${taskInstructions[task]}\n</task>`,
    ].join("\n\n");

    return {
        system: [files.baseline, kindFile, instructions].join("\n\n"),
        messages: [{ role: "user", content }],
    };
}
