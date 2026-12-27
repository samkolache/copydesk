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
});

function startCleanStory() {
    render(<PlaceholderEditor />);
    press("Discard all");
    fireEvent.click(within(article()).getByText("Empty headline"));
    fireEvent.change(sidebar().getByLabelText("Text"), { target: { value: "Meet Northfold Buds" } });
    press("Done");
}
const listed = () => sidebar().getAllByRole("listitem").map((item) => item.textContent);

it("checks a clean story once, locked, then sends it", async () => {
    startCleanStory();
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    press("Send");
    const send = sidebar().getByRole("button", { name: /Checking…/ });
    expect(send).toHaveAttribute("aria-busy", "true");
    fireEvent.click(send);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/review");
    expect(within(article()).getByRole("button", { name: "Meet Northfold Buds" })).toBeDisabled();
    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
    expect(article()).not.toHaveTextContent("Sent.");

    await answer(Response.json({ findings: [] }));
    const banner = within(article()).getByRole("status");
    expect(banner).toHaveTextContent("Sent. Your story is ready to publish.");
    expect(banner).toHaveFocus();
});

it("blocks Send on blanks and lists them in Checks, with no way to keep them", async () => {
    render(<PlaceholderEditor />);
    press("Accept all");
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    press("Send");
    await answer(Response.json({ findings: [] }));
    expect(sidebar().getByText("Fix these before you send.")).toHaveFocus();
    expect(article()).not.toHaveTextContent("Sent.");
    const blanks = within(sidebar().getByRole("region", { name: "Fill in" }));
    for (const blank of ["[DATE]", "[PRICE]", "[NAME]", "[TITLE]"]) {
        expect(blanks.getAllByText(blank).length).toBeGreaterThan(0);
    }
    expect(blanks.queryByRole("button", { name: "Keep mine" })).toBeNull();
});

it("blocks Send on a new claim, and Show me opens its part", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    startCleanStory();
    fireEvent.click(within(article()).getByRole("button", { name: "Paragraph" }));
    fireEvent.change(sidebar().getByLabelText("Text"), { target: { value: "It is the best ring ever made." } });
    press("Done");
    press("Send");
    await answer(
        Response.json({
            findings: [{ partId: "added-1", words: "the best ring ever made", type: "legal", why: "may need proof." }],
        }),
    );
    expect(sidebar().getByText("Fix these before you send.")).toBeInTheDocument();
    expect(listed()).toHaveLength(1);
    expect(listed()[0]).toContain("the best ring ever made");
    press("Show me");
    expect(sidebar().getByLabelText("Text")).toHaveValue("It is the best ring ever made.");

    press("Keep mine");
    press("Done");
    expect(sidebar().queryByText("Fix these before you send.")).toBeNull();
    press("Send");
    await answer(Response.json({ findings: [] }));
    expect(article()).toHaveTextContent("Sent.");
    expect(listed()).toContain("1 flag fixed");
});

it.each([
    ["an API error", () => answer(Response.json({ error: "The AI is busy." }, { status: 502 })), "The AI is busy."],
    ["a dropped connection", () => answer(Promise.reject(new Error("dropped")) as never), "The connection dropped"],
])("sends nothing after %s, and can try again", async (_, fail, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    startCleanStory();
    press("Send");
    await fail();
    const alert = sidebar().getByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveFocus();
    expect(article()).not.toHaveTextContent("Sent.");

    press("Try again");
    await answer(Response.json({ findings: [] }));
    expect(article()).toHaveTextContent("Sent.");
});

it.each([
    [
        "a finding",
        () => Response.json({ findings: [{ partId: "headline", words: "Northfold Buds", type: "legal", why: "may need proof." }] }),
        "Fix these before you send.",
    ],
    ["an error", () => Response.json({ error: "The AI is busy." }, { status: 502 }), "Your story wasn’t sent. The AI is busy."],
])("shows and focuses the final check's Banner on the Ask AI tab after %s", async (_, response, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    startCleanStory();
    press("Send");
    fireEvent.click(sidebar().getByRole("radio", { name: "Ask AI" }));
    await answer(response());
    expect(sidebar().getByRole("radio", { name: "Ask AI" })).toBeChecked();
    const banner = sidebar().getByText(message);
    expect(banner).toBeVisible();
    expect(banner).toHaveFocus();
    expect(article()).not.toHaveTextContent("Sent.");
});

it("groups the checks by what the writer has to do", () => {
    render(<PlaceholderEditor />);
    const words = (group: string) =>
        within(sidebar().getByRole("region", { name: group })).getAllByRole("listitem").map((item) => item.textContent);
    expect(words("Fill in").every((text) => text?.includes("["))).toBe(true);
    expect(words("Confirm")).toHaveLength(2);
    expect(words("Reword")).toHaveLength(1);
});
