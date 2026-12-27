import { describe, expect, it } from "vitest";
import type { ReviewPart } from "./buildReviewPrompt";
import { checkReview } from "./checkReview";

const parts: ReviewPart[] = [
    { id: "a", type: "opening", dateline: "AUSTIN", text: "Aura is the fastest lamp ever, for [PRICE]." },
    { id: "q", type: "quote", text: "It changed my life", attribution: "Ana" },
];
const finding = { partId: "a", words: "the fastest lamp ever", type: "legal", why: "may need proof.", suggestion: "a fast lamp" };
const check = (...findings: unknown[]) => checkReview(JSON.stringify({ findings }), parts);

describe("checkReview", () => {
    it("keeps a good finding, and finds words in any field", () => {
        const inDateline = { ...finding, words: "AUSTIN", suggestion: null };
        expect(check(finding, inDateline)).toEqual([finding, { ...inDateline, suggestion: undefined }]);
    });

    it("accepts an empty list", () => {
        expect(check()).toEqual([]);
    });

    it.each([
        ["words that aren't on the page", { words: "the slowest lamp" }],
        ["words from another part", { words: "changed my life" }],
        ["words that only match inside a longer word", { words: "fast" }],
        ["a part that doesn't exist", { partId: "z" }],
        ["a placeholder, which code already flags", { words: "[PRICE]" }],
        ["empty words", { words: " " }],
        ["an empty reason", { why: " " }],
    ])("drops only the finding with %s", (_, change) => {
        expect(check({ ...finding, ...change }, finding)).toEqual([finding]);
    });

    it.each([
        ["blank", { suggestion: " " }],
        ["a repeat of the problem", { suggestion: "maybe the fastest lamp ever" }],
        ["a banned word", { suggestion: "the best lamp" }],
        ["new words for a quote", { partId: "q", words: "changed my life" }],
    ])("keeps the finding but drops a suggestion that is %s", (_, change) => {
        expect(check({ ...finding, ...change })).toMatchObject([{ why: finding.why, suggestion: undefined }]);
    });

    it.each([
        ["cut-off JSON", '{"findings":[{"partId":"a"'],
        ["an empty answer", ""],
        ["no list", '{"findings":null}'],
        ["an unknown type", JSON.stringify({ findings: [finding, { ...finding, type: "spelling" }] })],
        ["a missing field", JSON.stringify({ findings: [{ ...finding, why: undefined }] })],
    ])("rejects the whole answer for %s", (_, answer) => {
        expect(checkReview(answer, parts)).toBeNull();
    });
});
