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
