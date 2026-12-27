import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import PlaceholderEditor from "./PlaceholderEditor";
import { placeholderStory } from "./placeholderStory";

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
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

        const fields = sidebar().getAllByRole("textbox");
        expect(fields[0]).toHaveFocus();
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
    expect(sidebar().getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(sidebar().getByRole("button", { name: "Send for review" })).toBeDisabled();

    press("Accept all");
    expect(card().getByRole("status")).toHaveTextContent("This is your draft.");
    const status = sidebar().getByRole("heading", { level: 2 });
    expect(status).toHaveTextContent("Your draft.");
    expect(status).toHaveFocus();
    expect(sidebar().queryByRole("button", { name: "Discard all" })).toBeNull();
    expect(sidebar().getByRole("button", { name: "Send for review" })).toBeEnabled();

    press("Undo");
    expect(card().getByRole("status")).toHaveTextContent("This is an AI draft.");
    expect(sidebar().getByRole("button", { name: "Accept all" })).toBeInTheDocument();
    expect(sidebar().getByRole("button", { name: "Send for review" })).toBeDisabled();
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
    expect(sidebar().getByRole("button", { name: "Send for review" })).toBeDisabled();

    press("Undo");
    expect(partButtons()).toHaveLength(count);
});

it("discards everything to an empty headline and subhead, and undoes it", () => {
    render(<PlaceholderEditor />);
    const count = partButtons().length;
    press("Discard all");
    expect(partButtons().map((part) => part.textContent)).toEqual(["Empty headline", "Empty subhead"]);
    press("Undo");
    expect(partButtons()).toHaveLength(count);
});
