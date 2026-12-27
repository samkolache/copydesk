import type Anthropic from "@anthropic-ai/sdk";
import { expect, it } from "vitest";
import type { ReviewPart } from "./buildReviewPrompt";
import { checkEdits } from "./checkEdits";

const parts: ReviewPart[] = [
    { id: "headline", type: "headline", text: "Meet Buds" },
    { id: "fit", type: "paragraph", text: "They fit. They stay put." },
];
const call = (input: unknown, name = "suggest_edit") =>
    ({ type: "tool_use", id: "x", name, input }) as Anthropic.ToolUseBlock;
const edit = (partId: string, newText: string) => call({ partId, newText, reason: " Shorter. " });

it("keeps one edit for each part", () => {
    expect(checkEdits([edit("fit", " They fit. "), edit("headline", "Buds"), edit("fit", "Fit.")], parts)).toEqual({
        edits: [
            { partId: "fit", newText: "They fit.", reason: "Shorter." },
            { partId: "headline", newText: "Buds", reason: "Shorter." },
        ],
        skipped: [expect.stringContaining("more than one edit")],
    });
});

it.each([
    ["a part that doesn't exist", edit("missing", "Hi"), "isn’t in your story"],
    ["missing fields", call({ partId: "fit" }), "couldn’t read"],
    ["another tool", call({ partId: "fit", newText: "Hi", reason: "" }, "delete_part"), "couldn’t read"],
    ["no text", edit("fit", "  "), "empty"],
    ["the same text", edit("fit", parts[1].text), "changed nothing"],
    ["text over the limit", edit("headline", "a".repeat(151)), "too long"],
])("skips %s with a message", (_, block, message) => {
    const { edits, skipped } = checkEdits([block], parts);
    expect(edits).toEqual([]);
    expect(skipped).toEqual([expect.stringContaining(message)]);
});

it("allows a long part to stay long", () => {
    const long = [{ ...parts[0], text: "a".repeat(200) }];
    expect(checkEdits([edit("headline", "b".repeat(190))], long).edits).toHaveLength(1);
});

it("keeps an edit that fills in an empty part", () => {
    const empty: ReviewPart[] = [{ id: "added-1", type: "image", text: "" }];
    expect(checkEdits([edit("added-1", "The case.")], empty).edits).toHaveLength(1);
});
