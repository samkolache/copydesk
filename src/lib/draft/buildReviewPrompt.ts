import { partLabels, safeText, type RewritePartType } from "./buildPartPrompt";
import { briefContent, type DraftInput, type DraftKind, type DraftPrompt, type WritingFiles } from "./buildPrompt";
import { findBannedWords } from "./checkDraft";

export const maxReviewLength = 50_000;

const fieldLabels = {
    heading: "Heading",
    dateline: "Dateline",
    text: "Text",
    attribution: "Said by",
} as const;

export const reviewFields = ["heading", "dateline", "text", "attribution"] as const;

export type ReviewPart = {
    id: string;
    type: RewritePartType;
    text: string;
    heading?: string;
    dateline?: string;
    attribution?: string;
};

export type ReviewRequest = {
    kind: DraftKind;
    parts: ReviewPart[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

export function isPart(value: unknown): value is ReviewPart {
    if (!isRecord(value)) return false;
    return (
        typeof value.id === "string" &&
        /^[\w-]{1,60}$/.test(value.id) &&
        typeof value.type === "string" &&
        Object.hasOwn(partLabels, value.type) &&
        typeof value.text === "string" &&
        reviewFields.every((field) => value[field] === undefined || typeof value[field] === "string")
    );
}

export function readReviewRequest(body: string): ReviewRequest | null {
    let data: unknown;
    try {
        data = JSON.parse(body);
    } catch {
        return null;
    }

    if (!isRecord(data) || !Array.isArray(data.parts)) return null;
    const { kind, parts } = data;

    if (kind !== "newsroom" && kind !== "story") return null;
    if (!parts.every(isPart)) return null;
    if (!parts.some((part) => reviewFields.some((field) => part[field]?.trim()))) return null;

    return { kind, parts };
}

export function partBlock(part: ReviewPart) {
    const lines = reviewFields
        .filter((field) => part[field]?.trim())
        .map((field) => `${fieldLabels[field]}: ${safeText(part[field] ?? "")}`);

    return [`<part id="${part.id}" type="${partLabels[part.type]}">`, ...lines, "</part>"].join("\n");
}

function bannedBlock(parts: ReviewPart[]) {
    const lines = parts
        .filter((part) => part.type !== "quote")
        .flatMap((part) =>
            findBannedWords(`${part.heading ?? ""}\n${part.text}`).map(({ found }) => `${part.id}: ${found}`),
        );
    return `<banned>\n${lines.join("\n") || "none"}\n</banned>`;
}

export function buildReviewPrompt(
    { kind, parts }: ReviewRequest,
    files: Omit<WritingFiles, "instructions">,
    instructions: string,
    brief?: DraftInput,
): DraftPrompt {
    const kindFile = kind === "story" ? files.story : files.newsroom;
    const story = parts.map(partBlock).join("\n\n");

    return {
        system: [files.baseline, kindFile, instructions].join("\n\n"),
        messages: [
            {
                role: "user",
                content: brief ? [...briefContent(brief), { type: "text", text: `${story}\n\n${bannedBlock(parts)}` }] : story,
            },
        ],
    };
}
