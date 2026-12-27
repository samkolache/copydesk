import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { encodeEvent, type DraftEvent } from "@/lib/draft/draftEvents";
import PlaceholderEditor from "./PlaceholderEditor";

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
});

const fetchMock = vi.fn<typeof fetch>();
let stream: ReadableStreamDefaultController<Uint8Array>;

beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (_, init) => {
        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                stream = controller;
                init?.signal?.addEventListener("abort", () => controller.error(init.signal?.reason));
            },
        });
        return new Response(body);
    });
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.restoreAllMocks());

const sidebar = () => within(screen.getByRole("complementary", { name: "Review" }));
const suggestion = () => within(sidebar().getByRole("group", { name: /^AI suggestion/ }));
const button = (name: string) => suggestion().getByRole("button", { name });
const part = (index: number) =>
    within(screen.getByRole("article")).getAllByRole("button").filter((item) => item.hasAttribute("aria-pressed"))[index];

const send = (...events: DraftEvent[]) =>
    act(async () => {
        for (const event of events) stream.enqueue(new TextEncoder().encode(encodeEvent(event)));
        await new Promise((resolve) => setTimeout(resolve));
    });
const done: DraftEvent = { type: "done", stopReason: "end_turn" };

async function ask(index: number, name = "Rewrite with AI") {
    render(<PlaceholderEditor />);
    fireEvent.click(part(index));
    await act(async () => {
        fireEvent.click(sidebar().getByRole("button", { name }));
    });
}

it.each([
    ["subhead", 1, "Rewrite with AI", "rewrite", "Sound that lasts all day."],
    ["paragraph", 4, "Shorten", "shorten", "They connect on their own. That’s it."],
    ["quote", 5, "Rewrite with AI", "rewrite", "They feel like nothing."],
])("streams a new %s and changes the card only on Accept", async (type, index, name, task, text) => {
    await ask(index, name);
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body).toMatchObject({ task, part: { type } });

    const before = part(index).textContent;
    await send({ type: "text", text: text.slice(0, 8) });
    expect(suggestion().getByText(text.slice(0, 8).trim())).toBeInTheDocument();
    expect(button("Accept")).toBeDisabled();

    await send({ type: "text", text: text.slice(8) }, done);
    expect(part(index).textContent).toBe(before);
    fireEvent.click(button("Accept"));
    expect(part(index)).toHaveTextContent(text.slice(0, -1));
    expect(sidebar().queryByRole("group", { name: /^AI suggestion/ })).toBeNull();
    expect(sidebar().getAllByRole("textbox")[0]).toHaveFocus();
});

it("marks the suggestion out of date after an edit and turns off Accept", async () => {
    await ask(1);
    await send({ type: "text", text: "Sound that lasts." }, done);
    expect(button("Accept")).toBeEnabled();
    fireEvent.change(sidebar().getByLabelText("Text"), { target: { value: "Mine" } });
    expect(suggestion().getByText("Out of date")).toBeInTheDocument();
    expect(button("Accept")).toBeDisabled();
});

it("stops, then tries another", async () => {
    await ask(1);
    await send({ type: "text", text: "Sound" });
    await act(async () => {
        fireEvent.click(button("Stop"));
    });
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(suggestion().getByRole("status")).toHaveTextContent("Stopped.");
    expect(button("Accept")).toBeDisabled();
    await act(async () => {
        fireEvent.click(button("Try another"));
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(suggestion().getByRole("status")).toHaveTextContent("AI is writing");
});

it("cancels the request when the suggestion is rejected early", async () => {
    await ask(1);
    await act(async () => {
        fireEvent.click(button("Reject"));
    });
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
});

it("shows errors in a Banner in the sidebar", async () => {
    await ask(1);
    await send({ type: "error", message: "Too many requests right now." });
    expect(suggestion().getByRole("alert")).toHaveTextContent("Too many requests right now.");
    expect(button("Accept")).toBeDisabled();
});

it("shows a server refusal and a cut-off answer as errors", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: "Bad part" }, { status: 400 }));
    await ask(1);
    expect(suggestion().getByRole("alert")).toHaveTextContent("Bad part");
    await act(async () => {
        fireEvent.click(button("Try another"));
    });
    await send({ type: "text", text: "Sound" }, { type: "done", stopReason: "max_tokens" });
    expect(suggestion().getByRole("alert")).toHaveTextContent("cut off");
});

it("shows why a suggestion failed the checks", async () => {
    await ask(1);
    await send({ type: "text", text: "The best sound." }, done);
    expect(suggestion().getByRole("listitem")).toHaveTextContent('"best" in the subhead');
    expect(button("Accept")).toBeDisabled();
});
