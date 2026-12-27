import { reviewFields, type ReviewPart } from "./buildReviewPrompt";
import { findBannedWords } from "./checkDraft";
import { wholeWords } from "./wholeWords";

const findingTypes = ["legal", "brand", "style"] as const;

export type Finding = {
    partId: string;
    words: string;
    type: (typeof findingTypes)[number];
    why: string;
    suggestion?: string;
};

type RawFinding = Omit<Finding, "suggestion"> & { suggestion: string | null };

export const reviewSchema = {
    type: "object",
    properties: {
        findings: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    partId: { type: "string" },
                    words: { type: "string" },
                    type: { type: "string", enum: findingTypes },
                    why: { type: "string" },
                    suggestion: { anyOf: [{ type: "string" }, { type: "null" }] },
                },
                required: ["partId", "words", "type", "why", "suggestion"],
                additionalProperties: false,
            },
        },
    },
    required: ["findings"],
    additionalProperties: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isRawFinding(value: unknown): value is RawFinding {
    return (
        isRecord(value) &&
        typeof value.partId === "string" &&
        typeof value.words === "string" &&
        findingTypes.some((type) => type === value.type) &&
        typeof value.why === "string" &&
        (value.suggestion === null || typeof value.suggestion === "string")
    );
}

function isOnPage(words: string, part: ReviewPart) {
    return reviewFields.some((field) => wholeWords(words).test(part[field] ?? ""));
}

function usableSuggestion(suggestion: string | null, words: string, part: ReviewPart) {
    const text = suggestion?.trim();
    if (!text || part.type === "quote") return undefined;
    if (wholeWords(words).test(text) || findBannedWords(text).length > 0) return undefined;
    return text;
}

export function checkReview(answer: string, parts: ReviewPart[]): Finding[] | null {
    let data: unknown;
    try {
        data = JSON.parse(answer);
    } catch {
        return null;
    }

    if (!isRecord(data) || !Array.isArray(data.findings) || !data.findings.every(isRawFinding)) return null;

    return data.findings.flatMap(({ partId, type, ...raw }): Finding[] => {
        const words = raw.words.trim();
        const why = raw.why.trim();
        const part = parts.find(({ id }) => id === partId);

        if (!part || !words || !why || words.includes("[") || !isOnPage(words, part)) return [];

        return [{ partId, words, type, why, suggestion: usableSuggestion(raw.suggestion, words, part) }];
    });
}
