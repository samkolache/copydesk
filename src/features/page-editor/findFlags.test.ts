import { expect, it } from "vitest";
import { findFlags } from "./findFlags";
import type { Flag, StoryPart } from "./placeholderStory";

const part = (text: string): StoryPart => ({ id: "a", kind: "paragraph", name: "Paragraph", text });
const words = (text: string, draftFlags: Flag[] = []) => findFlags([part(text)], draftFlags).map((flag) => flag.words);

it("flags placeholders and banned words, once per wording", () => {
    expect(words("Out [DATE]. The best, best case is out [DATE].")).toEqual(["[DATE]", "best"]);
});

it("doesn't flag a banned word inside a placeholder or a longer flag from the draft", () => {
    const claim: Flag = { id: "claim", partId: "a", type: "legal", words: "best battery", why: "needs proof." };
    expect(words("The best battery [best price]", [claim])).toEqual(["best battery", "[best price]"]);
    expect(words("The best battery and best case", [claim])).toEqual(["best battery", "best"]);
});

it("doesn't match a flag from the draft inside a longer word", () => {
    const claim: Flag = { id: "claim", partId: "a", type: "legal", words: "democratize", why: "needs proof." };
    expect(words("It democratizes music", [claim])).toEqual(["democratizes"]);
});

it("keeps the type a placeholder had in the draft", () => {
    const legal: Flag = { id: "legal", partId: "a", type: "legal", words: "[claim]", why: "needs wording." };
    expect(findFlags([part("Our [claim]")], [legal])).toEqual([legal]);
});
