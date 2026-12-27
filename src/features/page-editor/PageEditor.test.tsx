import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useDraftStream } from "@/hooks/useDraftStream";
import PageEditor from "./PageEditor";

vi.mock("@/hooks/useDraftStream", () => ({ useDraftStream: vi.fn() }));

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
});

const draft = "# Meet Northfold Buds";
const stop = vi.fn();
const tryAgain = vi.fn();
const editor = () => (
    <PageEditor kind="story" product="Buds" detail="" date={{ iso: "2026-12-26", label: "December 26, 2026" }} />
);

function mockStream(status: "streaming" | "stopped") {
    vi.mocked(useDraftStream).mockReturnValue({
        state: { status, draft },
        draft,
        writing: status === "streaming",
        stop,
        tryAgain,
    });
}

beforeEach(() => {
    vi.restoreAllMocks();
    tryAgain.mockReset();
});

it("locks parts while AI writes and unlocks them after", () => {
    mockStream("streaming");
    const { rerender } = render(editor());
    expect(screen.getByRole("button", { name: "Meet Northfold Buds" })).toBeDisabled();
    mockStream("stopped");
    rerender(editor());
    expect(screen.getByRole("button", { name: /AI suggestion.*Meet Northfold Buds/ })).toBeEnabled();
});

it("asks before Try again only when there are edits", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mockStream("stopped");
    render(editor());
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(confirm).not.toHaveBeenCalled();
    expect(tryAgain).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /AI suggestion.*Meet Northfold Buds/ }));
    fireEvent.change(screen.getByLabelText("Text"), { target: { value: "My headline" } });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(tryAgain).toHaveBeenCalledTimes(1);
});

it("keeps a cut-off part out of Accept all and lets it be accepted alone", () => {
    mockStream("stopped");
    render(editor());
    expect(screen.queryByRole("button", { name: "Accept all" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /AI suggestion.*Meet Northfold Buds/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(screen.getByText("This is your draft. Click any part to edit it.")).toBeInTheDocument();
});
