import { expect, it } from "vitest";
import type { Finding } from "@/lib/draft/checkReview";
import type { StoryPart } from "./placeholderStory";
import { tidyDraft } from "./tidyDraft";

const part = (text: string, change: Partial<StoryPart> = {}): StoryPart => ({
    id: "a",
    kind: "paragraph",
    name: "Paragraph",
    text,
    suggestion: "finished",
    ...change,
});
const style = (words: string, suggestion?: string): Finding => ({ partId: "a", words, type: "style", why: "is vague.", suggestion });
const brand = (words: string, suggestion?: string): Finding => ({ ...style(words, suggestion), type: "brand" });
const legal = (words: string): Finding => ({ ...style(words, "softer"), type: "legal" });
const text = "The best lamp is super calm. It wakes you in 30 minutes.";

function tidy(source: StoryPart, ...findings: Finding[]) {
    const next = tidyDraft([source], findings, "newsroom");
    return { part: next.parts[0], findings: next.findings };
}

it("fixes several rule breaks in one part, and leaves nothing to report", () => {
    const next = tidy(part(text), style("super calm", "calm"), style("best lamp", "new lamp"));
    expect(next.part.text).toBe("The new lamp is calm. It wakes you in 30 minutes.");
    expect(next.findings).toEqual([]);
});

it("never applies a legal finding", () => {
    const next = tidy(part(text), legal("wakes you in 30 minutes"));
    expect(next.part.text).toBe(text);
    expect(next.findings).toHaveLength(1);
});

it.each([
    ["changes a number", part(text), brand("in 30 minutes", "in 20 minutes")],
    ["uses a banned word", part(text), brand("super calm", "the best")],
    ["doubles an article", part(text), brand("best", "a calmer")],
    ["leaves the wrong article", part("It is a super lamp. It glows."), brand("super", "easy")],
    ["repeats a word", part(text), brand("super calm", "is calm")],
    ["breaks the paragraph rule", part(text), brand("super calm", "calm. It is new. It is quiet")],
    ["has no suggestion", part(text), brand("super calm")],
    ["is for a quote", part(text, { kind: "quote" }), brand("super calm", "calm")],
    ["is for a part the writer accepted", part(text, { suggestion: undefined }), brand("super calm", "calm")],
])("keeps the words and reports the problem without a suggestion when the fix %s", (_, source, finding) => {
    const next = tidy(source, finding);
    expect(next.part).toBe(source);
    expect(next.findings).toEqual([{ ...finding, suggestion: undefined }]);
});

it.each([
    ["style point", style("super calm"), false],
    ["style point with an unsafe fix", style("in 30 minutes", "in 20 minutes"), false],
    ["banned word", style("best"), true],
    ["phrase with a banned word", style("The best lamp", "The best"), true],
    ["hype", brand("super calm"), true],
    ["claim", legal("super calm"), true],
])("decides whether to report a %s with no safe fix", (_, finding, isShown) => {
    const next = tidy(part(text), finding);
    expect(next.part.text).toBe(text);
    expect(next.findings.map(({ words }) => words)).toEqual(isShown ? [finding.words] : []);
});

it("fixes a heading and keeps the part's name in step", () => {
    const source = part("It glows. It dims.", { kind: "section", heading: "The best mornings", name: "The best mornings" });
    expect(tidy(source, style("best", "calmest")).part).toMatchObject({ heading: "The calmest mornings", name: "The calmest mornings" });
});

it("keeps a claim to confirm when a fix changes words inside it", () => {
    const next = tidy(part(text), legal("The best lamp"), style("best", "new"));
    expect(next.part.text).toContain("The new lamp");
    expect(next.findings).toMatchObject([{ words: "The new lamp", type: "legal", suggestion: undefined }]);
});

it("skips a fix that would make a claim impossible to find", () => {
    const next = tidy(part(text), legal("lamp is super"), brand("super calm", "calm"));
    expect(next.part.text).toBe(text);
    expect(next.findings.map(({ words }) => words)).toEqual(["lamp is super", "super calm"]);
});
