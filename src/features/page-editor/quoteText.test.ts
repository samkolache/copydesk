import { expect, it } from "vitest";
import { quoteText } from "./quoteText";

it.each([
    ["We wanted them to last.", "Ana", "“We wanted them to last,” said Ana."],
    ["We wanted them to last", "", "“We wanted them to last”"],
    ["[a quote]", "Ana", "[a quote], said Ana."],
    ["", "Ana", "“…” said Ana."],
    ["", "", ""],
])("joins %j and %j", (words, who, expected) => {
    expect(quoteText(words, who)).toBe(expected);
});
