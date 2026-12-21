import Anthropic from "@anthropic-ai/sdk";

export function describeError(error: unknown) {
    if (error instanceof Anthropic.AuthenticationError) {
        return "The AI service didn't accept the API key. Check ANTHROPIC_API_KEY in .env.local, then restart the dev server.";
    }
    if (error instanceof Anthropic.RateLimitError) {
        return "Too many requests right now. Wait a minute, then try again.";
    }
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
        return "The AI service took too long to answer. Try again.";
    }
    if (error instanceof Anthropic.APIConnectionError) {
        return "Couldn't reach the AI service. Check your connection, then try again.";
    }
    if (error instanceof Anthropic.APIError) {
        return `The AI service had a problem (error ${error.status}). Try again in a moment.`;
    }
    return "Something went wrong while writing. Try again.";
}
