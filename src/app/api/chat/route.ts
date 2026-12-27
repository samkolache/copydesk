import Anthropic from "@anthropic-ai/sdk";
import { buildChatPrompt, maxChatLength, readChatRequest } from "@/lib/draft/buildChatPrompt";
import { cachedSystem } from "@/lib/draft/cachedSystem";
import { checkEdits, suggestEditTool } from "@/lib/draft/checkEdits";
import { describeError } from "@/lib/draft/describeError";
import { encodeEvent, type ChatEvent } from "@/lib/draft/draftEvents";
import { loadChatInstructions, loadWritingFiles } from "@/lib/draft/loadWritingFiles";
import { logError, logRequest } from "@/lib/draft/logRequest";
import { createRateLimiter, getVisitor, tooManyRequests } from "@/lib/draft/rateLimit";

export const maxDuration = 300;

const client = new Anthropic();
const secondsToWait = createRateLimiter({ limit: 10, windowMs: 60_000 });
const maxBytesPerCharacter = 4;

function tooLong() {
    return Response.json(
        { error: "That’s too much text for the chat. Shorten your question or your story, then try again." },
        { status: 413 },
    );
}

export async function POST(request: Request) {
    const wait = secondsToWait(getVisitor(request.headers));
    if (wait > 0) return tooManyRequests(wait);

    if (Number(request.headers.get("content-length")) > maxChatLength * maxBytesPerCharacter) return tooLong();
    const body = await request.text().catch(() => "");
    if (body.length > maxChatLength) return tooLong();

    const input = readChatRequest(body);
    if (input === "tooLong") return tooLong();
    if (!input) {
        return Response.json({ error: "Couldn’t read that request. Type a question, then try again." }, { status: 400 });
    }

    const [files, instructions] = await Promise.all([loadWritingFiles(), loadChatInstructions()]);
    const prompt = buildChatPrompt(input, files, instructions);

    const stream = client.messages.stream(
        {
            model: "claude-opus-5-5",
            max_tokens: 16000,
            system: cachedSystem(prompt.system),
            tools: [suggestEditTool],
            messages: prompt.messages,
        },
        { signal: request.signal },
    );

    const encoder = new TextEncoder();
    let cancelled = false;

    const eventStream = new ReadableStream({
        async start(controller) {
            function send(event: ChatEvent) {
                if (!cancelled) controller.enqueue(encoder.encode(encodeEvent(event)));
            }

            stream.on("text", (text) => send({ type: "text", text }));

            try {
                const message = await stream.finalMessage();
                logRequest("chat", message);
                const { edits, skipped } =
                    message.stop_reason === "tool_use"
                        ? checkEdits(message.content, input.parts)
                        : { edits: [], skipped: [] };
                send({ type: "done", stopReason: message.stop_reason, edits, skipped });
            } catch (error) {
                if (cancelled || request.signal.aborted) {
                    logRequest("chat", stream.currentMessage, "stopped");
                    return;
                }
                logRequest("chat", stream.currentMessage, "failed");
                logError("chat", error);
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
