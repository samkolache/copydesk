import { expect, it } from "vitest";
import { wholeWords } from "./wholeWords";

it.each([
    ["best", "The best bestseller, best.", "The X bestseller, X."],
    ["best", "best2 2best ébest besté", "best2 2best ébest besté"],
    ["[NAME]", "[NAME], and [NAME]", "X, and X"],
    ["[NAME]", "All [NAME]s", "All Xs"],
    ["100%", "100% or 2100%", "X or 2100%"],
    ["$5.00 (each)", "Now $5.00 (each)", "Now X"],
])("matches %s only as whole words", (words, text, expected) => {
    expect(text.replace(wholeWords(words), "X")).toBe(expected);
});
