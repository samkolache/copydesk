import type { DraftKind } from "@/lib/draft/buildPrompt";
import type { ReviewRequest } from "@/lib/draft/buildReviewPrompt";
import type { Finding } from "@/lib/draft/checkReview";
import type { StoryPart } from "./placeholderStory";
import { hasWords } from "./storyReducer";

export type ReviewBrief = { product: string; detail: string; files: File[] };

type ReviewResult = { findings: Finding[] } | { problem: string };

export async function requestReview(
    parts: StoryPart[],
    kind: DraftKind,
    signal: AbortSignal,
    brief?: ReviewBrief,
): Promise<ReviewResult> {
    const request: ReviewRequest = {
        kind,
        parts: parts.filter(hasWords).map(({ id, kind: type, text, heading, dateline, attribution }) => ({
            id,
            type,
            text,
            heading,
            dateline,
            attribution,
        })),
    };
    const story = JSON.stringify(request);
    let form: FormData | null = null;

    if (brief) {
        form = new FormData();
        form.append("kind", kind);
        form.append("product", brief.product);
        form.append("detail", brief.detail);
        form.append("story", story);
        for (const file of brief.files) form.append("files", file);
    }

    const response = await fetch("/api/review", {
        method: "POST",
        headers: form ? undefined : { "Content-Type": "application/json" },
        body: form ?? story,
        signal,
    });
    const data = await response.json().catch(() => null);

    if (response.ok && Array.isArray(data?.findings)) return { findings: data.findings };
    return { problem: data?.error ?? `Server said ${response.status}` };
}
