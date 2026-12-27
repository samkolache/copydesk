import { expect, it } from "vitest";
import { keyboardHeight } from "./keyboardHeight";

it("is the space the keyboard covers at the bottom of the window", () => {
    expect(keyboardHeight(844, { height: 508, offsetTop: 0, scale: 1 })).toBe(336);
});

it("leaves out what the browser has already scrolled past", () => {
    expect(keyboardHeight(844, { height: 508, offsetTop: 100, scale: 1 })).toBe(236);
});

it("is never negative", () => {
    expect(keyboardHeight(800, { height: 844, offsetTop: 0, scale: 1 })).toBe(0);
});

it("ignores pinch zoom, which also shrinks the visible area", () => {
    expect(keyboardHeight(844, { height: 422, offsetTop: 0, scale: 2 })).toBe(0);
});
