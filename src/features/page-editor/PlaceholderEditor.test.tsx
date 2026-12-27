import { beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import PlaceholderEditor from "./PlaceholderEditor";
import { placeholderStory } from "./placeholderStory";

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
});

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async () => Response.json({ findings: [] }));
    vi.stubGlobal("fetch", fetchMock);
});

const card = () => within(screen.getByRole("article"));
const sidebar = () => within(screen.getByRole("complementary", { name: "Review" }));
const partButtons = () => card().getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"));

it.each(placeholderStory.parts.map((part, index) => [part.id, index] as const))(
    "selects %s and shows typing in every field on the card",
    (_, index) => {
        render(<PlaceholderEditor />);
        const part = partButtons()[index];
        fireEvent.click(part);
        expect(part).toHaveAttribute("aria-pressed", "true");

        expect(sidebar().getByRole("heading", { level: 2 })).toHaveFocus();
        const fields = sidebar().getAllByRole("textbox");
        fields.forEach((field, fieldIndex) => {
            fireEvent.change(field, { target: { value: `Changed ${fieldIndex}` } });
            expect(field).toHaveValue(`Changed ${fieldIndex}`);
            expect(part).toHaveTextContent(`Changed ${fieldIndex}`);
        });
    },
);

it("goes back to the overview with Done and returns focus to the part", () => {
    render(<PlaceholderEditor />);
    const headline = partButtons()[0];
    fireEvent.click(headline);
    fireEvent.click(sidebar().getByRole("button", { name: "Done" }));
    expect(sidebar().getByRole("button", { name: "Accept all" })).toBeInTheDocument();
    expect(headline).toHaveFocus();
});

it("goes back to the overview with Escape and returns focus to the part", () => {
    render(<PlaceholderEditor />);
    fireEvent.click(partButtons()[3]);
    fireEvent.keyDown(sidebar().getByLabelText("Text"), { key: "Escape" });
    expect(sidebar().getByRole("button", { name: "Accept all" })).toBeInTheDocument();
    expect(partButtons()[3]).toHaveFocus();
});

it("goes back to the overview when the selected part is clicked again", () => {
    render(<PlaceholderEditor />);
    const headline = partButtons()[0];
    fireEvent.click(headline);
    fireEvent.click(headline);
    expect(headline).toHaveAttribute("aria-pressed", "false");
    expect(sidebar().queryByRole("textbox")).toBeNull();
});

it("keeps an emptied part on the card", () => {
    render(<PlaceholderEditor />);
    const headline = partButtons()[0];
    fireEvent.click(headline);
    fireEvent.change(sidebar().getByRole("textbox"), { target: { value: "" } });
    expect(headline).toHaveTextContent("Empty headline");
});

const press = (name: string) => fireEvent.click(sidebar().getByRole("button", { name }));

it("accepts everything, updates the messages, and undoes it", () => {
    render(<PlaceholderEditor />);
    expect(sidebar().getByRole("button", { name: "Undo" })).toHaveAttribute("aria-disabled", "true");
    expect(sidebar().getByRole("button", { name: "Send" })).toBeDisabled();

    press("Accept all");
    expect(card().getByText(/^This is your draft\./)).toBeInTheDocument();
    const status = sidebar().getByRole("heading", { level: 2 });
    expect(status).toHaveTextContent("Your draft.");
    expect(status).toHaveFocus();
    expect(sidebar().queryByRole("button", { name: "Discard all" })).toBeNull();
    expect(sidebar().getByRole("button", { name: "Send" })).toBeEnabled();

    press("Undo");
    expect(card().getByText(/^This is an AI draft\./)).toBeInTheDocument();
    expect(sidebar().getByRole("button", { name: "Accept all" })).toBeInTheDocument();
    expect(sidebar().getByRole("button", { name: "Send" })).toBeDisabled();
});

it("accepts one part, rejects another, and keeps focus on the card", () => {
    render(<PlaceholderEditor />);
    const count = partButtons().length;
    fireEvent.click(partButtons()[2]);
    press("Accept");
    expect(partButtons()[2]).toHaveFocus();
    expect(partButtons()[2]).not.toHaveTextContent("AI suggestion");

    const next = partButtons()[4];
    fireEvent.click(partButtons()[3]);
    press("Reject");
    expect(partButtons()).toHaveLength(count - 1);
    expect(next).toHaveFocus();
    expect(sidebar().getByRole("button", { name: "Send" })).toBeDisabled();

    press("Undo");
    expect(partButtons()).toHaveLength(count);
});

it("discards everything to an empty headline and subhead, and undoes it", () => {
    render(<PlaceholderEditor />);
    const count = partButtons().length;
    press("Discard all");
    expect(partButtons().map((part) => part.textContent)).toEqual(["Headline: Empty headline", "Subhead: Empty subhead"]);
    press("Undo");
    expect(partButtons()).toHaveLength(count);
});

const flagCard = (words: string) =>
    within(sidebar().getAllByRole("listitem").find((item) => item.textContent?.includes(words))!);
const checksCount = () => Number(sidebar().getByText(/^Checks \(/).textContent?.match(/\d+/)?.[0]);

it("uses a suggestion, updates the count and highlight, and undoes it", () => {
    render(<PlaceholderEditor />);
    const count = checksCount();
    const claim = "blocks out 100% of outside noise";
    expect(card().getByText(claim).tagName).toBe("MARK");

    fireEvent.click(flagCard(claim).getByRole("button", { name: "Use this" }));
    expect(partButtons()[3]).toHaveTextContent("Noise cancellation quiets the noise around you, so");
    expect(checksCount()).toBe(count - 1);
    expect(sidebar().getByRole("heading", { level: 2 })).toHaveFocus();

    press("Undo");
    expect(card().getByText(claim).tagName).toBe("MARK");
    expect(checksCount()).toBe(count);
});

it("hides a flag and its highlight with Keep mine", () => {
    render(<PlaceholderEditor />);
    const count = checksCount();
    fireEvent.click(flagCard("super lightweight").getByRole("button", { name: "Keep mine" }));
    expect(checksCount()).toBe(count - 1);
    expect(partButtons()[3]).toHaveTextContent("super lightweight");
    expect(card().queryByText("super lightweight")).toBeNull();
});

it("selects the part and scrolls to it with Show me, and leaves it selected", () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function () {
        scrolled.push(this);
    };
    render(<PlaceholderEditor />);
    const show = () => fireEvent.click(flagCard("super lightweight").getByRole("button", { name: "Show me" }));
    show();
    show();
    expect(partButtons()[3]).toHaveAttribute("aria-pressed", "true");
    expect(partButtons()[3]).toHaveFocus();
    expect(scrolled).toEqual([partButtons()[3], partButtons()[3]]);
});

function fillIn(index: number, label: string) {
    fireEvent.click(partButtons()[index]);
    const field = sidebar().getByLabelText<HTMLTextAreaElement>(label);
    fireEvent.change(field, { target: { value: field.value.replace(/\[(\w+)\]/g, "$1") } });
    press("Done");
}

it("shows the finished story after Send, and goes back to editing", async () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    const count = partButtons().length;
    for (const claim of ["battery life", "outside noise", "super lightweight"]) {
        fireEvent.click(flagCard(claim).getByRole("button", { name: "Use this" }));
    }
    fillIn(2, "Text");
    fillIn(5, "Who said it");
    fillIn(6, "Text");
    await act(async () => press("Send"));

    const banner = card().getByText("Sent. Your story is ready to publish.");
    expect(banner).toHaveFocus();
    expect(card().queryAllByRole("button")).toEqual([]);
    expect(screen.getByRole("article").querySelector("mark")).toBeNull();
    expect(card().getByRole("heading", { level: 1 })).toHaveTextContent("Northfold introduces Northfold Buds");
    expect(card().getByText(/starting DATE for PRICE/)).toBeInTheDocument();

    expect(sidebar().getAllByRole("listitem").map((item) => item.textContent)).toEqual([
        "9 AI suggestions accepted",
        "3 parts edited by you",
        "3 flags fixed",
    ]);
    expect(sidebar().getAllByRole("button")).toHaveLength(1);

    press("Back to editing");
    expect(banner).toHaveTextContent("This is your draft.");
    expect(banner).toHaveFocus();
    expect(partButtons()).toHaveLength(count);
    expect(partButtons()[3]).toHaveTextContent("light, at 4 grams each,");
    expect(sidebar().getByRole("button", { name: "Undo" })).toHaveAttribute("aria-disabled", "false");
});

it("disables Send when the headline is empty and leaves other empty parts out of the sent story", async () => {
    render(<PlaceholderEditor />);
    press("Discard all");
    expect(sidebar().getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.click(partButtons()[0]);
    fireEvent.change(sidebar().getByRole("textbox"), { target: { value: "My headline" } });
    press("Done");
    await act(async () => press("Send"));
    expect(card().getByRole("heading", { level: 1 })).toHaveTextContent("My headline");
    expect(card().queryByText("Empty subhead")).toBeNull();
});
