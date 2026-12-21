import { describe, expect, it } from "vitest";
import { parseDraft } from "./parseDraft";

describe("parseDraft", () => {
    it("reads every tag", () => {
        const text = [
            "# Headline",
            ">> Subhead",
            "@ AUSTIN, TEXAS",
            "## Pricing and Availability",
            "- A bullet",
            "> A quote",
            "-- Someone, CEO",
            "! A caption",
            "A paragraph.",
        ].join("\n");

        expect(parseDraft(text)).toEqual([
            { type: "headline", text: "Headline" },
            { type: "subhead", text: "Subhead" },
            { type: "dateline", text: "AUSTIN, TEXAS" },
            { type: "section", text: "Pricing and Availability" },
            { type: "bullet", text: "A bullet" },
            { type: "quote", text: "A quote" },
            { type: "attribution", text: "Someone, CEO" },
            { type: "caption", text: "A caption" },
            { type: "paragraph", text: "A paragraph." },
        ]);
    });

    it("skips blank lines", () => {
        expect(parseDraft("# One\n\n\n>> Two\n")).toEqual([
            { type: "headline", text: "One" },
            { type: "subhead", text: "Two" },
        ]);
    });

    it("shows a half-finished last line", () => {
        expect(parseDraft("# Northfold Le")).toEqual([{ type: "headline", text: "Northfold Le" }]);
    });

    it("waits when the last line is only part of a tag", () => {
        expect(parseDraft("# Headline\n>")).toEqual([{ type: "headline", text: "Headline" }]);
        expect(parseDraft("# Headline\n--")).toEqual([{ type: "headline", text: "Headline" }]);
    });

    it("keeps a lone tag character that is not the last line", () => {
        expect(parseDraft(">\n# Headline")).toEqual([
            { type: "unknown", text: ">" },
            { type: "headline", text: "Headline" },
        ]);
    });

    it("marks a tag it doesn't know as unknown", () => {
        expect(parseDraft("### Specs\n* A markdown bullet")).toEqual([
            { type: "unknown", text: "### Specs" },
            { type: "unknown", text: "* A markdown bullet" },
        ]);
    });

    it("returns nothing for empty text", () => {
        expect(parseDraft("")).toEqual([]);
    });
});
