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

async function review(body: string) {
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
