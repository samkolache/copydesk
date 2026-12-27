// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { maxBriefLength } from "@/lib/draft/readBrief";
import { POST } from "./route";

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

let visitor = 0;

function draft(product: string, detail: string) {
    const form = new FormData();
    for (const [name, value] of Object.entries({ kind: "newsroom", product, detail })) form.append(name, value);
    visitor++;
    const request = new Request("http://localhost/api/draft", {
        method: "POST",
        body: form,
        headers: { "x-forwarded-for": `visitor-${visitor}` },
    });
    expect(request.headers.get("content-length")).toBeNull();
    return POST(request);
}

beforeEach(() => {
    stream.mockReset().mockReturnValue({
        on: vi.fn(),
        abort: vi.fn(),
        finalMessage: async () => ({ stop_reason: "end_turn", usage: {} }),
    });
    vi.spyOn(console, "log").mockImplementation(() => {});
});

it("turns away a brief over the limit without calling the AI, even with no Content-Length", async () => {
    const response = await draft("Aura", "a".repeat(maxBriefLength - 3));
    expect(response.status).toBe(413);
    expect((await response.json()).error).toContain("This brief is too long. Shorten it to 50,000 characters");
    expect((await draft("a".repeat(maxBriefLength + 1), "")).status).toBe(413);
    expect(stream).not.toHaveBeenCalled();
});

it("writes a draft for a brief right at the limit", async () => {
    const response = await draft("Aura", "a".repeat(maxBriefLength - 4));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('"done"');
    expect(stream).toHaveBeenCalledOnce();
});
