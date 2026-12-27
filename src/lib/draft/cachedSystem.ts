import type Anthropic from "@anthropic-ai/sdk";

export function cachedSystem(text: string): Anthropic.TextBlockParam[] {
    return [{ type: "text", text, cache_control: { type: "ephemeral" } }];
}
