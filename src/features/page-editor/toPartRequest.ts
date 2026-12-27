import type { PartRequest, RewriteTask } from "@/lib/draft/buildPartPrompt";
import type { DraftKind } from "@/lib/draft/buildPrompt";
import type { StoryPart } from "./placeholderStory";

function join(texts: (string | undefined)[]) {
    return texts.filter((text) => text?.trim()).join("\n\n");
}

function wholePart(part: StoryPart) {
    if (part.kind === "image") return part.text.trim() && `Image caption: ${part.text}`;
    return join([part.heading, part.dateline, part.text, part.attribution && `Said by: ${part.attribution}`]);
}

export function toPartRequest(
    parts: StoryPart[],
    partId: string,
    task: RewriteTask,
    kind: DraftKind,
): PartRequest | null {
    const index = parts.findIndex((part) => part.id === partId);
    const part = parts[index];
    if (!part?.text.trim()) return null;

    return {
        kind,
        task,
        part: { type: part.kind, text: part.text },
        before: join([...parts.slice(0, index).map(wholePart), part.heading, part.dateline]),
        after: join([part.attribution && `Said by: ${part.attribution}`, ...parts.slice(index + 1).map(wholePart)]),
    };
}
