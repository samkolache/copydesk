import { expect, it } from "vitest";
import type { StoryPart } from "./placeholderStory";
import { toPartRequest } from "./toPartRequest";

const parts: StoryPart[] = [
    { id: "headline", kind: "headline", name: "Headline", text: "Meet Buds" },
    { id: "quote", kind: "quote", name: "Quote", text: "We love them", attribution: "Ana" },
    { id: "price", kind: "section", name: "Price", heading: "Price", text: "It costs [PRICE]." },
];

it("sends one part's text and puts everything else in the context", () => {
    expect(toPartRequest(parts, "quote", "rewrite", "story")).toEqual({
        kind: "story",
        task: "rewrite",
        part: { type: "quote", text: "We love them" },
        before: "Meet Buds",
        after: "Said by: Ana\n\nPrice\n\nIt costs [PRICE].",
    });
    expect(toPartRequest(parts, "price", "shorten", "story")?.before).toBe("Meet Buds\n\nWe love them\n\nSaid by: Ana\n\nPrice");
});

it("sends nothing for an empty or missing part", () => {
    expect(toPartRequest([{ ...parts[0], text: " " }], "headline", "rewrite", "story")).toBeNull();
    expect(toPartRequest(parts, "missing", "rewrite", "story")).toBeNull();
});

it("labels an image caption in the context and leaves empty parts out", () => {
    const image: StoryPart = { id: "added-1", kind: "image", name: "Image", text: "The case." };
    const empty: StoryPart = { id: "added-2", kind: "image", name: "Image", text: "" };
    expect(toPartRequest([image, empty, parts[0]], "headline", "rewrite", "story")?.before).toBe("Image caption: The case.");
});
