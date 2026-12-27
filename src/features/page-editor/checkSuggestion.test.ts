import { expect, it } from "vitest";
import { checkSuggestion } from "./checkSuggestion";
import type { StoryPart } from "./placeholderStory";

const paragraph: StoryPart = { id: "p", kind: "paragraph", name: "Paragraph", text: "One thing. Two things." };
const quote: StoryPart = { id: "q", kind: "quote", name: "Quote", text: "We love them", attribution: "" };
const subhead: StoryPart = { id: "s", kind: "subhead", name: "Subhead", text: "All-day sound" };
const check = (part: StoryPart, text: string) => checkSuggestion(part, text, "newsroom");

it("passes good text for a paragraph, a quote and a subhead", () => {
    expect(check(paragraph, "It costs [PRICE]. It ships [DATE].")).toEqual([]);
    expect(check(quote, "They feel like nothing")).toEqual([]);
    expect(check(subhead, "Sound that lasts")).toEqual([]);
});

it("runs the draft checks", () => {
    expect(check(paragraph, "The best buds. They pair fast.")[0]).toContain('"best" in the paragraph');
    expect(check(paragraph, "Only one.")[0]).toContain("Paragraphs are 2 or 3 sentences");
    expect(check(subhead, "Sound from [PRICE]")[0]).toContain("no placeholders");
});

it("doesn't ask for a longer paragraph than the writer had", () => {
    expect(check({ ...paragraph, text: "One long thing." }, "One thing.")).toEqual([]);
});

it("keeps bullet lists, but blocks empty, extra or tagged text", () => {
    expect(check({ ...paragraph, text: "• One\n• Two" }, "• 1\n• 2")).toEqual([]);
    expect(check(paragraph, " ")).toEqual(["The AI sent back no text."]);
    expect(check(paragraph, "One. Two.\n\nThree. Four.")).toEqual(["The AI wrote more than one part."]);
    expect(check(paragraph, "# Headline")).toHaveLength(1);
});

it("allows a short caption for an image the writer added, and still checks its words", () => {
    const image: StoryPart = { id: "i", kind: "image", name: "Image", text: "" };
    expect(check(image, "The case next to a phone.")).toEqual([]);
    expect(check(image, "The best case.")[0]).toContain('"best" in the image caption');
});

it("checks text for an empty paragraph like any other paragraph", () => {
    expect(check({ ...paragraph, text: "" }, "One thing. Two things.")).toEqual([]);
    expect(check({ ...paragraph, text: "" }, "One thing.")).toHaveLength(1);
});
