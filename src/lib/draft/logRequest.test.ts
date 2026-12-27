import { afterEach, describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { logError, logRequest } from "./logRequest";

const message = {
    content: [{ type: "text", text: "SECRET COPY" }],
    stop_reason: "end_turn",
    usage: {
        input_tokens: 40,
        output_tokens: 900,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 4500,
    },
} as Anthropic.Message;

afterEach(() => vi.restoreAllMocks());

describe("logRequest", () => {
    it("logs tokens, cache numbers and the stop reason, but not the text", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        logRequest("draft", message);
        expect(log).toHaveBeenCalledWith("AI request", {
            route: "draft",
            stopReason: "end_turn",
            inputTokens: 40,
            outputTokens: 900,
            cacheWriteTokens: 0,
            cacheReadTokens: 4500,
        });
        expect(JSON.stringify(log.mock.calls)).not.toContain("SECRET COPY");
    });

    it("still logs when the request ended before any message arrived", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        logRequest("rewrite", undefined, "stopped");
        expect(log.mock.calls[0][1]).toMatchObject({ route: "rewrite", stopReason: "stopped", inputTokens: null });
    });
});

describe("logError", () => {
    it("logs what kind of error it was, but not its message", () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        logError("draft", Anthropic.APIError.generate(400, undefined, "SECRET COPY", new Headers()));
        logError("draft", new Error("SECRET COPY"));
        expect(log.mock.calls[0][1]).toMatchObject({ name: "BadRequestError", status: 400 });
        expect(log.mock.calls[1][1]).toEqual({ route: "draft", name: "Error" });
        expect(JSON.stringify(log.mock.calls)).not.toContain("SECRET COPY");
    });
});
