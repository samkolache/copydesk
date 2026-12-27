import type { DraftKind } from "@/lib/draft/buildPrompt";
import { checkParts, paragraphRule } from "@/lib/draft/checkDraft";
import { parseDraft, type Part } from "@/lib/draft/parseDraft";
import type { StoryPart } from "./placeholderStory";

const bullet = "• ";
const placeholders = /\[[^[\]]+\]/g;

function toLines(text: string): Part[] {
    return parseDraft(text).map((line) =>
        line.text.startsWith(bullet) ? { type: "bullet", text: line.text.slice(bullet.length) } : line,
    );
}

function toCheckedParts(lines: Part[], part: StoryPart): Part[] {
    const checked = lines.map((line): Part => {
        const text = line.text.replace(placeholders, "[$&]");
        if (part.kind === "headline" || part.kind === "subhead" || part.kind === "quote") {
            return { type: part.kind, text };
        }
        if (part.kind === "image") return { type: "caption", text };
        return { ...line, text };
    });
    return part.kind === "quote" ? [...checked, { type: "attribution", text: "" }] : checked;
}

export function checkSuggestion(source: StoryPart, text: string, kind: DraftKind): string[] {
    const allowedIn = source.kind === "image" ? "story" : kind;
    const before = toLines(source.text);
    const after = toLines(text);

    if (after.length === 0) return ["The AI sent back no text."];
    if (after.length > 1 && before.length <= 1) return ["The AI wrote more than one part."];
    if (after.some((line) => line.type !== "paragraph" && line.type !== "bullet")) {
        return ["The AI added formatting that doesn’t belong here."];
    }

    const lengthAlreadyOff = checkParts(toCheckedParts(before, source), allowedIn).some(
        (check) => check.rule === paragraphRule && !check.passed,
    );

    return checkParts(toCheckedParts(after, source), allowedIn)
        .filter((check) => !check.passed && !(check.rule === paragraphRule && lengthAlreadyOff))
        .map((check) => `${check.rule}: ${check.problems.join(", ")}`);
}
