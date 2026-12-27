export function quoteText(words: string, who: string) {
    if (!words) return who ? `“…” said ${who}.` : "";
    if (!who) return `“${words}”`;
    if (words.startsWith("[")) return `${words}, said ${who}.`;
    return `“${words.replace(/[.,]$/, "")},” said ${who}.`;
}
