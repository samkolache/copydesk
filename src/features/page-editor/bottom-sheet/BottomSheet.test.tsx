import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import BottomSheet from "./BottomSheet";

type Options = { isPhone?: boolean; isOpen?: boolean; isSent?: boolean; onClose?: () => void };

function sheet({ isPhone = true, isOpen = true, isSent = false, onClose = () => {} }: Options = {}) {
    return (
        <BottomSheet
            label="Review"
            isPhone={isPhone}
            isOpen={isOpen}
            bar={!isSent && <button>Checks</button>}
            barRef={null}
            liveRegion={<p role="status">Accepted.</p>}
            onClose={onClose}
        >
            <h2 tabIndex={-1}>Paragraph</h2>
            <button>Done</button>
            <button>Send</button>
        </BottomSheet>
    );
}

it("is a modal dialog only while it is open on a phone", () => {
    const { rerender } = render(sheet());
    expect(screen.getByRole("dialog", { name: "Review" })).toHaveAttribute("aria-modal", "true");

    for (const options of [{ isOpen: false }, { isPhone: false }, { isSent: true }]) {
        rerender(sheet(options));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.getByRole("complementary", { name: "Review" })).not.toHaveAttribute("aria-modal");
    }
});

it("moves focus to the heading when it opens", () => {
    const { rerender } = render(sheet({ isOpen: false }));
    expect(document.body).toHaveFocus();
    rerender(sheet());
    expect(screen.getByRole("heading")).toHaveFocus();
});

it("keeps Tab inside while it is open", () => {
    render(sheet());
    const done = screen.getByRole("button", { name: "Done" });
    const send = screen.getByRole("button", { name: "Send" });

    fireEvent.keyDown(screen.getByRole("heading"), { key: "Tab", shiftKey: true });
    expect(send).toHaveFocus();
    fireEvent.keyDown(send, { key: "Tab" });
    expect(done).toHaveFocus();
    fireEvent.keyDown(done, { key: "Tab", shiftKey: true });
    expect(send).toHaveFocus();
});

it("shows the bar's buttons only on a phone, so they are never on the page twice", () => {
    const { rerender } = render(sheet({ isOpen: false }));
    expect(screen.getByRole("button", { name: "Checks" })).toBeInTheDocument();
    rerender(sheet({ isPhone: false }));
    expect(screen.queryByRole("button", { name: "Checks" })).not.toBeInTheDocument();
});

it("keeps the live region outside the part that is hidden when closed", () => {
    render(sheet({ isOpen: false }));
    expect(screen.getByRole("status").closest("[inert]")).toBeNull();
    expect(screen.getByRole("heading").closest("[inert]")).not.toBeNull();
});

it("closes when you tap outside it", () => {
    const onClose = vi.fn();
    const { container } = render(sheet({ onClose }));
    fireEvent.click(container.querySelector('[aria-hidden="true"]')!);
    expect(onClose).toHaveBeenCalledOnce();
});
