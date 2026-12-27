import type { DraftKind } from "./buildPrompt";
import { hasPlaceholder } from "./findPlaceholders";
import type { Part, PartType } from "./parseDraft";

export type Check = {
    rule: string;
    passed: boolean;
    problems: string[];
};

const maxWords: Record<DraftKind, number> = {
    newsroom: 1300,
    story: 1950,
};

const notAllowed: Record<DraftKind, PartType[]> = {
    newsroom: ["caption", "unknown"],
    story: ["dateline", "unknown"],
};

const bannedWords = [
    { word: "empower", pattern: /\bempower\w*/gi },
    { word: "democratize", pattern: /\bdemocrati[sz]\w*/gi },
    { word: "underserved", pattern: /\bunderserved\b/gi },
    { word: "best", pattern: /\bbest\b/gi },
    { word: "click here", pattern: /\bclick here\b/gi },
] as const;

export type BannedWord = (typeof bannedWords)[number]["word"];

export function findBannedWords(text: string): { word: BannedWord; found: string }[] {
    return bannedWords.flatMap(({ word, pattern }) =>
        Array.from(new Set(text.match(pattern)), (found) => ({ word, found })),
    );
}

const partNames: Record<PartType, string> = {
    headline: "headline",
    subhead: "subhead",
    dateline: "dateline",
    section: "section heading",
    bullet: "bullet",
    quote: "quote",
    attribution: "quote attribution",
    caption: "image caption",
    paragraph: "paragraph",
    unknown: "line with an unknown tag",
};

function wordCount(text: string) {
    return text.split(/\s+/).filter(Boolean).length;
}

function sentenceCount(text: string) {
    const plain = text.replace(/\[\[[^\]]*\]\]/g, "something");
    const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
    return Array.from(segmenter.segment(plain)).filter((s) => s.segment.trim()).length;
}

function shorten(text: string) {
    return text.length > 40 ? `"${text.slice(0, 40)}…"` : `"${text}"`;
}

function check(rule: string, problems: string[]): Check {
    return { rule, passed: problems.length === 0, problems };
}

export const bannedWordsRule = "No banned words";
export const paragraphRule = "Paragraphs are 2 or 3 sentences";

export function checkParts(parts: Part[], kind: DraftKind): Check[] {
    const wrongTags = parts.filter((part) => notAllowed[kind].includes(part.type));

    const badParagraphs = parts
        .filter((part) => part.type === "paragraph")
        .filter((part) => {
            const sentences = sentenceCount(part.text);
            return sentences < 2 || sentences > 3;
        });

    const bannedHits = parts.flatMap((part) =>
        Array.from(
            new Set(findBannedWords(part.text).map(({ word }) => word)),
            (word) => `"${word}" in the ${partNames[part.type]}`,
        ),
    );

    const quotesWithoutWho = parts.filter(
        (part, index) => part.type === "quote" && parts[index + 1]?.type !== "attribution",
    );

    const openTitles = parts.filter(
        (part) => (part.type === "headline" || part.type === "subhead") && hasPlaceholder(part.text),
    );

    return [
        check(
            "Only parts allowed for this type",
            wrongTags.map((part) => `A ${partNames[part.type]}: ${shorten(part.text)}`),
        ),
        check(
            paragraphRule,
            badParagraphs.map((part) => `${sentenceCount(part.text)} sentences: ${shorten(part.text)}`),
        ),
        check(bannedWordsRule, bannedHits),
        check("Every quote says who said it", quotesWithoutWho.map((part) => `No attribution after ${shorten(part.text)}`)),
        check(
            "Headline and subhead have no placeholders",
            openTitles.map((part) => `The ${partNames[part.type]}: ${shorten(part.text)}`),
        ),
    ];
}

export function checkDraft(parts: Part[], kind: DraftKind): Check[] {
    const count = (type: PartType) => parts.filter((part) => part.type === type).length;

    const headlines = count("headline");
    const subheads = count("subhead");

    const words = parts.reduce((sum, part) => sum + wordCount(part.text), 0);

    return [
        check("Exactly one headline", headlines === 1 ? [] : [`Found ${headlines}.`]),
        check("Exactly one subhead", subheads === 1 ? [] : [`Found ${subheads}.`]),
        check(`At most ${maxWords[kind]} words`, words <= maxWords[kind] ? [] : [`Found ${words}.`]),
        ...checkParts(parts, kind),
    ];
}
