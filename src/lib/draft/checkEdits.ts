import type Anthropic from "@anthropic-ai/sdk";
import { partLabels, type RewritePartType } from "./buildPartPrompt";
import type { ReviewPart } from "./buildReviewPrompt";

export type SuggestedEdit = {
    partId: string;
    newText: string;
    reason: string;
};

export const partLimits: Record<RewritePartType, number> = {
    headline: 150,
    subhead: 250,
    opening: 1000,
    paragraph: 1000,
    quote: 600,
    image: 300,
    section: 1500,
    about: 1000,
    contact: 500,
};

export const suggestEditTool = {
    name: "suggest_edit",
    description:
        "Suggest new text for one part of the story. The writer sees it as a suggestion next to her text, and the story changes only if she accepts it. Use this whenever she asks for a change, instead of writing the new text in your reply. Don't use it to answer a question. Call it once for each part that should change, and never twice for the same part.",
    strict: true,
    input_schema: {
        type: "object",
        properties: {
            partId: { type: "string", description: "The id of the part to change, copied exactly from the story." },
            newText: { type: "string", description: "The complete new text for the part. It replaces the whole Text line." },
            reason: { type: "string", description: "One short sentence for the writer that says what changed and why." },
        },
        required: ["partId", "newText", "reason"],
        additionalProperties: false,
    },
} satisfies Anthropic.Tool;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

export function readEdit(value: unknown): SuggestedEdit | null {
    if (!isRecord(value)) return null;
    const { partId, newText, reason } = value;
    if (typeof partId !== "string" || typeof newText !== "string" || typeof reason !== "string") return null;
    return { partId, newText, reason };
}

export function checkEdits(content: Anthropic.ContentBlock[], parts: ReviewPart[]) {
    const edits: SuggestedEdit[] = [];
    const skipped: string[] = [];

    for (const block of content) {
        if (block.type !== "tool_use") continue;

        const input = block.name === suggestEditTool.name ? readEdit(block.input) : null;
        const part = parts.find(({ id }) => id === input?.partId);

        if (!input) {
            skipped.push("The AI sent an edit we couldn’t read, so it was left out.");
            continue;
        }
        if (!part) {
            skipped.push("The AI tried to change a part that isn’t in your story, so that edit was left out.");
            continue;
        }

        const newText = input.newText.trim();
        const label = partLabels[part.type];

        if (!newText) {
            skipped.push(`The AI’s edit to the ${label} was empty, so it was left out.`);
        } else if (newText === part.text.trim()) {
            skipped.push(`The AI’s edit to the ${label} changed nothing, so it was left out.`);
        } else if (newText.length > Math.max(partLimits[part.type], part.text.length)) {
            skipped.push(`The AI’s edit to the ${label} was too long, so it was left out.`);
        } else if (edits.some(({ partId }) => partId === part.id)) {
            skipped.push(`The AI suggested more than one edit to the same ${label}. Only the first is shown.`);
        } else {
            edits.push({ partId: part.id, newText, reason: input.reason.trim() });
        }
    }

    return { edits, skipped };
}
