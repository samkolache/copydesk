import { expect, it } from "vitest";
import { announcementFor, type Moment } from "./announcements";
import type { Flag, StoryPart } from "./placeholderStory";
import type { Exchange, Rewrite } from "./storyReducer";

const part: StoryPart = { id: "a", kind: "paragraph", name: "Paragraph", text: "They fit well." };
const flag: Flag = { id: "f", partId: "a", type: "legal", words: "fit", why: "needs proof." };
const ready: Moment = {
    draft: { status: "ready" },
    parts: [part],
    flags: [flag],
    review: { status: "idle" },
    sendCheck: { status: "idle" },
    isSent: false,
    rewrites: [],
    chat: [],
};
const rewrite = (status: "writing" | "done" | "stopped", text: string): Rewrite => ({
    partId: "a", task: "rewrite", kind: "story", source: part, text, status,
});
const exchange: Exchange = {
    question: "Shorter", kind: "story", sources: [part], reply: "", edits: [], skipped: [], status: "answering",
};
const edit = { id: "1", partId: "a", partName: "Paragraph", newText: "Hi", reason: "Shorter.", accepted: false };

const cases: [string, Partial<Moment> | null, Partial<Moment>, string][] = [
    ["the draft starts", null, { draft: { status: "writing" } }, "AI is writing your draft."],
    ["the draft is ready", { draft: { status: "tidying" } }, {}, "Draft ready. 1 part, 1 check."],
    [
        "the draft is stopped",
        { draft: { status: "writing" } },
        { draft: { status: "ended", message: "Stopped. Your draft so far is kept." } },
        "Stopped. Your draft so far is kept.",
    ],
    ["nothing happens", {}, {}, ""],
    ["a review finds checks", { review: { status: "running", parts: [part] } }, { review: { status: "done", found: 2 } }, "Review finished. 2 new checks."],
    ["a review finds nothing", { review: { status: "running", parts: [part] } }, { review: { status: "done", found: 0 } }, "Review finished. No new checks."],
    ["a review fails", { review: { status: "running", parts: [part] } }, { review: { status: "error", message: "Busy." } }, "Busy."],
    ["a rewrite streams", { rewrites: [rewrite("writing", "They")] }, { rewrites: [rewrite("writing", "They fit")] }, ""],
    ["a rewrite is ready", { rewrites: [rewrite("writing", "They fit.")] }, { rewrites: [rewrite("done", "They fit.")] }, "Suggestion ready."],
    ["a rewrite fails the checks", { rewrites: [rewrite("writing", "")] }, { rewrites: [rewrite("done", "The best fit.")] }, "Suggestion ready, but it didn’t pass the checks."],
    ["an answer streams", { chat: [exchange] }, { chat: [{ ...exchange, reply: "Here" }] }, ""],
    ["an answer has an edit", { chat: [exchange] }, { chat: [{ ...exchange, status: "done", edits: [edit] }] }, "Suggestion ready."],
    ["an answer leaves an edit out", { chat: [exchange] }, { chat: [{ ...exchange, status: "done", skipped: ["Left out."] }] }, "The AI answered. Left out."],
    ["the final check starts", {}, { sendCheck: { status: "running" } }, "Checking your story…"],
    ["the final check blocks", { sendCheck: { status: "running" } }, { sendCheck: { status: "blocked" } }, "1 thing to fix before you send."],
    ["the final check fails", { sendCheck: { status: "running" } }, { sendCheck: { status: "error", message: "Busy." } }, "Your story wasn’t sent."],
    ["the story is sent", { sendCheck: { status: "running" } }, { isSent: true }, "Sent."],
];

it.each(cases)("says the right thing when %s", (_, before, now, message) => {
    expect(announcementFor(before && { ...ready, ...before }, { ...ready, ...now })).toBe(message);
});
