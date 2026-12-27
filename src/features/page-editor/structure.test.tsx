import { beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readChatRequest } from "@/lib/draft/buildChatPrompt";
import { readReviewRequest } from "@/lib/draft/buildReviewPrompt";
import PlaceholderEditor from "./PlaceholderEditor";
import StoryCard from "./story-card/StoryCard";

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
});

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
});

const card = () => within(screen.getByRole("article"));
const sidebar = () => within(screen.getByRole("complementary", { name: "Review" }));
const partButtons = () => card().getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"));
const selected = () => partButtons().findIndex((button) => button.getAttribute("aria-pressed") === "true");
const button = (name: string) => sidebar().getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const add = (name: string) => fireEvent.click(card().getByRole("button", { name }));
const type = (label: string, value: string) => fireEvent.change(sidebar().getByLabelText(label), { target: { value } });

it.each([
    ["Paragraph", "Text", "Empty paragraph"],
    ["Quote", "Quote", "Empty quote"],
    ["Image", "Caption", "Empty caption"],
])("adds an empty %s before About, opens it, and puts focus on its heading", (kind, label, empty) => {
    render(<PlaceholderEditor />);
    add(kind);
    expect(selected()).toBe(7);
    expect(partButtons()[7]).toHaveTextContent(empty);
    expect(partButtons()[7]).not.toHaveTextContent("AI suggestion");
    expect(sidebar().getByRole("heading", { level: 2 })).toHaveFocus();
    expect(button("Rewrite with AI")).toBeDisabled();
    expect(button("Shorten")).toBeDisabled();

    type(label, "Mine");
    expect(partButtons()[7]).toHaveTextContent("Mine");
    expect(button("Rewrite with AI")).toBeEnabled();
});

it("moves focus to the part above when Undo takes back the part that is open", () => {
    render(<PlaceholderEditor />);
    const count = partButtons().length;
    add("Paragraph");
    press("Undo");
    expect(partButtons()).toHaveLength(count);
    expect(partButtons()[6]).toHaveFocus();
});

it.each([
    ["an add, after Done", () => {
        add("Paragraph");
        press("Done");
    }],
    ["a move, with the part still open", () => {
        fireEvent.click(partButtons()[3]);
        press("Move down");
    }],
])("keeps focus on Undo when it takes back the last change: %s", (_, change) => {
    render(<PlaceholderEditor />);
    const words = partButtons().map((part) => part.textContent);
    change();
    expect(partButtons().map((part) => part.textContent)).not.toEqual(words);
    expect(button("Undo")).toHaveAttribute("aria-disabled", "false");
    button("Undo").focus();
    press("Undo");
    expect(partButtons().map((part) => part.textContent)).toEqual(words);
    expect(button("Undo")).toHaveFocus();
    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
    expect(button("Undo")).not.toHaveAttribute("disabled");

    press("Undo");
    expect(partButtons().map((part) => part.textContent)).toEqual(words);
    expect(button("Undo")).toHaveFocus();
});

it("moves a part to the edge, where the button turns off but keeps focus", () => {
    render(<PlaceholderEditor />);
    fireEvent.click(partButtons()[4]);
    expect(button("Move up")).toHaveAttribute("aria-disabled", "false");
    button("Move up").focus();
    press("Move up");
    expect(selected()).toBe(3);
    expect(button("Move up")).toHaveAttribute("aria-disabled", "true");
    expect(button("Move up")).toHaveFocus();
    press("Move up");
    expect(selected()).toBe(3);

    press("Undo");
    expect(selected()).toBe(4);
    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
});

it("deletes a part, focuses the part above, and brings it back with Undo", () => {
    render(<PlaceholderEditor />);
    const words = partButtons().map((part) => part.textContent);
    fireEvent.click(partButtons()[4]);
    press("Delete");
    expect(partButtons()).toHaveLength(words.length - 1);
    expect(selected()).toBe(-1);
    expect(partButtons()[3]).toHaveFocus();
    press("Undo");
    expect(partButtons().map((part) => part.textContent)).toEqual(words);
});

it("doesn't offer Move or Delete on parts that stay where they are", () => {
    render(<PlaceholderEditor />);
    for (const index of [0, 1, 2, 6, 7, 8]) {
        fireEvent.click(partButtons()[index]);
        for (const name of ["Move up", "Move down", "Delete"]) {
            expect(sidebar().queryByRole("button", { name })).toBeNull();
        }
    }
});

it("sends an empty new part to the chat, leaves it out of the review, and both requests are valid", async () => {
    render(<PlaceholderEditor />);
    add("Image");
    press("Done");
    await act(async () => press("Review with AI"));
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    await act(async () => press("Make it shorter"));

    const bodies = fetchMock.mock.calls.map(([, init]) => init?.body as string);
    const review = readReviewRequest(bodies[0]);
    const chat = readChatRequest(bodies[1]);
    expect(review?.parts.some(({ id }) => id === "added-1")).toBe(false);
    expect(chat).toMatchObject({ parts: expect.arrayContaining([{ id: "added-1", type: "image", text: "" }]) });
});

it("leaves an empty new part out of the sent story, and shows an image that has a caption", async () => {
    fetchMock.mockImplementation(async () => Response.json({ findings: [] }));
    render(<PlaceholderEditor />);
    press("Discard all");
    fireEvent.click(partButtons()[0]);
    type("Text", "My headline");
    add("Paragraph");
    add("Image");
    type("Caption", "The case next to a phone");
    press("Done");
    await act(async () => press("Send"));
    expect(card().queryByText(/^Empty/)).toBeNull();
    expect(card().getByText("Image placeholder")).toBeInTheDocument();
    expect(card().getByText("The case next to a phone")).toBeInTheDocument();
});

it("turns off the Add buttons while the AI is writing", () => {
    render(
        <StoryCard
            kindLabel="Story"
            date={{ iso: "2026-12-21", label: "December 21, 2026" }}
            banner={{ variant: "primary", text: "Writing" }}
            parts={[]}
            flags={[]}
            selectedPartId={null}
            canEdit={false}
            onSelectPart={vi.fn()}
            onAdd={vi.fn()}
        />,
    );
    for (const name of ["Paragraph", "Quote", "Image"]) expect(screen.getByRole("button", { name })).toBeDisabled();
});
