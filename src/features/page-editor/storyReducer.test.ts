import { describe, expect, it } from "vitest";
import type { Flag, StoryPart } from "./placeholderStory";
import { emptyStory, openFlags, storyReducer, type StoryState } from "./storyReducer";

const parts: StoryPart[] = [
    { id: "headline", kind: "headline", name: "Headline", text: "Meet Northfold Buds" },
    { id: "quote", kind: "quote", name: "Quote", text: "We love them", attribution: "[NAME]" },
];
const flags: Flag[] = [{ id: "name", partId: "quote", type: "toFill", words: "[NAME]", why: "needs a name." }];
const loaded: StoryState = { parts, flags, selectedPartId: null, edited: false };

describe("storyReducer", () => {
    it("loads a story, dropping the old selection and edits", () => {
        const old = { ...loaded, selectedPartId: "quote", edited: true };
        expect(storyReducer(old, { type: "load", parts, flags })).toEqual(loaded);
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
        expect(next.edited).toBe(true);
        expect(loaded.parts[1].attribution).toBe("[NAME]");
    });

    it("closes the selected part and keeps its edits", () => {
        const edited = { ...loaded, selectedPartId: "quote", edited: true };
        expect(storyReducer(edited, { type: "close" })).toEqual({ ...edited, selectedPartId: null });
    });
});

describe("openFlags", () => {
    it("drops a flag once its words are gone from the part", () => {
        expect(openFlags(loaded)).toEqual(flags);
        const next = storyReducer(loaded, { type: "edit", partId: "quote", field: "attribution", value: "Ana" });
        expect(openFlags(next)).toEqual([]);
    });
});
