import type Anthropic from "@anthropic-ai/sdk";
import type { ContextFile } from "./contextFiles";

export type DraftKind = "newsroom" | "story";

export type DraftInput = {
    kind: DraftKind;
    product: string;
    detail: string;
    files: ContextFile[];
};

export type WritingFiles = {
    baseline: string;
    newsroom: string;
    story: string;
    instructions: string;
};

export type DraftPrompt = {
    system: string;
    messages: Anthropic.MessageParam[];
};

const kindLabels: Record<DraftKind, { type: string; detail: string }> = {
    newsroom: { type: "Newsroom post", detail: "What's great about it" },
    story: { type: "Story", detail: "What the story is" },
};

function safeName(name: string) {
    return name.replace(/["<>]/g, "");
}

function fileBlocks(file: ContextFile): Anthropic.ContentBlockParam[] {
    const open = `<file name="${safeName(file.name)}">`;

    if (file.kind === "text") {
        const text = file.text.replace(/<\/file>/gi, "[/file]");
        return [{ type: "text", text: `${open}\n${text}\n</file>` }];
    }

    return [
        { type: "text", text: open },
        { type: "image", source: { type: "base64", media_type: file.mediaType, data: file.data } },
        { type: "text", text: "</file>" },
    ];
}

export function briefContent(input: DraftInput): Anthropic.ContentBlockParam[] {
    const labels = kindLabels[input.kind];

    const brief = [
        "<brief>",
        `Type: ${labels.type}`,
        `Product: ${input.product}`,
        `${labels.detail}: ${input.detail}`,
        "</brief>",
    ].join("\n");

    return [...input.files.flatMap(fileBlocks), { type: "text", text: brief }];
}

export function buildPrompt(input: DraftInput, files: WritingFiles): DraftPrompt {
    const kindFile = input.kind === "story" ? files.story : files.newsroom;

    return {
        system: [files.baseline, kindFile, files.instructions].join("\n\n"),
        messages: [{ role: "user", content: briefContent(input) }],
    };
}
