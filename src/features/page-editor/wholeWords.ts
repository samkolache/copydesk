const wordCharacter = "[\\p{L}\\p{N}]";
const startsWithWord = new RegExp(`^${wordCharacter}`, "u");
const endsWithWord = new RegExp(`${wordCharacter}$`, "u");

export function wholeWords(words: string): RegExp {
    const escaped = words.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
    const before = startsWithWord.test(words) ? `(?<!${wordCharacter})` : "";
    const after = endsWithWord.test(words) ? `(?!${wordCharacter})` : "";
    return new RegExp(`${before}${escaped}${after}`, "gu");
}
