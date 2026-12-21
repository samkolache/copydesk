import { describe, expect, it } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { describeError } from "./describeError";

function apiError(status: number) {
    return Anthropic.APIError.generate(status, undefined, "Test", new Headers());
}

describe("describeError", () => {
    it("explains a bad API key", () => {
        expect(describeError(apiError(401))).toContain("didn't accept the API key");
    });

    it("explains too many requests", () => {
        expect(describeError(apiError(429))).toBe("Too many requests right now. Wait a minute, then try again.");
    });

    it("explains a timeout", () => {
        expect(describeError(new Anthropic.APIConnectionTimeoutError())).toBe(
            "The AI service took too long to answer. Try again.",
        );
    });

    it("explains a connection problem", () => {
        expect(describeError(new Anthropic.APIConnectionError({ message: "down" }))).toContain("Couldn't reach");
    });

    it("includes the status for other API errors", () => {
        expect(describeError(apiError(529))).toContain("error 529");
    });

    it("falls back for anything else", () => {
        expect(describeError(new Error("odd"))).toBe("Something went wrong while writing. Try again.");
    });
});
