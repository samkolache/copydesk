import Anthropic from "@anthropic-ai/sdk";
import { buildReviewPrompt, maxReviewLength, readReviewRequest } from "@/lib/draft/buildReviewPrompt";
import { cachedSystem } from "@/lib/draft/cachedSystem";
import { checkReview, reviewSchema } from "@/lib/draft/checkReview";
import { describeError } from "@/lib/draft/describeError";
import { loadReviewInstructions, loadWritingFiles } from "@/lib/draft/loadWritingFiles";
import { logError, logRequest } from "@/lib/draft/logRequest";
import { MAX_TOTAL_BYTES } from "@/lib/draft/contextFiles";
import { readBrief } from "@/lib/draft/readBrief";
import { createRateLimiter, getVisitor, tooManyRequests } from "@/lib/draft/rateLimit";

export const maxDuration = 300;

const client = new Anthropic();
const secondsToWait = createRateLimiter({ limit: 5, windowMs: 60_000 });
const maxBytesPerCharacter = 4;
const maxBriefLength = 50_000;

function problem(error: string, status: number) {
    return Response.json({ error }, { status });
}

function tooLong() {
    return problem("This story is too long for an AI review. Shorten it, then try again.", 413);
}

function briefLength(form: FormData) {
    return [form.get("product"), form.get("detail")].reduce(
        (total, value) => total + (typeof value === "string" ? value.length : 0),
        0,
    );
}

export async function POST(request: Request) {
    const wait = secondsToWait(getVisitor(request.headers));
    if (wait > 0) return tooManyRequests(wait);

    const isCleanup = request.headers.get("content-type")?.startsWith("multipart/form-data") ?? false;
    const route = isCleanup ? "cleanup" : "review";
    const maxBytes = maxReviewLength * maxBytesPerCharacter + (isCleanup ? MAX_TOTAL_BYTES : 0);
    if (Number(request.headers.get("content-length")) > maxBytes) return tooLong();

    const form = isCleanup ? await request.formData().catch(() => new FormData()) : null;
    if (form && briefLength(form) > maxBriefLength) {
        return problem("This brief is too long for an AI review. Shorten it, then try again.", 413);
    }

    const read = form && (await readBrief(form));
    if (read && "problem" in read) return problem(read.problem, 400);

    const body = form ? form.get("story") : await request.text().catch(() => "");
    if (typeof body !== "string") return problem("Couldn't read that request.", 400);
    if (body.length > maxReviewLength) return tooLong();

    const input = readReviewRequest(body);
    if (!input) return problem("Couldn't read that request. Add some text to your story, then try again.", 400);

    const [files, instructions] = await Promise.all([loadWritingFiles(), loadReviewInstructions()]);
    const prompt = buildReviewPrompt(input, files, instructions, read?.brief);

    try {
        const message = await client.messages.create(
            {
                model: "claude-opus-5-5",
                max_tokens: 16000,
                system: cachedSystem(prompt.system),
                messages: prompt.messages,
                output_config: {
                    format: { type: "json_schema", schema: reviewSchema },
                    ...(isCleanup && { effort: "low" as const }),
                },
            },
            { signal: request.signal },
        );

        if (message.stop_reason !== "end_turn") {
            logRequest(route, message);
            return message.stop_reason === "refusal"
                ? problem("The AI declined to review this story. Your text hasn't changed.", 502)
                : problem("The AI review was cut off before the end. Try again.", 502);
        }

        const answer = message.content.findLast((block) => block.type === "text")?.text ?? "";
        const findings = checkReview(answer, input.parts);
        logRequest(route, message, findings ? undefined : "failed");

        if (!findings) return problem("The AI sent back a review we couldn't read. Try again.", 502);
        return Response.json({ findings });
    } catch (error) {
        if (request.signal.aborted) {
            logRequest(route, undefined, "stopped");
            return new Response(null, { status: 499 });
        }
        logRequest(route, undefined, "failed");
        logError(route, error);
        return problem(describeError(error), 502);
    }
}
