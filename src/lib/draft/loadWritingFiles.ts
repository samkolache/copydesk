import { readFile } from "node:fs/promises";
import path from "node:path";
import type { WritingFiles } from "./buildPrompt";

const folder = path.join(process.cwd(), "writing-info");

function stripFrontmatter(text: string) {
    return text.replace(/^\s*---[\s\S]*?\n---\s*\n/, "").trim();
}

async function load(file: string) {
    const text = await readFile(path.join(folder, file), "utf8");
    return stripFrontmatter(text);
}

export function loadPartInstructions() {
    return load("part-instructions.md");
}

export function loadReviewInstructions() {
    return load("review-instructions.md");
}

export function loadChatInstructions() {
    return load("chat-instructions.md");
}

export async function loadWritingFiles(): Promise<WritingFiles> {
    const [baseline, newsroom, story, instructions] = await Promise.all([
        load("writing-baseline/SKILL.md"),
        load("newsroom/SKILL.md"),
        load("story/SKILL.md"),
        load("draft-instructions.md"),
    ]);

    return { baseline, newsroom, story, instructions };
}
