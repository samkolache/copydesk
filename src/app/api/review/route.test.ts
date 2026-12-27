// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@anthropic-ai/sdk", async (load) => {
    const { default: Real } = await load<typeof import("@anthropic-ai/sdk")>();
    return {
        default: class extends Real {
            constructor() {
                super({ apiKey: "test" });
                Object.assign(this, { messages: { create } });
            }
        },
    };
});

const parts = [{ id: "a", type: "paragraph", text: "SECRET is the fastest lamp ever." }];
const finding = { partId: "a", words: "the fastest lamp ever", type: "legal", why: "may need proof.", suggestion: null };
const reply = (text: string, stopReason = "end_turn") => ({
    content: [{ type: "text", text }],
    stop_reason: stopReason,
    usage: {},
});

let visitor = 0;
let logs: ReturnType<typeof vi.spyOn>[];

async function review(body: string | FormData) {
    const { POST } = await import("./route");
    visitor++;
    return POST(
        new Request("http://localhost/api/review", {
            method: "POST",
            body,
            headers: { "x-forwarded-for": `visitor-${visitor}` },
        }),
    );
}
const goodBody = JSON.stringify({ kind: "newsroom", parts });

beforeEach(() => {
    create.mockReset();
    logs = [
        vi.spyOn(console, "log").mockImplementation(() => {}),
        vi.spyOn(console, "error").mockImplementation(() => {}),
    ];
});

afterEach(() => {
    expect(JSON.stringify(logs.map((log) => log.mock.calls))).not.toContain("SECRET");
    vi.restoreAllMocks();
});

it("asks for JSON in the schema and returns only checked findings", async () => {
    create.mockResolvedValue(reply(JSON.stringify({ findings: [finding, { ...finding, words: "not there" }] })));
    const response = await review(goodBody);
    expect(response.status).toBe(200);
    expect((await response.json()).findings).toMatchObject([{ words: "the fastest lamp ever" }]);
    expect(create.mock.calls[0][0].output_config.format.type).toBe("json_schema");
});

it.each([
    ["an answer it can't read", () => create.mockResolvedValue(reply("SECRET prose"))],
    ["a cut-off answer", () => create.mockResolvedValue(reply('{"findings":[]}', "max_tokens"))],
    ["a refusal", () => create.mockResolvedValue(reply("", "refusal"))],
    ["a failed request", () => create.mockRejectedValue(new Error("SECRET"))],
])("returns an error for %s", async (_, mock) => {
    mock();
    const response = await review(goodBody);
    expect(response.status).toBe(502);
    expect((await response.json()).error).toBeTruthy();
});

it("turns away bad and oversized requests without calling the AI", async () => {
    expect((await review("{}")).status).toBe(400);
    const long = [{ ...parts[0], text: "a".repeat(50_000) }];
    expect((await review(JSON.stringify({ kind: "newsroom", parts: long }))).status).toBe(413);
    expect(create).not.toHaveBeenCalled();
});

function cleanup(fields: Record<string, string>) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    form.append("files", new File(["SECRET price is $40"], "facts.txt"));
    return review(form);
}

it("checks a fresh draft against its brief and files, and lists the banned words to fix", async () => {
    create.mockResolvedValue(reply(JSON.stringify({ findings: [finding] })));
    const story = JSON.stringify({ kind: "newsroom", parts: [{ ...parts[0], text: "The best lamp." }] });
    const response = await cleanup({ kind: "newsroom", product: "Aura", detail: "SECRET", story });
    expect(response.status).toBe(200);
    const { system, messages } = create.mock.calls[0][0];
    const sent = messages[0].content.map(({ text }: { text: string }) => text).join("\n");
    expect(sent).toContain('<file name="facts.txt">\nSECRET price is $40');
    expect(sent).toContain("Product: Aura");
    expect(sent).toContain("<banned>\na: best\n</banned>");

    await review(goodBody);
    expect(create.mock.calls[1][0].system).toEqual(system);
});

it("turns away a draft check with no brief or no story", async () => {
    expect((await cleanup({ kind: "newsroom", detail: "", story: goodBody })).status).toBe(400);
    expect((await cleanup({ kind: "newsroom", product: "Aura", detail: "" })).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
});

it("turns away a brief over the limit without calling the AI, even with no Content-Length", async () => {
    const { POST } = await import("./route");
    const send = (detail: string) => {
        const form = new FormData();
        for (const [name, value] of Object.entries({ kind: "newsroom", product: "Aura", detail, story: goodBody })) {
            form.append(name, value);
        }
        visitor++;
        const request = new Request("http://localhost/api/review", {
            method: "POST",
            body: form,
            headers: { "x-forwarded-for": `visitor-${visitor}` },
        });
        expect(request.headers.get("content-length")).toBeNull();
        return POST(request);
    };
    const most = 50_000 - "Aura".length;

    expect((await send("a".repeat(most + 1))).status).toBe(413);
    expect((await send("a".repeat(3_000_000))).status).toBe(413);
    expect(create).not.toHaveBeenCalled();

    create.mockResolvedValue(reply(JSON.stringify({ findings: [finding] })));
    expect((await send("a".repeat(most))).status).toBe(200);
    expect(create).toHaveBeenCalledOnce();
});
