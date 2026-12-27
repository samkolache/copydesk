import { describe, expect, it } from "vitest";
import type { Finding } from "@/lib/draft/checkReview";
import type { Flag, StoryPart } from "./placeholderStory";
import { canMove, canSend, emptyStory, isOutOfDate, openFlags, storyReducer, summarize, unreviewedParts, type StoryAction, type StoryState } from "./storyReducer";

const parts: StoryPart[] = [
    { id: "headline", kind: "headline", name: "Headline", text: "Meet Northfold Buds" },
    { id: "quote", kind: "quote", name: "Quote", text: "We love them", attribution: "[NAME]" },
];
const flags: Flag[] = [{ id: "name", partId: "quote", type: "toFill", words: "[NAME]", why: "needs a name." }];
const loaded: StoryState = { ...emptyStory, parts, draftFlags: flags };
const suggested = storyReducer(emptyStory, { type: "load", parts, flags, cutOff: false });

const run = (state: StoryState, ...actions: StoryAction[]) => actions.reduce(storyReducer, state);
const suggestions = (state: StoryState) => state.parts.map((part) => part.suggestion);

describe("storyReducer", () => {
    it("loads parts as suggestions, dropping the old selection and undo steps", () => {
        const old = { ...loaded, selectedPartId: "quote", past: [parts] };
        const next = storyReducer(old, { type: "load", parts, flags, cutOff: false });
        expect(next).toEqual(suggested);
        expect(next.past).toEqual([]);
        expect(suggestions(next)).toEqual(["finished", "finished"]);
    });

    it("marks the last part as unfinished when the draft was cut off", () => {
        const next = storyReducer(emptyStory, { type: "load", parts, flags, cutOff: true });
        expect(suggestions(next)).toEqual(["finished", "unfinished"]);
    });

    it("clears back to the empty story", () => {
        expect(storyReducer(loaded, { type: "clear" })).toBe(emptyStory);
    });

    it("selects a part, then switches to another", () => {
        const first = storyReducer(loaded, { type: "select", partId: "headline" });
        expect(first.selectedPartId).toBe("headline");
        expect(storyReducer(first, { type: "select", partId: "quote" }).selectedPartId).toBe("quote");
    });

    it("closes a part that is selected again", () => {
        const selected = { ...loaded, selectedPartId: "quote" };
        expect(storyReducer(selected, { type: "select", partId: "quote" }).selectedPartId).toBeNull();
    });

    it("ignores a part that does not exist", () => {
        expect(storyReducer(loaded, { type: "select", partId: "missing" })).toBe(loaded);
    });

    it("edits one field of one part without changing the old state", () => {
        const next = storyReducer(loaded, { type: "edit", partId: "quote", field: "attribution", value: "Ana" });
        expect(next.parts[1]).toEqual({ ...parts[1], attribution: "Ana" });
        expect(next.parts[0]).toBe(parts[0]);
        expect(next.past).toEqual([parts]);
        expect(loaded.parts[1].attribution).toBe("[NAME]");
    });

    it("closes the selected part and keeps its edits", () => {
        const edited = { ...loaded, selectedPartId: "quote", past: [parts] };
        expect(storyReducer(edited, { type: "close" })).toEqual({ ...edited, selectedPartId: null });
    });
});

describe("accept, reject and undo", () => {
    it("accepts one part and leaves the others as suggestions", () => {
        const next = run(suggested, { type: "accept", partId: "headline" });
        expect(suggestions(next)).toEqual([undefined, "finished"]);
        expect(run(next, { type: "undo" })).toEqual(suggested);
    });

    it("removes a rejected part, closes it, and brings it back with undo", () => {
        const next = run(suggested, { type: "select", partId: "quote" }, { type: "reject", partId: "quote" });
        expect(next.parts.map((part) => part.id)).toEqual(["headline"]);
        expect(next.selectedPartId).toBeNull();
        expect(run(next, { type: "undo" })).toEqual(suggested);
    });

    it("leaves an empty headline when the headline is rejected", () => {
        const next = run(suggested, { type: "reject", partId: "headline" });
        expect(next.parts[0]).toEqual({ ...parts[0], text: "" });
    });

    it("leaves an empty headline and subhead when the only part is rejected", () => {
        const only = storyReducer(emptyStory, { type: "load", parts: [parts[1]], flags, cutOff: false });
        const next = run(only, { type: "reject", partId: "quote" });
        expect(next.parts.map((part) => [part.kind, part.text])).toEqual([["headline", ""], ["subhead", ""]]);
    });

    it("accepts every finished suggestion but not an unfinished one", () => {
        const cutOff = storyReducer(emptyStory, { type: "load", parts, flags, cutOff: true });
        const next = run(cutOff, { type: "acceptAll" });
        expect(suggestions(next)).toEqual([undefined, "unfinished"]);
        expect(run(next, { type: "undo" })).toEqual(cutOff);
        expect(suggestions(run(next, { type: "accept", partId: "quote" }))).toEqual([undefined, undefined]);
    });

    it("discards every suggestion, keeps accepted parts, and leaves a headline and subhead", () => {
        const accepted = run(suggested, { type: "accept", partId: "quote" });
        const next = run(accepted, { type: "discardAll" });
        expect(next.parts.map((part) => [part.kind, part.text])).toEqual([
            ["headline", ""],
            ["subhead", ""],
            ["quote", "We love them"],
        ]);
        expect(suggestions(next)).toEqual([undefined, undefined, undefined]);
        expect(run(next, { type: "undo" })).toEqual(accepted);
    });

    it("undoes typing in one field as one change", () => {
        const type = (value: string): StoryAction => ({ type: "edit", partId: "headline", field: "text", value });
        const next = run(loaded, type("H"), type("Hi"), type("Hi!"));
        expect(next.parts[0].text).toBe("Hi!");
        expect(next.past).toHaveLength(1);
        expect(run(next, { type: "undo" })).toEqual(loaded);
    });

    it("starts a new change when typing moves to another field or part, or follows an undo", () => {
        const headline: StoryAction = { type: "edit", partId: "headline", field: "text", value: "A" };
        const quote: StoryAction = { type: "edit", partId: "quote", field: "text", value: "B" };
        const name: StoryAction = { type: "edit", partId: "quote", field: "attribution", value: "C" };
        expect(run(loaded, headline, quote, name).past).toHaveLength(3);
        expect(run(loaded, headline, { type: "close" }, headline).past).toHaveLength(2);
        expect(run(loaded, headline, quote, { type: "undo" }, headline).past).toHaveLength(2);
    });

    it("adds no undo step when there is nothing to change", () => {
        expect(run(loaded, { type: "undo" })).toBe(loaded);
        expect(run(loaded, { type: "acceptAll" })).toBe(loaded);
        expect(run(loaded, { type: "discardAll" })).toBe(loaded);
        expect(run(loaded, { type: "accept", partId: "quote" })).toBe(loaded);
        expect(run(loaded, { type: "reject", partId: "quote" })).toBe(loaded);
    });

    it("closes the selected part when undo removes it", () => {
        const next = run(
            suggested,
            { type: "discardAll" },
            { type: "select", partId: "subhead" },
            { type: "undo" },
        );
        expect(next.selectedPartId).toBeNull();
    });
});

describe("openFlags", () => {
    it("drops a flag once its words are gone from the part", () => {
        expect(openFlags(loaded)).toEqual(flags);
        const next = storyReducer(loaded, { type: "edit", partId: "quote", field: "attribution", value: "Ana" });
        expect(openFlags(next)).toEqual([]);
    });
});

describe("live checks", () => {
    const type = (value: string): StoryAction => ({ type: "edit", partId: "headline", field: "text", value });
    const headlineFlags = (state: StoryState) => openFlags(state).filter((flag) => flag.partId === "headline");
    const words = (state: StoryState) => headlineFlags(state).map((flag) => flag.words);

    it("shows a flag when a banned word is typed and drops it when it is fixed", () => {
        const typed = run(loaded, type("The best buds"));
        expect(headlineFlags(typed)).toMatchObject([{ type: "legal", words: "best" }]);
        expect(words(run(typed, type("The new buds")))).toEqual([]);
    });

    it("hides a kept flag while other words change, until its own words change", () => {
        const typed = run(loaded, type("The best buds"));
        const kept = run(typed, { type: "keep", flagId: headlineFlags(typed)[0].id });
        expect(words(kept)).toEqual([]);
        expect(words(run(kept, type("The best buds yet")))).toEqual([]);
        expect(words(run(kept, type("The bes buds"), type("The best buds")))).toEqual(["best"]);
    });

    it("keeps a flag in one part without hiding the same words in another", () => {
        const both = run(loaded, type("The best"), { type: "edit", partId: "quote", field: "text", value: "The best" });
        const kept = run(both, { type: "keep", flagId: headlineFlags(both)[0].id });
        expect(openFlags(kept).map((flag) => [flag.partId, flag.words])).toEqual([
            ["quote", "[NAME]"],
            ["quote", "best"],
        ]);
    });

    it("swaps in the suggestion as one undo step", () => {
        const typed = run(loaded, type("It empowers people"));
        const used = run(typed, { type: "useSuggestion", flagId: headlineFlags(typed)[0].id });
        expect(used.parts[0].text).toBe("It helps people");
        expect(words(used)).toEqual([]);
        expect(run(used, { type: "undo" }).parts).toEqual(typed.parts);
    });

    it("swaps whole words only, leaving longer words alone and still flagged", () => {
        const typed = run(loaded, type("We democratize sound. It democratizes music."));
        const flag = headlineFlags(typed).find((found) => found.words === "democratize")!;
        const used = run(typed, { type: "useSuggestion", flagId: flag.id });
        expect(used.parts[0].text).toBe("We open up sound. It democratizes music.");
        expect(words(used)).toEqual(["democratizes"]);
    });

    it("ignores flags that are gone or have no suggestion", () => {
        expect(run(loaded, { type: "useSuggestion", flagId: "name" })).toBe(loaded);
        expect(run(loaded, { type: "useSuggestion", flagId: "missing" })).toBe(loaded);
        expect(run(loaded, { type: "keep", flagId: "missing" })).toBe(loaded);
    });
});

describe("rewrite", () => {
    const start: StoryAction = { type: "rewriteStart", partId: "quote", task: "rewrite", kind: "newsroom" };
    const text: StoryAction = { type: "rewriteText", text: "They feel " };
    const more: StoryAction = { type: "rewriteText", text: "like nothing\n" };
    const done: StoryAction = { type: "rewriteDone" };
    const acceptIt: StoryAction = { type: "rewriteAccept", partId: "quote" };
    const edit = (value: string): StoryAction => ({ type: "edit", partId: "quote", field: "text", value });
    const ready = run(suggested, start, text, more, done);

    it("changes nothing in the story until it is accepted", () => {
        expect(ready.parts).toBe(suggested.parts);
        expect(ready.past).toEqual([]);
        expect(run(ready, { type: "rewriteReject", partId: "quote" })).toEqual(suggested);
    });

    it("changes one part on accept, as one undo step", () => {
        const next = run(ready, acceptIt);
        expect(next.parts[0]).toBe(suggested.parts[0]);
        expect(next.parts[1]).toEqual({ ...parts[1], text: "They feel like nothing", suggestion: undefined });
        expect(next.rewrites).toEqual([]);
        expect(run(next, { type: "undo" })).toEqual({ ...suggested, knownText: next.knownText });
    });

    it("can't be accepted after the part changes, until the change is undone", () => {
        const stale = run(ready, edit("Mine"));
        expect(run(stale, acceptIt)).toBe(stale);
        expect(run(stale, { type: "undo" }, acceptIt).parts[1].text).toBe("They feel like nothing");
    });

    it("stays up to date when another part changes", () => {
        const next = run(ready, { type: "edit", partId: "headline", field: "text", value: "Mine" }, acceptIt);
        expect(next.parts.map((part) => part.text)).toEqual(["Mine", "They feel like nothing"]);
    });

    it("can't be accepted while writing, stopped, failed or failing the checks", () => {
        const writing = run(suggested, start, text);
        const states = [
            writing,
            run(writing, { type: "rewriteStop" }),
            run(writing, { type: "rewriteError", message: "No" }),
            run(suggested, start, { type: "rewriteText", text: "The best" }, done),
        ];
        for (const state of states) expect(run(state, acceptIt)).toBe(state);
    });

    it("ignores late text and closes when its part goes away", () => {
        const stopped = run(suggested, start, text, { type: "rewriteStop" });
        expect(run(stopped, more, done)).toBe(stopped);
        expect(run(ready, { type: "reject", partId: "quote" }).rewrites).toEqual([]);
        expect(run(suggested, text, done)).toBe(suggested);
    });
});

describe("chat", () => {
    const ask: StoryAction = { type: "chatAsk", question: "Shorter", kind: "newsroom" };
    const suggest = (partId: string, newText: string): StoryAction => ({
        type: "chatDone",
        edits: [{ partId, newText, reason: "Shorter." }],
        skipped: [],
    });
    const acceptIt: StoryAction = { type: "rewriteAccept", partId: "quote" };
    const accepted = run(suggested, { type: "acceptAll" });
    const ready = run(accepted, ask, suggest("quote", "They feel like nothing"));
    const last = (state: StoryState) => state.chat.at(-1);

    it("turns an edit into a suggestion that changes the story only on accept, as one undo step", () => {
        expect(ready.parts).toBe(accepted.parts);
        const next = run(ready, acceptIt);
        expect(next.parts[1].text).toBe("They feel like nothing");
        expect(next.rewrites).toEqual([]);
        expect(last(next)?.edits[0].accepted).toBe(true);
        expect(run(next, { type: "undo" }).parts).toEqual(accepted.parts);
    });

    it("keeps one suggestion for each part when a reply has several", () => {
        const both = run(accepted, ask, {
            type: "chatDone",
            edits: [
                { partId: "headline", newText: "Meet Buds", reason: "Shorter." },
                { partId: "quote", newText: "They feel like nothing", reason: "Shorter." },
            ],
            skipped: [],
        });
        expect(both.rewrites).toHaveLength(2);
        const next = run(both, acceptIt);
        expect(next.rewrites.map(({ partId }) => partId)).toEqual(["headline"]);
        expect(canSend(next)).toBe(false);
        expect(canSend(run(next, { type: "rewriteReject", partId: "headline" }))).toBe(true);
    });

    it("is out of date when the part was edited while the AI was answering", () => {
        const edited = run(accepted, ask, { type: "edit", partId: "quote", field: "text", value: "Mine" });
        const late = run(edited, suggest("quote", "They feel like nothing"));
        expect(isOutOfDate(late.rewrites[0], late.parts[1])).toBe(true);
        expect(run(late, acceptIt)).toBe(late);
    });

    it("replaces a finished suggestion on the same part, and says so", () => {
        const next = run(ready, ask, suggest("quote", "Like nothing"));
        expect(next.rewrites).toHaveLength(1);
        expect(next.rewrites[0].text).toBe("Like nothing");
        expect(last(next)?.skipped[0]).toContain("replaced");
        expect(last(run(next, acceptIt))?.edits[0].accepted).toBe(true);
        expect(run(next, acceptIt).chat[0].edits[0].accepted).toBe(false);
    });

    it("leaves a suggestion that is still being written alone", () => {
        const writing = run(accepted, ask, { type: "rewriteStart", partId: "quote", task: "rewrite", kind: "newsroom" });
        const next = run(writing, suggest("quote", "Like nothing"));
        expect(next.rewrites).toEqual(writing.rewrites);
        expect(last(next)).toMatchObject({ edits: [], status: "done" });
        expect(last(next)?.skipped).toHaveLength(1);
    });

    it("leaves out an edit to a part that was removed", () => {
        const next = run(suggested, ask, { type: "reject", partId: "quote" }, suggest("quote", "Like nothing"));
        expect(next.rewrites).toEqual([]);
        expect(last(next)?.skipped).toHaveLength(1);
    });

    it("keeps chat suggestions when a rewrite starts on another part", () => {
        const next = run(ready, { type: "rewriteStart", partId: "headline", task: "rewrite", kind: "newsroom" });
        expect(next.rewrites.map(({ partId }) => partId)).toEqual(["quote", "headline"]);
    });

    it("keeps what was written when stopped, and ignores anything late", () => {
        const stopped = run(accepted, ask, { type: "chatText", text: "I sug" }, { type: "chatStop" });
        expect(last(stopped)).toMatchObject({ reply: "I sug", status: "stopped" });
        expect(run(stopped, { type: "chatText", text: "gest" }, suggest("quote", "Hi"))).toBe(stopped);
    });

    it("can't be sent while a chat suggestion is open, and sending stops an answer", () => {
        expect(canSend(ready)).toBe(false);
        expect(run(ready, { type: "sendStart" })).toBe(ready);
        const named: StoryAction = { type: "edit", partId: "quote", field: "attribution", value: "Ana" };
        const sent = run(accepted, named, ask, { type: "sendStart" }, { type: "sendDone", findings: [] });
        expect(sent.sent).toBe(true);
        expect(last(sent)?.status).toBe("stopped");
        expect(run(sent, suggest("quote", "Hi"))).toBe(sent);
    });
});

describe("send", () => {
    const start: StoryAction = { type: "sendStart" };
    const done = (...findings: Finding[]): StoryAction => ({ type: "sendDone", findings });
    const accepted = run(suggested, { type: "acceptAll" });
    const edit = (partId: string, field: "text" | "attribution", value: string): StoryAction => ({
        type: "edit",
        partId,
        field,
        value,
    });
    const rewriteQuote: StoryAction[] = [
        { type: "rewriteStart", partId: "quote", task: "rewrite", kind: "newsroom" },
        { type: "rewriteText", text: "They feel like nothing" },
    ];

    it("does nothing while a suggestion is open, or the headline is empty or missing", () => {
        const states = [
            emptyStory,
            suggested,
            run(suggested, { type: "accept", partId: "headline" }),
            run(accepted, edit("headline", "text", "  ")),
            run(accepted, ...rewriteQuote),
            run(accepted, ...rewriteQuote, { type: "rewriteDone" }),
        ];
        for (const state of states) {
            expect(canSend(state)).toBe(false);
            expect(run(state, start)).toBe(state);
        }
    });

    it("can be sent once a rewrite has been rejected, stopped or failed", () => {
        const writing = run(accepted, ...rewriteQuote);
        expect(canSend(run(writing, { type: "rewriteStop" }))).toBe(true);
        expect(canSend(run(writing, { type: "rewriteError", message: "No" }))).toBe(true);
        expect(canSend(run(writing, { type: "rewriteDone" }, { type: "rewriteReject", partId: "quote" }))).toBe(true);
    });

    const filled = run(accepted, edit("quote", "attribution", "Ana"));
    const claim: Finding = { partId: "quote", words: "love them", type: "legal", why: "may need proof." };
    const flagged = run(filled, start, done(claim));
    const words = (state: StoryState) => openFlags(state).map((flag) => flag.words);

    it("sends a clean story, and goes back to editing with nothing lost", () => {
        const sent = run(filled, start, done());
        expect(sent).toMatchObject({ sent: true, sendCheck: { status: "idle" } });
        expect(run(sent, { type: "backToEditing" }).parts).toBe(filled.parts);
    });

    it("blocks on a blank, even when the AI finds nothing, and a blank can't be kept", () => {
        const kept = run(accepted, { type: "keep", flagId: "name" });
        expect(kept).toBe(accepted);
        const blocked = run(kept, start, done());
        expect(blocked).toMatchObject({ sent: false, sendCheck: { status: "blocked" } });
        expect(words(blocked)).toEqual(["[NAME]"]);
    });

    it("blocks on a finding until the writer keeps it, even if the next check finds it again", () => {
        expect(flagged).toMatchObject({ sent: false, sendCheck: { status: "blocked" } });
        expect(words(flagged)).toEqual(["love them"]);
        const kept = run(flagged, { type: "keep", flagId: "quote:love them" });
        expect(run(kept, start, done(claim)).sent).toBe(true);
    });

    it("keeps blocking on an open finding that the next check doesn't mention", () => {
        expect(run(flagged, start, done()).sent).toBe(false);
    });

    it("doesn't send when the check fails, and can try again", () => {
        const failed = run(filled, start, { type: "sendError", message: "No" });
        expect(failed).toMatchObject({ sent: false, sendCheck: { status: "error", message: "No" } });
        expect(run(failed, start, done()).sent).toBe(true);
    });

    it("locks the story while the check runs, and ignores a late answer", () => {
        const checking = run(filled, start);
        for (const action of [
            start,
            edit("headline", "text", "Mine"),
            { type: "undo" },
            { type: "add", kind: "quote" },
            { type: "reviewStart" },
        ] satisfies StoryAction[]) {
            expect(run(checking, action)).toBe(checking);
        }
        expect(run(checking, { type: "clear" }, done())).toBe(emptyStory);
        expect(run(filled, done())).toBe(filled);
    });

    it("stops a review that is still running", () => {
        expect(run(filled, { type: "reviewStart" }, start).review).toEqual({ status: "idle" });
    });

    it.each([
        ["an edit", [edit("quote", "text", "We love them all")]],
        ["a rewrite", [
            { type: "rewriteStart", partId: "quote", task: "rewrite", kind: "newsroom" },
            { type: "rewriteText", text: "We still love them" },
            { type: "rewriteDone" },
            { type: "rewriteAccept", partId: "quote" },
        ]],
    ] satisfies [string, StoryAction[]][])("drops a part's open AI flags after %s, and undo brings them back", (_, actions) => {
        const next = run(flagged, ...actions);
        expect(words(next)).toEqual([]);
        expect(summarize(next).fixed).toBe(0);
        expect(words(run(next, { type: "undo" }))).toEqual(["love them"]);
    });

    it("keeps AI flags on other parts, and flags the writer kept, after an edit", () => {
        expect(words(run(flagged, edit("headline", "text", "Mine")))).toEqual(["love them"]);
        const kept = run(flagged, { type: "keep", flagId: "quote:love them" }, edit("quote", "text", "We love them all"));
        expect(run(kept, start, done(claim)).sent).toBe(true);
    });

    it("counts accepted suggestions, including rewrites, and takes undone ones back out", () => {
        const next = run(accepted, ...rewriteQuote, { type: "rewriteDone" }, { type: "rewriteAccept", partId: "quote" });
        expect(summarize(next)).toMatchObject({ accepted: 3, edited: 0 });
        expect(summarize(run(next, { type: "undo" })).accepted).toBe(2);
        expect(summarize(run(next, { type: "undo" }, { type: "undo" })).accepted).toBe(0);
    });

    it("counts each edited part once, and only flags the writer dealt with", () => {
        expect(summarize(accepted)).toEqual({ accepted: 2, edited: 0, fixed: 0 });
        const typedOver = run(accepted, edit("quote", "text", "Good"), edit("quote", "attribution", "Ana"));
        expect(summarize(typedOver)).toEqual({ accepted: 2, edited: 1, fixed: 0 });

        const wordy = run(accepted, edit("headline", "text", "The best buds empower people"));
        const kept = run(wordy, { type: "keep", flagId: "headline:best" });
        const used = run(kept, { type: "useSuggestion", flagId: "headline:empower" });
        expect(summarize(kept).fixed).toBe(1);
        expect(summarize(used).fixed).toBe(2);
        expect(summarize(run(used, { type: "undo" })).fixed).toBe(1);
    });

    it("doesn't count flags in a rejected part as fixed", () => {
        const next = run(suggested, { type: "reject", partId: "quote" }, { type: "acceptAll" });
        expect(summarize(next)).toEqual({ accepted: 1, edited: 0, fixed: 0 });
    });
});

describe("add, move and delete", () => {
    const full: StoryPart[] = [
        { id: "headline", kind: "headline", name: "Headline", text: "Meet Buds" },
        { id: "subhead", kind: "subhead", name: "Subhead", text: "All-day sound" },
        { id: "opening", kind: "opening", name: "Opening paragraph", dateline: "AUSTIN", text: "One. Two." },
        { id: "fit", kind: "paragraph", name: "Paragraph", text: "The best fit. Two." },
        { id: "price", kind: "section", name: "Price", heading: "Price", text: "It costs [PRICE]." },
        { id: "quote", kind: "quote", name: "Quote", text: "We love them", attribution: "Ana" },
        { id: "about", kind: "about", name: "About", heading: "About", text: "We make things." },
        { id: "contact", kind: "contact", name: "Contact", heading: "Contact", text: "Press Office" },
    ];
    const story: StoryState = { ...emptyStory, parts: full };
    const ids = (state: StoryState) => state.parts.map((part) => part.id);
    const undo: StoryAction = { type: "undo" };
    const add = (kind: "paragraph" | "quote" | "image"): StoryAction => ({ type: "add", kind });
    const move = (partId: string, direction: "up" | "down"): StoryAction => ({ type: "move", partId, direction });
    const remove = (partId: string): StoryAction => ({ type: "delete", partId });
    const select = (partId: string): StoryAction => ({ type: "select", partId });
    const suggestFor = (partId: string): StoryAction[] => [
        { type: "chatAsk", question: "Shorter", kind: "newsroom" },
        { type: "chatDone", edits: [{ partId, newText: "It fits. It stays.", reason: "Shorter." }], skipped: [] },
    ];

    it.each([
        [null, "about"],
        ["fit", "price"],
        ["price", "quote"],
        ["headline", "fit"],
        ["opening", "fit"],
        ["contact", "about"],
    ])("with %s selected, adds before %s", (selected, next) => {
        const state = run({ ...story, selectedPartId: selected }, add("paragraph"));
        expect(state.parts[ids(state).indexOf("added-1") + 1].id).toBe(next);
        expect(state.selectedPartId).toBe("added-1");
    });

    it("adds at the end when there is no About or contact part", () => {
        expect(ids(run({ ...story, parts: full.slice(0, 4) }, add("image"))).at(-1)).toBe("added-1");
    });

    it("adds an empty part that is the writer's own, as one undo step", () => {
        const next = run(story, add("quote"));
        expect(next.parts[6]).toEqual({ id: "added-1", kind: "quote", name: "Quote", text: "", attribution: "" });
        expect(next.past).toHaveLength(1);
        expect(canSend(next)).toBe(true);
        expect(run(next, undo).parts).toBe(full);
        expect(run(next, undo).selectedPartId).toBeNull();
    });

    it("never uses the same id twice, even after undo", () => {
        const next = run(story, add("paragraph"), ...suggestFor("fit"), undo, add("paragraph"), add("quote"));
        expect(ids(next).filter((id) => id.startsWith("added"))).toEqual(["added-2", "added-3"]);
    });

    it("moves a part past a section, as one undo step, and keeps it selected", () => {
        const next = run(story, select("quote"), move("quote", "up"));
        expect(ids(next).slice(3, 6)).toEqual(["fit", "quote", "price"]);
        expect(next.selectedPartId).toBe("quote");
        expect(run(next, move("quote", "down")).parts).toEqual(full);
        expect(run(next, undo).parts).toBe(full);
    });

    it("does nothing at the edges, or for parts that stay where they are", () => {
        expect(canMove(full, "fit", "down")).toBe(true);
        for (const action of [
            move("fit", "up"),
            move("quote", "down"),
            move("missing", "up"),
            ...full.filter(({ id }) => id !== "fit" && id !== "quote").flatMap(({ id }) => [
                move(id, "up"),
                move(id, "down"),
                remove(id),
            ]),
        ]) {
            expect(run(story, action)).toBe(story);
        }
    });

    it("keeps an open suggestion usable when its part moves", () => {
        const next = run(story, ...suggestFor("fit"), move("fit", "down"), { type: "rewriteAccept", partId: "fit" });
        expect(next.parts[4]).toMatchObject({ id: "fit", text: "It fits. It stays." });
    });

    it("deletes a part with its flags and open suggestion, so nothing hidden blocks Send", () => {
        const open = run(story, select("fit"), ...suggestFor("fit"));
        expect(canSend(open)).toBe(false);
        const next = run(open, remove("fit"));
        expect(ids(next)).not.toContain("fit");
        expect(next.selectedPartId).toBeNull();
        expect(next.rewrites).toEqual([]);
        expect(openFlags(next).map((flag) => flag.partId)).toEqual(["price"]);
        expect(canSend(next)).toBe(true);
        expect(run(next, undo).parts).toBe(full);
    });

    it("drops a rewrite that is still being written when its part is deleted", () => {
        const writing = run(story, { type: "rewriteStart", partId: "fit", task: "shorten", kind: "newsroom" });
        const next = run(writing, remove("fit"));
        expect(canSend(next)).toBe(true);
        expect(run(next, { type: "rewriteText", text: "Late" }, { type: "rewriteDone" })).toBe(next);
    });

    it("deletes an AI suggestion that was the last one open", () => {
        const quoteOpen = run({ ...story, parts: [...full.slice(0, 5), { ...full[5], suggestion: "finished" }] });
        expect(canSend(quoteOpen)).toBe(false);
        expect(canSend(run(quoteOpen, remove("quote")))).toBe(true);
    });

    it("keeps a flag kept after its part is deleted and brought back", () => {
        const kept = run(story, { type: "keep", flagId: "fit:best" });
        const typing: StoryAction = { type: "edit", partId: "headline", field: "text", value: "Hi" };
        expect(openFlags(run(kept, remove("fit"), typing, undo, undo))).toEqual(openFlags(kept));
    });

    it("ignores review findings for a part that was deleted while the AI was reading", () => {
        const next = run(story, { type: "reviewStart" }, remove("fit"), {
            type: "reviewDone",
            findings: [{ partId: "fit", words: "fit", type: "style", why: "is vague." }],
        });
        expect(next.review).toEqual({ status: "done", found: 0 });
    });

    it("leaves an empty headline and subhead when the only part is deleted", () => {
        const next = run({ ...story, parts: [full[3]] }, remove("fit"));
        expect(next.parts.map((part) => [part.kind, part.text])).toEqual([["headline", ""], ["subhead", ""]]);
    });
});

describe("tidying the draft", () => {
    const draft: StoryPart[] = [
        { id: "headline", kind: "headline", name: "Headline", text: "Meet Northfold Buds" },
        { id: "a", kind: "paragraph", name: "Paragraph", text: "They empower people to listen. They connect on their own." },
    ];
    const fix: Finding = { partId: "a", words: "empower", type: "style", why: "is vague.", suggestion: "help" };
    const claim: Finding = { partId: "a", words: "connect on their own", type: "legal", why: "isn't in your brief." };
    const tidying = run(emptyStory, { type: "load", parts: draft, flags: [], cutOff: false, tidy: true });
    const done = (...findings: Finding[]): StoryAction => ({ type: "tidyDone", findings, kind: "newsroom" });

    it("fixes the AI's own words and leaves only the claim to confirm", () => {
        const next = run(tidying, done(fix, claim));
        expect(next.isTidying).toBe(false);
        expect(next.parts[1].text).toBe("They help people to listen. They connect on their own.");
        expect(openFlags(next)).toMatchObject([{ words: "connect on their own", type: "legal", source: "cleanup" }]);
        expect(next.past).toEqual([]);
        expect(unreviewedParts(next)).toEqual([]);
    });

    it("keeps the draft, with a flag, when the check fails or is stopped", () => {
        const next = run(tidying, { type: "tidyStop" });
        expect(next.parts).toBe(tidying.parts);
        expect(openFlags(next)).toMatchObject([{ words: "empower" }]);
        expect(next.review.status).toBe("error");
        expect(run(next, done(fix))).toBe(next);
    });

    it("never changes a draft the writer has already touched", () => {
        const touched = run(tidying, { type: "accept", partId: "a" }, done(fix));
        expect(touched.parts[1].text).toContain("empower");
    });

    it("hides the AI's own style point, but shows it when the writer asks for a review", () => {
        const quibble: Finding = { partId: "a", words: "on their own", type: "style", why: "is vague." };
        const next = run(tidying, done(fix, quibble));
        expect(openFlags(next)).toEqual([]);
        const reviewed = run(next, { type: "reviewStart" }, { type: "reviewDone", findings: [quibble] });
        expect(openFlags(reviewed)).toMatchObject([{ words: "on their own", type: "style", source: "ai" }]);
    });

    it("keeps a claim to confirm when a later review doesn't mention it", () => {
        const next = run(tidying, done(claim), { type: "reviewStart" }, { type: "reviewDone", findings: [] });
        expect(openFlags(next).map((flag) => flag.words)).toContain("connect on their own");
    });
});

describe("reviewing the writer's changes", () => {
    const type = (value: string, partId = "headline"): StoryAction => ({ type: "edit", partId, field: "text", value });
    const undo: StoryAction = { type: "undo" };
    const accepted = run(suggested, { type: "acceptAll" });
    const changed = (state: StoryState) => unreviewedParts(state).map((part) => part.id);
    const reviewed = (state: StoryState) => run(state, { type: "reviewStart" }, { type: "reviewDone", findings: [] });
    const rewriteOf = (partId: string, text: string): StoryAction[] => [
        { type: "rewriteStart", partId, task: "rewrite", kind: "newsroom" },
        { type: "rewriteText", text },
        { type: "rewriteDone" },
        { type: "rewriteAccept", partId },
    ];

    it("counts an edited part once, and takes it out when the edit is undone or typed back", () => {
        expect(changed(accepted)).toEqual([]);
        const edited = run(accepted, type("Mi"), type("Mine"));
        expect(changed(edited)).toEqual(["headline"]);
        expect(changed(run(edited, undo))).toEqual([]);
        expect(changed(run(edited, type(parts[0].text)))).toEqual([]);
    });

    it("counts an added part once it has words", () => {
        const added = run(accepted, { type: "add", kind: "paragraph" });
        expect(changed(added)).toEqual([]);
        expect(changed(run(added, type("Mine", "added-1")))).toEqual(["added-1"]);
    });

    it("doesn't count accepted AI text until the writer changes it", () => {
        const next = run(accepted, ...rewriteOf("headline", "Say hello to Northfold Buds"));
        expect(next.parts[0].text).toBe("Say hello to Northfold Buds");
        expect(changed(next)).toEqual([]);
        expect(changed(run(next, type("Say hello")))).toEqual(["headline"]);
    });

    it("still counts the writer's own words after AI reworks them", () => {
        const next = run(accepted, type("Mine"), ...rewriteOf("headline", "Mine, but shorter"));
        expect(next.parts[0].text).toBe("Mine, but shorter");
        expect(changed(next)).toEqual(["headline"]);
    });

    it("clears the count after a review, but not for edits made while it ran, or when it fails", () => {
        const edited = run(accepted, type("Mine"));
        expect(changed(reviewed(edited))).toEqual([]);
        expect(changed(run(edited, { type: "reviewStart" }, { type: "reviewError", message: "No" }))).toEqual(["headline"]);
        const during = run(edited, { type: "reviewStart" }, type("Newer"), { type: "reviewDone", findings: [] });
        expect(changed(during)).toEqual(["headline"]);
    });
});
