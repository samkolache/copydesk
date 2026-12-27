import Anthropic from "@anthropic-ai/sdk";
import { buildPartPrompt, readPartRequest } from "@/lib/draft/buildPartPrompt";
import { cachedSystem } from "@/lib/draft/cachedSystem";
import { describeError } from "@/lib/draft/describeError";
import { encodeEvent, type DraftEvent } from "@/lib/draft/draftEvents";
import { loadPartInstructions, loadWritingFiles } from "@/lib/draft/loadWritingFiles";
import { logError, logRequest } from "@/lib/draft/logRequest";
import { createRateLimiter, getVisitor, tooManyRequests } from "@/lib/draft/rateLimit";

export const maxDuration = 300;

const client = new Anthropic();
const secondsToWait = createRateLimiter({ limit: 10, windowMs: 60_000 });

export async function POST(request: Request) {
    const wait = secondsToWait(getVisitor(request.headers));
    if (wait > 0) return tooManyRequests(wait);

    const input = readPartRequest(await request.json().catch(() => null));
    if (!input) {
        return Response.json({ error: "Couldn't read that request. Pick a part with some text, then try again." }, { status: 400 });
    }

    const [files, instructions] = await Promise.all([loadWritingFiles(), loadPartInstructions()]);
    const prompt = buildPartPrompt(input, files, instructions);

    const stream = client.messages.stream(
        {
            model: "claude-opus-5-5",
            max_tokens: 16000,
            system: cachedSystem(prompt.system),
            messages: prompt.messages,
        },
        { signal: request.signal },
    );

    const encoder = new TextEncoder();
    let cancelled = false;

    const eventStream = new ReadableStream({
        async start(controller) {
            function send(event: DraftEvent) {
                if (!cancelled) controller.enqueue(encoder.encode(encodeEvent(event)));
            }

            stream.on("text", (text) => send({ type: "text", text }));

            try {
                const message = await stream.finalMessage();
                logRequest("rewrite", message);
                send({ type: "done", stopReason: message.stop_reason });
            } catch (error) {
                if (cancelled || request.signal.aborted) {
                    logRequest("rewrite", stream.currentMessage, "stopped");
                    return;
                }
                logRequest("rewrite", stream.currentMessage, "failed");
                logError("rewrite", error);
                send({ type: "error", message: describeError(error) });
            }
            if (!cancelled) controller.close();
        },
        cancel() {
            cancelled = true;
            stream.abort();
        },
    });

    return new Response(eventStream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });
}
