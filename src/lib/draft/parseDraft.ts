export type PartType =
    | "headline"
    | "subhead"
    | "dateline"
    | "section"
    | "bullet"
    | "quote"
    | "attribution"
    | "caption"
    | "paragraph"
    | "unknown";

export type Part = {
    type: PartType;
    text: string;
};

const tags: { tag: string; type: PartType }[] = [
    { tag: "## ", type: "section" },
    { tag: "# ", type: "headline" },
    { tag: ">> ", type: "subhead" },
    { tag: "> ", type: "quote" },
    { tag: "-- ", type: "attribution" },
    { tag: "- ", type: "bullet" },
    { tag: "@ ", type: "dateline" },
    { tag: "! ", type: "caption" },
];

const tagCharacters = /^[#>@!*-]/;

function parseLine(line: string): Part {
    for (const { tag, type } of tags) {
        if (line.startsWith(tag)) {
            return { type, text: line.slice(tag.length) };
        }
    }

    if (tagCharacters.test(line)) {
        return { type: "unknown", text: line };
    }

    return { type: "paragraph", text: line };
}

const unfinishedTag = /^[#>@!*-]{1,2}$/;

export function parseDraft(text: string): Part[] {
    const lines = text.split("\n");
    const lastLine = lines[lines.length - 1];

    if (unfinishedTag.test(lastLine)) {
        lines.pop();
    }

    return lines
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .map(parseLine);
}