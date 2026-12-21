import { describe, expect, it } from "vitest";
import { checkDraft, type Check } from "./checkDraft";
import { parseDraft } from "./parseDraft";

const good = [
    "# Northfold Lens helps you see more",
    ">> New smart glasses that capture what you see.",
    "@ AUSTIN, TEXAS",
    "Northfold today introduced Lens. It costs [[CONFIRM: U.S. price]].",
    "> [[QUOTE NEEDED: why it matters]]",
    "-- [[CONFIRM: executive name and title]]",
].join("\n");

function failed(checks: Check[]) {
    return checks.filter((check) => !check.passed).map((check) => check.rule);
}

describe("checkDraft", () => {
    it("passes a draft that follows every rule", () => {
        expect(failed(checkDraft(parseDraft(good), "newsroom"))).toEqual([]);
    });

    it("needs exactly one headline and one subhead", () => {
        const checks = checkDraft(parseDraft("# One\n# Two\nA. B."), "newsroom");
        expect(failed(checks)).toEqual(["Exactly one headline", "Exactly one subhead"]);
        expect(checks[0].problems).toEqual(["Found 2."]);
    });

    it("flags a draft over the word limit", () => {
        const long = `${good}\n${"Word. ".repeat(1300)}`;
        expect(failed(checkDraft(parseDraft(long), "newsroom"))).toContain("At most 1300 words");
    });

    it("allows a dateline only in a Newsroom post", () => {
        expect(failed(checkDraft(parseDraft(good), "story"))).toContain("Only parts allowed for this type");
    });

    it("allows a caption only in a Story", () => {
        const withCaption = `${good}\n! Two people at a desk.`;
        const checks = checkDraft(parseDraft(withCaption), "newsroom");
        expect(checks.find((check) => check.rule === "Only parts allowed for this type")?.problems).toEqual([
            'A image caption: "Two people at a desk."',
        ]);
    });

    it("fails a line with an unknown tag", () => {
        expect(failed(checkDraft(parseDraft(`${good}\n### Specs`), "newsroom"))).toContain(
            "Only parts allowed for this type",
        );
    });

    it("needs paragraphs of 2 or 3 sentences", () => {
        const draft = `${good}\nOnly one sentence.\nOne. Two. Three. Four.`;
        const check = checkDraft(parseDraft(draft), "newsroom").find((c) => c.rule.startsWith("Paragraphs"));
        expect(check?.problems).toHaveLength(2);
    });

    it("doesn't count periods inside placeholders as sentences", () => {
        const draft = `${good}\nIt ships [[CONFIRM: U.S. date. Then more.]]. It works with phones.`;
        expect(failed(checkDraft(parseDraft(draft), "newsroom"))).toEqual([]);
    });

    it("flags banned words", () => {
        const draft = `${good}\nIt helps empower people. It is the best lamp.`;
        const check = checkDraft(parseDraft(draft), "newsroom").find((c) => c.rule === "No banned words");
        expect(check?.problems).toEqual(['"empower" in the paragraph', '"best" in the paragraph']);
    });

    it("needs a who after every quote", () => {
        const draft = good.replace("-- [[CONFIRM: executive name and title]]", "Then a paragraph. Then another.");
        expect(failed(checkDraft(parseDraft(draft), "newsroom"))).toEqual(["Every quote says who said it"]);
    });

    it("flags a placeholder in the headline", () => {
        const draft = good.replace("# Northfold Lens helps you see more", "# [[CONFIRM: product name]] is here");
        expect(failed(checkDraft(parseDraft(draft), "newsroom"))).toEqual([
            "Headline and subhead have no placeholders",
        ]);
    });
});
