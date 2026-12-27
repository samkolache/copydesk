import type Anthropic from "@anthropic-ai/sdk";
import { safeText } from "./buildPartPrompt";
import { isPart, maxReviewLength, partBlock, type ReviewPart } from "./buildReviewPrompt";
import type { DraftKind, DraftPrompt, WritingFiles } from "./buildPrompt";
import { readEdit, suggestEditTool, type SuggestedEdit } from "./checkEdits";

export const maxQuestionLength = 1_000;
export const maxExchanges = 20;
export const maxHistoryLength = 40_000;
export const maxStoryLength = maxReviewLength;
export const maxChatLength = 150_000;

const outcomes = {
    open: "The writer hasn't decided on this suggestion yet.",
    accepted: "The writer accepted this suggestion.",
    closed: "The writer didn't use this suggestion.",
} as const;

export type EditOutcome = keyof typeof outcomes;

export type PastExchange = {
    question: string;
    reply: string;
    edits: (SuggestedEdit & { outcome: EditOutcome })[];
};

export type ChatRequest = {
    kind: DraftKind;
    parts: ReviewPart[];
    history: PastExchange[];
    question: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function exchangeLength({ question, reply, edits }: PastExchange) {
    return edits.reduce(
        (total, { partId, newText, reason }) => total + partId.length + newText.length + reason.length,
        question.length + reply.length,
    );
}

function historyLength(history: PastExchange[]) {
    return history.reduce((total, exchange) => total + exchangeLength(exchange), 0);
}

export function recentHistory(history: PastExchange[]) {
    let recent = history.slice(-maxExchanges);
    while (historyLength(recent) > maxHistoryLength) recent = recent.slice(1);
    return recent;
}

function readExchange(value: unknown): PastExchange | null {
    if (!isRecord(value) || !Array.isArray(value.edits)) return null;
    const { question, reply } = value;
    if (typeof question !== "string" || !question.trim() || question.length > maxQuestionLength) return null;
    if (typeof reply !== "string") return null;

    const edits = value.edits.flatMap((item: unknown) => {
        const edit = readEdit(item);
        const outcome = isRecord(item) ? item.outcome : null;
        if (!edit || typeof outcome !== "string" || !Object.hasOwn(outcomes, outcome)) return [];
        return [{ ...edit, outcome: outcome as EditOutcome }];
    });

    if (edits.length !== value.edits.length) return null;
    if (!reply.trim() && edits.length === 0) return null;
    return { question, reply, edits };
}

export function readChatRequest(body: string): ChatRequest | "tooLong" | null {
    let data: unknown;
    try {
        data = JSON.parse(body);
    } catch {
        return null;
    }

    if (!isRecord(data) || !Array.isArray(data.parts) || !Array.isArray(data.history)) return null;
    const { kind, parts, question } = data;

    if (kind !== "newsroom" && kind !== "story") return null;
    if (parts.length === 0 || !parts.every(isPart)) return null;
    if (typeof question !== "string" || !question.trim()) return null;

    if (question.length > maxQuestionLength || data.history.length > maxExchanges) return "tooLong";
    if (JSON.stringify(parts).length > maxStoryLength) return "tooLong";

    const history = data.history.flatMap((item) => readExchange(item) ?? []);
    if (history.length !== data.history.length) return null;
    if (historyLength(history) > maxHistoryLength) return "tooLong";

    return { kind, parts, history, question };
}

function messageBlock(question: string): Anthropic.TextBlockParam {
    return { type: "text", text: `<message>\n${safeText(question.trim())}\n</message>` };
}

export function buildChatPrompt(
    { kind, parts, history, question }: ChatRequest,
    files: Omit<WritingFiles, "instructions">,
    instructions: string,
): DraftPrompt {
    const kindFile = kind === "story" ? files.story : files.newsroom;
    const messages: Anthropic.MessageParam[] = [];
    let results: Anthropic.ToolResultBlockParam[] = [];

    history.forEach(({ question: asked, reply, edits }, turn) => {
        const calls = edits.map(({ partId, newText, reason }, index): Anthropic.ToolUseBlockParam => ({
            type: "tool_use",
            id: `edit_${turn}_${index}`,
            name: suggestEditTool.name,
            input: { partId, newText, reason },
        }));
        const text: Anthropic.TextBlockParam[] = reply.trim() ? [{ type: "text", text: reply.trim() }] : [];

        messages.push(
            { role: "user", content: [...results, messageBlock(asked)] },
            { role: "assistant", content: [...text, ...calls] },
        );
        results = edits.map(({ outcome }, index) => ({
            type: "tool_result",
            tool_use_id: `edit_${turn}_${index}`,
            content: outcomes[outcome],
        }));
    });

    const story = `<story>\n${parts.map(partBlock).join("\n\n")}\n</story>`;
    messages.push({ role: "user", content: [...results, { type: "text", text: story }, messageBlock(question)] });

    return { system: [files.baseline, kindFile, instructions].join("\n\n"), messages };
}
