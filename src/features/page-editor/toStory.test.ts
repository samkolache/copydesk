import { describe, expect, it } from "vitest";
import { parseDraft } from "@/lib/draft/parseDraft";
import { forDisplay, toFlags, toStoryParts } from "./toStory";

const draft = [
    "# Northfold introduces Northfold Buds",
    ">> Sound that lasts all day",
    "@ AUSTIN, TEXAS",
    "Northfold today introduced Northfold Buds. They last all day.",
    "> We wanted them to last",
    "-- [[CONFIRM: executive name and title]]",
    "## Pricing and Availability",
    "- They cost [[CONFIRM: U.S. starting price]].",
    "- They come in [[CONFIRM: finishes]].",
    "## About Northfold",
    "Northfold makes everyday products.",
].join("\n");

describe("toStoryParts", () => {
    const parts = toStoryParts(parseDraft(draft));

    it("joins the dateline onto the first paragraph", () => {
        expect(parts[2]).toMatchObject({ kind: "opening", dateline: "AUSTIN, TEXAS" });
    });

    it("keeps a quote and who said it as two fields of one part", () => {
        expect(parts[3]).toMatchObject({
            kind: "quote",
            text: "We wanted them to last",
            attribution: "[[CONFIRM: executive name and title]]",
        });
    });

    it("puts a section's bullets in one part under its heading", () => {
        expect(parts[4]).toMatchObject({ kind: "section", heading: "Pricing and Availability" });
        expect(parts[4].text.split("\n")).toHaveLength(2);
    });

    it("turns an About section into an about part", () => {
        expect(parts[5]).toMatchObject({ kind: "about", heading: "About Northfold" });
    });

    it("makes one flag per placeholder, worded as it is shown", () => {
        const flags = toFlags(parts);
        expect(flags.map((flag) => flag.words)).toEqual([
            "[executive name and title]",
            "[U.S. starting price]",
            "[finishes]",
        ]);
        expect(forDisplay(parts)[4].text).toContain("[U.S. starting price]");
    });

    it("hides a placeholder that is still streaming in", () => {
        const [part] = forDisplay(toStoryParts(parseDraft("They cost [[CONFIRM: U.S. sta")));
        expect(part.text).toBe("They cost");
    });
});
