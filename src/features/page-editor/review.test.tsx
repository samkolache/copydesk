import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import PlaceholderEditor from "./PlaceholderEditor";

vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
});

const fetchMock = vi.fn<typeof fetch>();
let answer: (response: Response) => Promise<void>;

beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(
        (_, init) =>
            new Promise((resolve, reject) => {
                init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
                answer = (response) =>
                    act(async () => {
                        resolve(response);
                        await new Promise((done) => setTimeout(done));
                    });
            }),
    );
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.restoreAllMocks());

const sidebar = () => within(screen.getByRole("complementary", { name: "Review" }));
const button = (name: string) => sidebar().getByRole("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const article = () => screen.getByRole("article");
const aiCards = () => sidebar().getAllByRole("listitem").filter((item) => within(item).queryByText("AI"));

const findings = [
    { partId: "setup", words: "they connect on their own", type: "legal", why: "may need proof.", suggestion: "they pair in one tap" },
    { partId: "about", words: "easy to live with", type: "style", why: "is vague." },
];

it("reviews after Accept all and shows findings as AI cards that Use this and Keep mine work on", async () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/review");
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.parts[2]).toMatchObject({ id: "opening", type: "opening", dateline: "AUSTIN, TEXAS" });
    expect(sidebar().getByRole("status")).toHaveTextContent("AI is reviewing your story...");
    expect(button("Send")).toBeEnabled();

    await answer(Response.json({ findings }));
    expect(sidebar().getByRole("status")).toHaveTextContent("It found 2 things to check");
    expect(aiCards()).toHaveLength(2);

    fireEvent.click(within(aiCards()[0]).getByRole("button", { name: "Use this" }));
    expect(article()).toHaveTextContent("they pair in one tap");
    fireEvent.click(within(aiCards()[0]).getByRole("button", { name: "Keep mine" }));
    expect(article()).toHaveTextContent("easy to live with");
    expect(aiCards()).toHaveLength(0);
    expect(button("Send")).toBeEnabled();
});

it("shows the server's message when a review fails, and can try again", async () => {
    render(<PlaceholderEditor />);
    press("Review with AI");
    await answer(Response.json({ error: "Wait 12 seconds." }, { status: 429 }));
    expect(sidebar().getByRole("alert")).toHaveTextContent("Wait 12 seconds.");

    press("Review with AI");
    await answer(Response.json({ findings: [] }));
    expect(sidebar().queryByRole("alert")).toBeNull();
    expect(sidebar().getByRole("status")).toHaveTextContent("Nothing new to check");
});

it("ignores a finding about words that were edited away during the review", async () => {
    render(<PlaceholderEditor />);
    press("Review with AI");
    fireEvent.click(within(article()).getByText(/Take them out of the case/));
    fireEvent.change(sidebar().getByLabelText("Text"), { target: { value: "Mine now." } });
    press("Done");
    await answer(Response.json({ findings }));
    expect(aiCards()).toHaveLength(1);
});
