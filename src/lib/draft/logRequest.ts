import Anthropic from "@anthropic-ai/sdk";

type RouteName = "draft" | "rewrite" | "review" | "cleanup" | "chat";

export function logRequest(route: RouteName, message: Anthropic.Message | undefined, outcome?: "stopped" | "failed") {
    console.log("AI request", {
        route,
        stopReason: outcome ?? message?.stop_reason ?? null,
        inputTokens: message?.usage.input_tokens ?? null,
        outputTokens: message?.usage.output_tokens ?? null,
        cacheWriteTokens: message?.usage.cache_creation_input_tokens ?? null,
        cacheReadTokens: message?.usage.cache_read_input_tokens ?? null,
    });
}

export function logError(route: RouteName, error: unknown) {
    if (error instanceof Anthropic.APIError) {
        console.error("AI request failed", {
            route,
            name: error.constructor.name,
            status: error.status ?? null,
            type: error.type,
            requestId: error.requestID ?? null,
        });
        return;
    }
    console.error("AI request failed", { route, name: error instanceof Error ? error.name : "Unknown" });
}
