import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
    expect(screen.getByRole("button", { name: /Meet Northfold Buds/ })).toBeDisabled();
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

it("shows the server's message in the banner when the brief is too long", async () => {
    const actual = await vi.importActual<typeof import("@/hooks/useDraftStream")>("@/hooks/useDraftStream");
    vi.mocked(useDraftStream).mockImplementation(actual.useDraftStream);
    vi.stubGlobal("fetch", async () => Response.json({ error: "This brief is too long." }, { status: 413 }));
    render(editor());
    expect(await screen.findByText("This brief is too long.")).toBeInTheDocument();
});

it("announces the draft's state once, and never the streaming words", async () => {
    mockStream("streaming");
    const { rerender } = render(editor());
    const region = screen.getByRole("status");
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "true");
    await waitFor(() => expect(region).toHaveTextContent(/^AI is writing your draft\.$/));
    expect(document.querySelector("[aria-live], [role=status], [role=alert]")).toBe(region);

    mockStream("stopped");
    rerender(editor());
    await waitFor(() => expect(region).toHaveTextContent(/^Stopped\. Your draft so far is kept\.$/));
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "false");
});

describe("tidying a finished draft", () => {
    const written = "# Meet Northfold Buds\nThey empower people to listen. They connect on their own.";
    const fetchMock = vi.fn<typeof fetch>();

    async function finish(response: () => Promise<Response>, stopReason = "end_turn") {
        fetchMock.mockReset().mockImplementation(response);
        vi.stubGlobal("fetch", fetchMock);
        vi.mocked(useDraftStream).mockReturnValue({
            state: { status: "done", draft: written, stopReason },
            draft: written,
            writing: false,
            stop,
            tryAgain,
        });
        await act(async () => void render(editor()));
    }

    it("sends the brief and the draft in one call, and shows only what's left to confirm", async () => {
        const findings = [
            { partId: "part-1", words: "empower", type: "style", why: "is vague.", suggestion: "help" },
            { partId: "part-1", words: "connect on their own", type: "legal", why: "isn't in your brief." },
        ];
        await finish(async () => Response.json({ findings }));
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const form = fetchMock.mock.calls[0][1]?.body as FormData;
        expect(form.get("product")).toBe("Buds");
        expect(JSON.parse(form.get("story") as string).parts).toHaveLength(2);

        expect(screen.getByRole("button", { name: /They help people to listen/ })).toBeEnabled();
        expect(screen.getByText("Checks (1)")).toBeInTheDocument();
        expect(screen.getByRole("region", { name: "Confirm" })).toHaveTextContent("connect on their own");
        expect(screen.getByText("AI")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Accept all" }));
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("locks the draft and says so while it runs, and Stop keeps the draft", async () => {
        await finish(() => new Promise(() => {}));
        expect(screen.getByText("Tidying up the draft...")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /empower people/ })).toBeDisabled();
        expect(screen.queryByRole("button", { name: "Accept all" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Stop" }));
        expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
        expect(screen.getByRole("button", { name: /empower people/ })).toBeEnabled();
        expect(screen.getByRole("button", { name: "Accept all" })).toBeInTheDocument();
    });

    it("announces that the draft is ready", async () => {
        await finish(async () => Response.json({ findings: [] }));
        await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Draft ready. 2 parts, 1 check."));
    });

    it("moves focus to the banner only if the button that had it goes away", async () => {
        let respond: (response: Response) => void = () => {};
        await finish(() => new Promise((resolve) => (respond = resolve)));
        screen.getByRole("button", { name: "Stop" }).focus();
        await act(async () => respond(Response.json({ findings: [] })));
        expect(screen.getByText(/^This is an AI draft/)).toHaveFocus();
    });

    it("leaves focus alone when the draft is ready and Stop didn't have it", async () => {
        let respond: (response: Response) => void = () => {};
        await finish(() => new Promise((resolve) => (respond = resolve)));
        await act(async () => respond(Response.json({ findings: [] })));
        expect(document.body).toHaveFocus();
    });

    it.each([
        ["the AI is down", async () => Response.json({ error: "No" }, { status: 502 })],
        ["the brief is too long", async () => Response.json({ error: "No" }, { status: 413 })],
        ["the connection drops", async () => Promise.reject(new Error("dropped"))],
    ])("shows the draft with a flag when %s", async (_, response) => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await finish(response);
        expect(screen.getByRole("button", { name: /empower people/ })).toBeEnabled();
        expect(screen.getByText("Checks (1)")).toBeInTheDocument();
        expect(screen.getByText(/^The AI didn’t finish checking this draft/)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Accept all" })).toBeInTheDocument();
    });

    it.each(["max_tokens", "refusal"])("skips a draft that ended with %s", async (stopReason) => {
        await finish(() => new Promise(() => {}), stopReason);
        expect(fetchMock).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    });
});
