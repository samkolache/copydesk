import { findBannedWords } from "./checkDraft";

const placeholders = /\[[^[\]]+\]/g;
const quotes = /[“"][^“”"]*[”"]/g;
const quoteMarks = /[“”"]/g;
const numbers = /[$€£]?[\p{L}\d]*\d(?:[\p{L}\d.,:/-]*[\p{L}\d])?%?(?:[\s-]\p{L}+)?/gu;
const numberWords =
    /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|dozen|hundred|thousand|million|billion|half|quarter|double|triple|once|twice|first|second|third)\b(?:[\s-]\p{L}+)?/giu;
const limits = /\b(?:not|never|no|without|only|except|unless|up to|at least|(?:about|almost)(?=\s+[$€£\d])|may|might|\p{L}+n[’']t)\b/giu;
const word = /[\p{L}\p{N}](?:[\p{L}\p{N}’'-]*[\p{L}\p{N}])?/gu;
const startOfSentence = /(?:^|[.!?:\n•])[\s“"(]*$/;

type Name = { name: string; atStart: boolean };

export function everydayWords(texts: string[]) {
    return new Set(texts.flatMap((text) => text.match(word) ?? []).filter((found) => found === found.toLowerCase()));
}

function findNames(text: string, everyday: Set<string>): Name[] {
    return Array.from(text.matchAll(word), (match) => ({
        name: match[0].replace(/[’']s$/, ""),
        atStart: startOfSentence.test(text.slice(0, match.index)),
    })).filter(
        ({ name, atStart }) =>
            /\p{Lu}/u.test(name) &&
            findBannedWords(name).length === 0 &&
            !(atStart && everyday.has(name.toLowerCase())),
    );
}

function without(names: Name[], others: Name[]) {
    const left = others.map(({ name }) => name);
    return names.filter(({ name }) => {
        const index = left.indexOf(name);
        if (index !== -1) left.splice(index, 1);
        return index === -1;
    });
}

function sameMatches(before: string, after: string, pattern: RegExp) {
    const find = (text: string) => (text.match(pattern) ?? []).map((found) => found.toLowerCase()).sort().join("\n");
    return find(before) === find(after);
}

export function keepsFacts(before: string, after: string, everyday: Set<string>) {
    if (![placeholders, quotes, quoteMarks, numbers, numberWords, limits].every((p) => sameMatches(before, after, p))) {
        return false;
    }

    const namesBefore = findNames(before, everyday);
    const namesAfter = findNames(after, everyday);
    const lost = without(namesBefore, namesAfter);
    const added = without(namesAfter, namesBefore);
    return lost.length === 0 && added.every(({ atStart }) => atStart);
}
