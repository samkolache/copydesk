// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { stream } = vi.hoisted(() => ({ stream: vi.fn() }));

vi.mock("@anthropic-ai/sdk", async (load) => {
    const { default: Real } = await load<typeof import("@anthropic-ai/sdk")>();
    return {
        default: class extends Real {
            constructor() {
                super({ apiKey: "test" });
                Object.assign(this, { messages: { stream } });
            }
        },
    };
});

const parts = [{ id: "fit", type: "paragraph", text: "SECRET fits. It stays put." }];
const goodBody = { kind: "newsroom", parts, history: [], question: "SECRET shorter" };
const call = (partId: string) => ({
    type: "tool_use",
    id: "x",
    name: "suggest_edit",
    input: { partId, newText: "SECRET fits.", reason: "Shorter." },
});

function reply(content: unknown[], stopReason: string) {
    const abort = vi.fn();
    stream.mockReturnValue({
        on: (_: string, listener: (text: string) => void) => listener("Here’s "),
        finalMessage: async () => ({ content, stop_reason: stopReason, usage: {} }),
        abort,
    });
    return abort;
}

let visitor = 0;
let logs: ReturnType<typeof vi.spyOn>[];

async function chat(body: unknown, from = `visitor-${visitor++}`) {
    const { POST } = await import("./route");
    return POST(
        new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify(body),
            headers: { "x-forwarded-for": from },
        }),
    );
}

const events = async (response: Response) => (await response.text()).trim().split("\n").map((line) => JSON.parse(line));

beforeEach(() => {
    stream.mockReset();
    logs = [
        vi.spyOn(console, "log").mockImplementation(() => {}),
        vi.spyOn(console, "error").mockImplementation(() => {}),
    ];
});

afterEach(() => {
    expect(JSON.stringify(logs.map((log) => log.mock.calls))).not.toContain("SECRET");
    vi.restoreAllMocks();
});

it("streams the reply, then sends the checked edits", async () => {
    reply([call("fit"), call("missing"), call("fit")], "tool_use");
    const [text, done] = await events(await chat(goodBody));
    expect(text).toEqual({ type: "text", text: "Here’s " });
    expect(done).toMatchObject({ type: "done", edits: [{ partId: "fit", newText: "SECRET fits." }] });
    expect(done.skipped).toHaveLength(2);
    expect(stream.mock.calls[0][0].tools[0]).toMatchObject({ name: "suggest_edit", strict: true });
});

it.each(["max_tokens", "refusal"])("never uses an edit from a reply that ended with %s", async (stopReason) => {
    reply([call("fit")], stopReason);
    expect((await events(await chat(goodBody))).at(-1)).toMatchObject({ stopReason, edits: [], skipped: [] });
});

it("sends a plain message when the request fails", async () => {
    stream.mockReturnValue({ on: () => {}, finalMessage: () => Promise.reject(new Error("SECRET")) });
    const [error] = await events(await chat(goodBody));
    expect(error.type).toBe("error");
    expect(error.message).not.toContain("SECRET");
});

it("stops the AI when the browser stops reading", async () => {
    const abort = reply([], "end_turn");
    const response = await chat(goodBody);
    await response.body?.cancel();
    expect(abort).toHaveBeenCalled();
});

it("turns away bad, oversized and too many requests without calling the AI", async () => {
    expect((await chat({})).status).toBe(400);
    expect((await chat({ ...goodBody, question: "a".repeat(1_001) })).status).toBe(413);
    expect((await chat({ ...goodBody, question: "a".repeat(200_000) })).status).toBe(413);
    for (let count = 0; count < 10; count++) await chat({}, "busy");
    expect((await chat(goodBody, "busy")).status).toBe(429);
    expect(stream).not.toHaveBeenCalled();
});
