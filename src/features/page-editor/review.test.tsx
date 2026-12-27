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

it("shows findings as AI cards that Use this and Keep mine work on", async () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    expect(fetchMock).not.toHaveBeenCalled();
    press("Review with AI");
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

function editFirstParagraph(value: string) {
    fireEvent.click(within(article()).getByText(/Take them out of the case/));
    fireEvent.change(sidebar().getByLabelText("Text"), { target: { value } });
    press("Done");
}
const reminder = "You’ve changed 1 paragraph since the last review.";

it("shows how much has changed since the last review, until a review or an undo clears it", async () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    editFirstParagraph("Mine now.");
    expect(sidebar().getByText(reminder)).toBeInTheDocument();
    press("Undo");
    expect(sidebar().queryByText(reminder)).toBeNull();

    editFirstParagraph("Mine now.");
    press("Review with AI");
    await answer(Response.json({ findings: [] }));
    expect(sidebar().queryByText(reminder)).toBeNull();
    press("Send");
    expect(within(article()).getByRole("status")).toHaveTextContent("Sent.");
});

it("moves focus to the Send reminder, and sends anyway", () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    editFirstParagraph("Mine now.");
    press("Send");
    const banner = sidebar().getByText(/You can review first/);
    expect(banner).toHaveFocus();
    expect(banner).toHaveAttribute("role", "status");
    expect(button("Send")).toBeEnabled();
    press("Send anyway");
    expect(within(article()).getByRole("status")).toHaveFocus();
});

it("reviews first from the Send reminder, and opens Checks", () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    editFirstParagraph("Mine now.");
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    press("Send");
    press("Review first");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sidebar().getByRole("status")).toHaveTextContent("AI is reviewing your story...");
    expect(sidebar().getByRole("heading", { level: 2 })).toHaveFocus();
    expect(sidebar().queryByRole("button", { name: "Send anyway" })).toBeNull();
});

it("groups the checks by what the writer has to do", () => {
    render(<PlaceholderEditor />);
    const words = (group: string) =>
        within(sidebar().getByRole("region", { name: group })).getAllByRole("listitem").map((item) => item.textContent);
    expect(words("Fill in").every((text) => text?.includes("["))).toBe(true);
    expect(words("Confirm")).toHaveLength(2);
    expect(words("Reword")).toHaveLength(1);
});
