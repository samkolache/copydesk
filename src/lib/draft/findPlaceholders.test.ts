import { describe, expect, it } from "vitest";
import { findPlaceholders } from "./findPlaceholders";

describe("findPlaceholders", () => {
    it("finds every placeholder with its label and need, in order", () => {
        const text = "Costs [[CONFIRM: U.S. price]].\n> [[QUOTE NEEDED: why it matters]]\n[[LEGAL: disclaimer]]";
        expect(findPlaceholders(text)).toEqual([
            { label: "CONFIRM", need: "U.S. price" },
            { label: "QUOTE NEEDED", need: "why it matters" },
            { label: "LEGAL", need: "disclaimer" },
        ]);
    });

    it("ignores a placeholder that hasn't finished arriving", () => {
        expect(findPlaceholders("Costs [[CONFIRM: U.S. pri")).toEqual([]);
    });

    it("ignores labels it doesn't know and single brackets", () => {
        expect(findPlaceholders("[[MAYBE: x]] [CONFIRM: y]")).toEqual([]);
    });
});
