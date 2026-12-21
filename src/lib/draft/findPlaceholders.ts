export type PlaceholderLabel = "CONFIRM" | "QUOTE NEEDED" | "NEEDS SUBSTANTIATION" | "LEGAL";

export type Placeholder = {
    label: PlaceholderLabel;
    need: string;
};

const pattern = /\[\[(CONFIRM|QUOTE NEEDED|NEEDS SUBSTANTIATION|LEGAL):\s*([^\]]+?)\s*\]\]/g;

export function findPlaceholders(text: string): Placeholder[] {
    return Array.from(text.matchAll(pattern), (match) => ({
        label: match[1] as PlaceholderLabel,
        need: match[2],
    }));
}

export function hasPlaceholder(text: string) {
    return text.includes("[[");
}
