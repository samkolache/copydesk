import { expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { Flag } from "../placeholderStory";
import StoryCard from "./StoryCard";

it("highlights flagged words but not longer words that contain them", () => {
    const flags: Flag[] = [{ id: "best", partId: "a", type: "legal", words: "best", why: "needs proof." }];
    const { container } = render(
        <StoryCard
            kindLabel="Press release"
            date={{ iso: "2026-12-21", label: "December 21, 2026" }}
            banner={{ variant: "primary", text: "Draft" }}
            parts={[{ id: "a", kind: "paragraph", name: "Paragraph", text: "The best bestseller" }]}
            flags={flags}
            selectedPartId={null}
            canEdit
            onSelectPart={vi.fn()}
            onAdd={vi.fn()}
        />,
    );
    const marks = Array.from(container.querySelectorAll("mark"));
    expect(marks.map((mark) => [mark.textContent, mark.nextSibling?.textContent])).toEqual([["best", " bestseller"]]);
});

it("names each part, and says what a highlight means in words", () => {
    const part = { kind: "paragraph", name: "Paragraph" } as const;
    const { getAllByRole, getByRole } = render(
        <StoryCard
            kindLabel="Story"
            date={{ iso: "2026-12-21", label: "December 21, 2026" }}
            banner={{ variant: "primary", text: "Draft" }}
            parts={[
                { ...part, id: "a", text: "They fit." },
                { ...part, id: "b", text: "The best sound to empower you for [PRICE].", suggestion: "finished" },
            ]}
            flags={[
                { id: "1", partId: "b", type: "legal", words: "best", why: "needs proof." },
                { id: "2", partId: "b", type: "style", words: "empower", why: "is vague." },
            ]}
            selectedPartId={null}
            canEdit
            onSelectPart={vi.fn()}
            onAdd={vi.fn()}
        />,
    );
    expect(getAllByRole("button").slice(0, 2).map((button) => button.textContent)).toEqual([
        "Paragraph 1: They fit.",
        "Paragraph 2, AI suggestion: The Needs proof: best sound to Reword: empower you for To fill in: [PRICE].",
    ]);
    expect(getByRole("heading", { level: 1 })).toHaveTextContent("Story draft");
});
