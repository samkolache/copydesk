import { recentHistory, type ChatRequest, type EditOutcome, type PastExchange } from "@/lib/draft/buildChatPrompt";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import type { ChatEdit, Exchange, Rewrite, StoryState } from "./storyReducer";

export function editOutcome(edit: ChatEdit, rewrites: Rewrite[]): EditOutcome {
    if (rewrites.some((rewrite) => rewrite.editId === edit.id)) return "open";
    return edit.accepted ? "accepted" : "closed";
}

export function toHistory(chat: Exchange[], rewrites: Rewrite[]): PastExchange[] {
    return chat
        .filter(({ reply, edits }) => reply.trim() || edits.length > 0)
        .map(({ question, reply, edits }) => ({
            question,
            reply,
            edits: edits.map((edit) => ({
                partId: edit.partId,
                newText: edit.newText,
                reason: edit.reason,
                outcome: editOutcome(edit, rewrites),
            })),
        }));
}

export function toChatRequest(
    { parts, chat, rewrites }: Pick<StoryState, "parts" | "chat" | "rewrites">,
    question: string,
    kind: DraftKind,
): ChatRequest {
    return {
        kind,
        parts: parts.map(({ id, kind: type, text, heading, dateline, attribution }) => ({
            id,
            type,
            text,
            heading,
            dateline,
            attribution,
        })),
        history: recentHistory(toHistory(chat, rewrites)),
        question,
    };
}
