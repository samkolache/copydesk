import { expect, it } from "vitest";
import type { Finding } from "@/lib/draft/checkReview";
import { findFlags } from "./findFlags";
import { mergeFindings } from "./mergeFindings";
import type { Flag, StoryPart } from "./placeholderStory";

const part = (text: string): StoryPart => ({ id: "a", kind: "paragraph", name: "Paragraph", text });
const finding = (words: string): Finding => ({ partId: "a", words, type: "legal", why: "may need proof." });
const claim: Flag = { id: "claim", partId: "a", type: "legal", words: "the fastest lamp", why: "needs proof." };

function merge(text: string, findings: Finding[], draftFlags: Flag[] = [], keptFlagIds: string[] = []) {
    const parts = [part(text)];
    const { flags, found } = mergeFindings({ parts, draftFlags, keptFlagIds }, findings);
    return { flags, found, shown: findFlags(parts, flags).map(({ words, source }) => [words, source]) };
}

it("adds AI findings next to the code checks", () => {
    const { shown, found } = merge("The fastest lamp for [PRICE]", [finding("fastest lamp")]);
    expect(shown).toEqual([["fastest lamp", "ai"], ["[PRICE]", undefined]]);
    expect(found).toBe(1);
});

it.each(["the fastest lamp", "fastest lamp", "the fastest lamp ever"])(
    "skips %j when a flag from the draft already covers it",
    (words) => {
        expect(merge("It is the fastest lamp ever", [finding(words)], [claim])).toMatchObject({ flags: [claim], found: 0 });
    },
);

it("leaves a banned word to code, but lets a longer AI claim replace it", () => {
    expect(merge("The best lamp", [finding("best")]).shown).toEqual([["best", undefined]]);
    expect(merge("The best lamp", [finding("best lamp")]).shown).toEqual([["best lamp", "ai"]]);
});

it("skips an AI finding that repeats another one, and one whose words have gone", () => {
    expect(merge("A super fast lamp", [finding("super fast"), finding("fast"), finding("slow")]).found).toBe(1);
});

it("replaces old open findings, but remembers kept and fixed ones", () => {
    const old = (words: string): Flag => ({ ...finding(words), id: `a:${words}`, source: "ai" });
    const flags = [old("super"), old("fast"), old("cheap")];
    const next = merge("A super fast lamp", [finding("fast")], flags, ["a:fast"]);
    expect(next.flags.map((flag) => flag.words)).toEqual(["fast", "cheap"]);
    expect(next.found).toBe(0);
});

it("keeps old open findings when asked to", () => {
    const old: Flag = { ...finding("super"), id: "a:super", source: "ai" };
    const story = { parts: [part("A super fast lamp")], draftFlags: [old], keptFlagIds: [] };
    expect(mergeFindings(story, [finding("fast")], "ai", true).flags.map((flag) => flag.words)).toEqual(["super", "fast"]);
});
