import { count } from "./count";
import type { Flag, StoryPart } from "./placeholderStory";
import { rewriteProblems, type Exchange, type Review, type Rewrite, type SendCheck } from "./storyReducer";

export type DraftStatus = { status: "writing" | "tidying" | "ready" } | { status: "ended"; message: string };

export type Moment = {
    draft: DraftStatus;
    parts: StoryPart[];
    flags: Flag[];
    review: Review;
    sendCheck: SendCheck;
    isSent: boolean;
    rewrites: Rewrite[];
    chat: Exchange[];
};

function draftMessage({ draft, parts, flags }: Moment) {
    switch (draft.status) {
        case "writing":
            return "AI is writing your draft.";
        case "tidying":
            return "Tidying up the draft.";
        case "ready":
            return `Draft ready. ${count(parts.length, "part", "parts")}, ${count(flags.length, "check", "checks")}.`;
        case "ended":
            return draft.message;
    }
}

function reviewMessage(review: Review) {
    switch (review.status) {
        case "idle":
            return "";
        case "running":
            return "AI is reviewing your story.";
        case "done":
            return `Review finished. ${review.found === 0 ? "No new checks" : count(review.found, "new check", "new checks")}.`;
        case "error":
            return review.message;
    }
}

function rewriteMessage(rewrite: Rewrite) {
    switch (rewrite.status) {
        case "writing":
            return "AI is writing a suggestion.";
        case "done":
            return rewriteProblems(rewrite).length > 0
                ? "Suggestion ready, but it didn’t pass the checks."
                : "Suggestion ready.";
        case "stopped":
            return "Suggestion stopped.";
        case "error":
            return rewrite.message;
    }
}

function chatMessage(exchange: Exchange) {
    switch (exchange.status) {
        case "answering":
            return "AI is answering.";
        case "done": {
            const { edits, skipped } = exchange;
            const ready = edits.length === 1 ? "Suggestion ready." : `${edits.length} suggestions ready.`;
            return [edits.length === 0 ? "The AI answered." : ready, ...skipped].join(" ");
        }
        case "stopped":
            return "Answer stopped.";
        case "error":
            return exchange.message;
    }
}

function sendMessage({ sendCheck, flags }: Moment) {
    switch (sendCheck.status) {
        case "idle":
            return "";
        case "running":
            return "Checking your story…";
        case "blocked":
            return `${count(flags.length, "thing", "things")} to fix before you send.`;
        case "error":
            return "Your story wasn’t sent.";
    }
}

export function announcementFor(before: Moment | null, now: Moment) {
    if (!before) return draftMessage(now);

    const messages: string[] = [];
    const lastExchange = now.chat.at(-1);

    if (now.draft.status !== before.draft.status) messages.push(draftMessage(now));
    if (now.review.status !== before.review.status) messages.push(reviewMessage(now.review));
    for (const rewrite of now.rewrites) {
        const earlier = before.rewrites.find(({ partId }) => partId === rewrite.partId);
        if (rewrite.task !== "chat" && rewrite.status !== earlier?.status) messages.push(rewriteMessage(rewrite));
    }
    if (lastExchange && (now.chat.length !== before.chat.length || lastExchange.status !== before.chat.at(-1)?.status)) {
        messages.push(chatMessage(lastExchange));
    }
    if (now.sendCheck.status !== before.sendCheck.status) messages.push(sendMessage(now));
    if (now.isSent && !before.isSent) messages.push("Sent.");

    return messages.filter(Boolean).join(" ");
}
