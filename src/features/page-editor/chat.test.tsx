import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { encodeEvent, type ChatEvent } from "@/lib/draft/draftEvents";
import PlaceholderEditor from "./PlaceholderEditor";

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
});

const fetchMock = vi.fn<typeof fetch>();
let stream: ReadableStreamDefaultController<Uint8Array>;

beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url, init) => {
        if (url !== "/api/chat") return Response.json({ findings: [] });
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
const button = (name: string) => sidebar().getByRole("button", { name });
const questionField = () => sidebar().getByLabelText("Ask AI", { selector: "input[type=text]" });
const article = () => screen.getByRole("article");
const chatCalls = () => fetchMock.mock.calls.filter(([url]) => url === "/api/chat");
const bodyOf = (index: number) => JSON.parse(chatCalls()[index][1]?.body as string);
const press = (name: string) =>
    act(async () => {
        fireEvent.click(button(name));
    });

const send = (...events: ChatEvent[]) =>
    act(async () => {
        for (const event of events) stream.enqueue(new TextEncoder().encode(encodeEvent(event)));
        await new Promise((resolve) => setTimeout(resolve));
    });
const text = (words: string): ChatEvent => ({ type: "text", text: words });
const newText = "Northfold Buds are light. They fit well.";
const suggest: ChatEvent = {
    type: "done",
    stopReason: "tool_use",
    edits: [{ partId: "fit", newText, reason: "Cuts filler." }],
    skipped: [],
};
const answer: ChatEvent = { type: "done", stopReason: "end_turn", edits: [], skipped: [] };

async function ask(question: string) {
    fireEvent.change(questionField(), { target: { value: question } });
    await press("Ask");
}

async function open() {
    render(<PlaceholderEditor />);
    await press("Accept all");
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
}

it("turns a tool call into a suggestion that blocks Send until it's accepted", async () => {
    await open();
    await ask("Make the second paragraph shorter");
    expect(bodyOf(0)).toMatchObject({ kind: "newsroom", history: [], question: "Make the second paragraph shorter" });
    await send(text("Here’s a "), text("shorter one."), suggest);

    expect(sidebar().getByText(/Here’s a shorter one\./)).toBeInTheDocument();
    expect(sidebar().getByText("Cuts filler.")).toBeInTheDocument();
    expect(article()).not.toHaveTextContent(newText);
    expect(button("Send")).toBeDisabled();

    await press("Accept");
    expect(article()).toHaveTextContent(newText);
    expect(button("Send")).toBeEnabled();
    await press("Undo");
    expect(article()).not.toHaveTextContent(newText);
});

it("answers a question with no edit, and remembers the chat across tabs and parts", async () => {
    await open();
    await ask("Is this ready?");
    await send(text("Not yet."), answer);
    expect(sidebar().queryByRole("group", { name: /^AI suggestion/ })).toBeNull();
    expect(button("Send")).toBeEnabled();

    fireEvent.click(sidebar().getByRole("radio", { name: /^Checks/ }));
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    fireEvent.click(within(article()).getByText(/Take them out of the case/));
    await press("Done");
    expect(sidebar().getByText("Not yet.")).toBeInTheDocument();

    await press("Make it shorter");
    expect(bodyOf(1)).toMatchObject({
        question: "Make it shorter",
        history: [{ question: "Is this ready?", reply: "Not yet.", edits: [] }],
    });
});

it("shows a message for an edit the server left out", async () => {
    await open();
    await ask("Shorter");
    await send({ ...answer, stopReason: "tool_use", skipped: ["That edit was left out."] } as ChatEvent);
    expect(sidebar().getByText("That edit was left out.")).toBeInTheDocument();
    expect(button("Send")).toBeEnabled();
});

it("marks the suggestion out of date when the part is edited while the AI answers", async () => {
    await open();
    await ask("Shorter");
    fireEvent.click(within(article()).getByText(/fit comfortably/));
    fireEvent.change(sidebar().getByLabelText("Text"), { target: { value: "Mine now." } });
    await press("Done");
    await send(suggest);
    expect(sidebar().getByText("Out of date")).toBeInTheDocument();
    expect(button("Accept")).toBeDisabled();
    await press("Reject");
    expect(article()).toHaveTextContent("Mine now.");
    expect(button("Send")).toBeEnabled();
});

it("stops, keeps what was written and what's typed, and can ask again", async () => {
    await open();
    await ask("Shorter");
    await send(text("Here’s"));
    const field = questionField();
    fireEvent.change(field, { target: { value: "Next" } });
    fireEvent.submit(field);
    expect(chatCalls()).toHaveLength(1);

    await press("Stop");
    expect(chatCalls()[0][1]?.signal?.aborted).toBe(true);
    expect(sidebar().getByText("Stopped. Your story hasn’t changed.")).toBeInTheDocument();
    expect(field).toHaveValue("Next");
    expect(chatCalls()).toHaveLength(1);
    await press("Ask");
    expect(chatCalls()).toHaveLength(2);
});

it("stops the answer when the story is sent", async () => {
    await open();
    await ask("Shorter");
    await press("Send");
    expect(chatCalls()[0][1]?.signal?.aborted).toBe(true);
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    expect(sidebar().getByText("Stopped. Your story hasn’t changed.")).toBeInTheDocument();
});

it("shows errors in a Banner", async () => {
    await open();
    await ask("Shorter");
    await send({ type: "error", message: "Too many requests right now." });
    expect(sidebar().getByRole("alert")).toHaveTextContent("Too many requests right now.");
    await ask("Shorter");
    await send(text("Here"), { ...answer, stopReason: "max_tokens" } as ChatEvent);
    expect(sidebar().getAllByRole("alert")[1]).toHaveTextContent("cut off");
});

function expectFocusKept(name: string) {
    expect(button(name)).toHaveFocus();
    expect(button(name)).not.toHaveAttribute("disabled");
}

it("keeps focus on a chip, which does nothing while the AI answers", async () => {
    await open();
    button("Add a quote").focus();
    await press("Add a quote");
    expectFocusKept("Add a quote");
    expect(button("Add a quote")).toHaveAttribute("aria-disabled", "true");
    await press("Add a quote");
    expect(chatCalls()).toHaveLength(1);

    await send(text("Done."), answer);
    expectFocusKept("Add a quote");
    expect(button("Add a quote")).toHaveAttribute("aria-disabled", "false");
});

it("keeps focus on Ask while it turns into Stop and back", async () => {
    await open();
    fireEvent.change(questionField(), { target: { value: "Shorter" } });
    button("Ask").focus();
    await press("Ask");
    expectFocusKept("Stop");

    await send(text("Done."), answer);
    expectFocusKept("Ask");
    expect(button("Ask")).toHaveAttribute("aria-disabled", "true");
    await press("Ask");
    expect(chatCalls()).toHaveLength(1);
});

it("keeps focus on the button after Stop with an empty field", async () => {
    await open();
    await ask("Shorter");
    button("Stop").focus();
    await press("Stop");
    expect(questionField()).toHaveValue("");
    expectFocusKept("Ask");
    expect(button("Ask")).toHaveAttribute("aria-disabled", "true");
});

it("leaves focus alone if the writer moved it while the AI answers", async () => {
    await open();
    fireEvent.change(questionField(), { target: { value: "Shorter" } });
    button("Ask").focus();
    await press("Ask");
    questionField().focus();
    await send(text("Done."), answer);
    expect(questionField()).toHaveFocus();
});
