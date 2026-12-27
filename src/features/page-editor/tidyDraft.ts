import type { DraftKind } from "@/lib/draft/buildPrompt";
import { bannedWordsRule, findBannedWords } from "@/lib/draft/checkDraft";
import { partLimits } from "@/lib/draft/checkEdits";
import type { Finding } from "@/lib/draft/checkReview";
import { everydayWords, keepsFacts } from "@/lib/draft/keepsFacts";
import { wholeWords } from "@/lib/draft/wholeWords";
import { checkSuggestion } from "./checkSuggestion";
import { partFields } from "./findFlags";
import type { StoryPart } from "./placeholderStory";

function swap(text: string, { words, suggestion = "" }: Finding) {
    return text.replace(wholeWords(words), () => suggestion);
}

const badJoins = [
    /\b(?:the|an?)\s+(?:the|an?)\b/giu,
    /(?<![\p{L}\p{N}])(\p{L}+)\s+\1(?![\p{L}\p{N}])/giu,
    /\ba\s+(?!one\b|once\b|eu)[aeio]/giu,
    /\ban\s+(?!hour|honest|hono)[b-df-hj-np-tv-z]/giu,
];

function readsWorse(before: string, after: string) {
    return badJoins.some((pattern) => (after.match(pattern)?.length ?? 0) > (before.match(pattern)?.length ?? 0));
}

function fixPart(part: StoryPart, finding: Finding, kind: DraftKind, everyday: Set<string>): StoryPart | null {
    const { suggestion } = finding;
    if (!suggestion || findBannedWords(suggestion).length > 0 || suggestion.includes("\n")) return null;
    if (part.kind === "quote" || part.suggestion !== "finished") return null;

    const text = swap(part.text, finding);
    const heading = part.heading === undefined ? undefined : swap(part.heading, finding);
    if (text === part.text && heading === part.heading) return null;

    if (!keepsFacts(part.text, text, everyday) || !keepsFacts(part.heading ?? "", heading ?? "", everyday)) return null;
    if (readsWorse(part.text, text) || readsWorse(part.heading ?? "", heading ?? "")) return null;
    if (text.length > Math.max(partLimits[part.kind], part.text.length)) return null;

    const broken = text === part.text ? [] : checkSuggestion(part, text, kind);
    if (broken.some((problem) => !problem.startsWith(bannedWordsRule))) return null;

    return { ...part, text, heading, name: part.heading === part.name && heading ? heading : part.name };
}

function followFix(claims: Finding[], finding: Finding, part: StoryPart): Finding[] | null {
    const next = claims.map((claim) => {
        if (claim.partId !== part.id) return claim;
        const words = swap(claim.words, finding);
        return words === claim.words ? claim : { ...claim, words, suggestion: undefined };
    });
    const allThere = next.every(
        ({ partId, words }) => partId !== part.id || partFields.some((field) => wholeWords(words).test(part[field] ?? "")),
    );
    return allThere ? next : null;
}

function isTaste({ type, words }: Finding) {
    return type === "style" && findBannedWords(words).length === 0;
}

export function tidyDraft(parts: StoryPart[], findings: Finding[], kind: DraftKind) {
    const everyday = everydayWords(parts.flatMap((part) => partFields.map((field) => part[field] ?? "")));
    const unfixed: Finding[] = [];
    let claims = findings.filter(({ type }) => type === "legal");
    let tidied = parts;

    for (const finding of findings.filter(({ type }) => type !== "legal")) {
        const part = tidied.find(({ id }) => id === finding.partId);
        const fixed = part ? fixPart(part, finding, kind, everyday) : null;
        const movedClaims = fixed && followFix(claims, finding, fixed);

        if (!fixed || !movedClaims) {
            if (!isTaste(finding)) unfixed.push({ ...finding, suggestion: undefined });
            continue;
        }
        claims = movedClaims;
        tidied = tidied.map((other) => (other === part ? fixed : other));
    }

    return { parts: tidied, findings: [...claims, ...unfixed] };
}
