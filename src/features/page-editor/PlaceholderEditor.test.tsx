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
