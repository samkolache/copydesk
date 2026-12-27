import Anthropic from "@anthropic-ai/sdk"
import { buildPrompt } from "@/lib/draft/buildPrompt";
import { cachedSystem } from "@/lib/draft/cachedSystem";
import { loadWritingFiles } from "@/lib/draft/loadWritingFiles";
import { describeError } from "@/lib/draft/describeError";
import { encodeEvent, type DraftEvent } from "@/lib/draft/draftEvents";
import { logError, logRequest } from "@/lib/draft/logRequest";
import { createRateLimiter, getVisitor, tooManyRequests } from "@/lib/draft/rateLimit";
import { readBrief } from "@/lib/draft/readBrief";

export const maxDuration = 300;

const client = new Anthropic();
const secondsToWait = createRateLimiter({ limit: 5, windowMs: 60_000 });

function badRequest(message: string) {
    return Response.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
    const wait = secondsToWait(getVisitor(request.headers));
    if (wait > 0) return tooManyRequests(wait);

    const form = await request.formData();

    const read = await readBrief(form);
    if ("problem" in read) return badRequest(read.problem);

    const writingFiles = await loadWritingFiles();
    const prompt = buildPrompt(read.brief, writingFiles);

    const force = process.env.NODE_ENV === "production" ? null : form.get("force");
    const headers = { "Content-Type": "application/x-ndjson; charset=utf-8" };

    if (force === "rate_limit") {
        const forced = Anthropic.APIError.generate(429, undefined, "Forced", new Headers());
        return new Response(encodeEvent({ type: "error", message: describeError(forced) }), { headers });
    }

    const draftClient = force === "bad_key" ? new Anthropic({ apiKey: "not-a-real-key" }) : client;

    const stream = draftClient.messages.stream({
        model: "claude-opus-5-5",
        max_tokens: force === "max_tokens" ? 100 : 64000,
        system: cachedSystem(prompt.system),
        messages: prompt.messages,
    }, {
        signal: request.signal,
        ...(force === "timeout" && { timeout: 1, maxRetries: 0 }),
    });

    const encoder = new TextEncoder();
    let finished = false;

    const eventStream = new ReadableStream({
        async start(controller) {
            function send(event: DraftEvent) {
                if (!finished) controller.enqueue(encoder.encode(encodeEvent(event)));
            }

            function end() {
                if (finished) return;
                finished = true;
                controller.close();
            }

            let sent = 0;
            stream.on("text", (text) => {
                send({ type: "text", text });
                sent += text.length;

                if (force === "break" && sent > 300 && !finished) {
                    finished = true;
                    stream.abort();
                    controller.error(new Error("Forced break"));
                }
            });

            try {
                const message = await stream.finalMessage();
                logRequest("draft", message);
                send({ type: "done", stopReason: message.stop_reason });
                end();
            } catch (error) {
                if (finished || request.signal.aborted) {
                    logRequest("draft", stream.currentMessage, "stopped");
                    return;
                }
                logRequest("draft", stream.currentMessage, "failed");
                logError("draft", error);
                send({ type: "error", message: describeError(error) });
                end();
            }
        },
        cancel() {
            finished = true;
            stream.abort();
        },
    });

    return new Response(eventStream, { headers });
}
