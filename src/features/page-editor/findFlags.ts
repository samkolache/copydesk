import { findBannedWords, type BannedWord } from "@/lib/draft/checkDraft";
import type { Flag, FlagType, StoryPart } from "./placeholderStory";
import { wholeWords } from "@/lib/draft/wholeWords";

export const partFields = ["dateline", "heading", "text", "attribution"] as const;

const placeholderPattern = /\[[^[\]]+\]/g;

export function isBlank({ words }: Flag) {
    return words.startsWith("[");
}

const bannedFlag: Record<BannedWord, { type: FlagType; why: string }> = {
    empower: { type: "style", why: "is vague. Say what people can do now." },
    democratize: { type: "style", why: "is vague. Say who can use it now, and how." },
    underserved: { type: "style", why: "is vague. Name the people you mean." },
    best: { type: "legal", why: "is a claim Legal will ask you to prove." },
    "click here": { type: "style", why: "doesn’t say where the link goes. Name the page instead." },
};

const replacements: Record<string, string | undefined> = {
    empower: "help",
    empowers: "helps",
    democratize: "open up",
    democratizes: "opens up",
};

function flagsInPart(part: StoryPart, draftFlags: Flag[]): Flag[] {
    const text = partFields.map((field) => part[field] ?? "").join("\n");

    const fromDraft = draftFlags.filter(
        (flag, index) =>
            flag.partId === part.id &&
            wholeWords(flag.words).test(text) &&
            draftFlags.findIndex((other) => other.partId === part.id && other.words === flag.words) === index,
    );
    const unflagged = fromDraft.reduce((rest, flag) => rest.replace(wholeWords(flag.words), "\n"), text);

    const placeholders = new Set(unflagged.match(placeholderPattern));
    const banned = findBannedWords(unflagged.replace(placeholderPattern, "\n"));

    return [
        ...fromDraft,
        ...Array.from(placeholders, (words): Flag => ({
            id: `${part.id}:${words}`,
            partId: part.id,
            type: "toFill",
            words,
            why: "still needs to be filled in before review.",
        })),
        ...banned.map(({ word, found }): Flag => ({
            id: `${part.id}:${found}`,
            partId: part.id,
            words: found,
            suggestion: replacements[found],
            ...bannedFlag[word],
        })),
    ];
}

export function findFlags(parts: StoryPart[], draftFlags: Flag[]): Flag[] {
    return parts.flatMap((part) => flagsInPart(part, draftFlags));
}
