import { findPlaceholders, type PlaceholderLabel } from "@/lib/draft/findPlaceholders";
import type { Part } from "@/lib/draft/parseDraft";
import type { Flag, FlagType, StoryPart } from "./placeholderStory";

const placeholderPattern = /\[\[[^:\]]+:\s*([^\]]+?)\s*\]\]/g;
const unfinishedPlaceholder = /\[\[[^\]]*\]?$/;

function show(text: string) {
    return text.replace(placeholderPattern, "[$1]").replace(unfinishedPlaceholder, "").trimEnd();
}

function sectionKind(heading: string): StoryPart["kind"] {
    if (/^about\b/i.test(heading)) return "about";
    if (/contact/i.test(heading)) return "contact";
    return "section";
}

export function toStoryParts(parts: Part[]): StoryPart[] {
    const story: StoryPart[] = [];
    let dateline: string | null = null;
    let heading: string | null = null;

    for (let index = 0; index < parts.length; index++) {
        const part = parts[index];
        const id = `part-${index}`;

        if (part.type === "headline") {
            story.push({ id, kind: "headline", name: "Headline", text: part.text });
        } else if (part.type === "subhead") {
            story.push({ id, kind: "subhead", name: "Subhead", text: part.text });
        } else if (part.type === "dateline") {
            dateline = part.text;
        } else if (part.type === "section") {
            if (heading !== null) {
                story.push({ id: `${id}-heading`, kind: sectionKind(heading), name: heading, heading, text: "" });
            }
            heading = part.text;
        } else if (part.type === "quote") {
            const next = parts[index + 1];
            const hasAttribution = next?.type === "attribution";
            if (hasAttribution) index++;
            story.push({
                id,
                kind: "quote",
                name: "Quote",
                text: part.text,
                attribution: hasAttribution ? next.text : "",
            });
        } else if (part.type === "bullet" && parts[index - 1]?.type === "bullet" && story.length > 0) {
            const last = story[story.length - 1];
            story[story.length - 1] = { ...last, text: `${last.text}\n• ${part.text}` };
        } else {
            const text = part.type === "bullet" ? `• ${part.text}` : part.text;

            if (dateline !== null) {
                story.push({ id, kind: "opening", name: "Opening paragraph", dateline, text });
                dateline = null;
            } else if (heading !== null) {
                story.push({ id, kind: sectionKind(heading), name: heading, heading, text });
                heading = null;
            } else {
                story.push({ id, kind: "paragraph", name: "Paragraph", text });
            }
        }
    }

    if (heading !== null) {
        story.push({ id: "part-last-heading", kind: sectionKind(heading), name: heading, heading, text: "" });
    }

    return story;
}

const placeholderFlag: Record<PlaceholderLabel, { type: FlagType; why: string }> = {
    CONFIRM: { type: "toFill", why: "is a fact the AI didn't have. Fill it in before review." },
    "QUOTE NEEDED": { type: "toFill", why: "needs a real quote from a real person." },
    "NEEDS SUBSTANTIATION": { type: "legal", why: "is a claim Legal will ask you to prove." },
    LEGAL: { type: "legal", why: "needs wording from Legal." },
};

export function toFlags(parts: StoryPart[]): Flag[] {
    return parts.flatMap((part) =>
        [part.heading, part.dateline, part.text, part.attribution].flatMap((text, field) =>
            findPlaceholders(text ?? "").map((placeholder, index) => ({
                id: `${part.id}-${field}-${index}`,
                partId: part.id,
                type: placeholderFlag[placeholder.label].type,
                words: `[${placeholder.need}]`,
                why: placeholderFlag[placeholder.label].why,
            })),
        ),
    );
}

export function forDisplay(parts: StoryPart[]): StoryPart[] {
    return parts.map((part) => ({
        ...part,
        text: show(part.text),
        heading: part.heading === undefined ? undefined : show(part.heading),
        dateline: part.dateline === undefined ? undefined : show(part.dateline),
        attribution: part.attribution === undefined ? undefined : show(part.attribution),
    }));
}
