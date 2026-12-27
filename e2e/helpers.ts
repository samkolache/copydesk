import { expect, type Page } from "@playwright/test";

type DraftWindow = Window & { sendDraft: (event: object) => void };

const draft = [
    "# Meet Northfold Buds",
    ">> Small buds for a loud street",
    "They connect on their own when you open the case.",
    "They come in white and in black, for [[CONFIRM: price]].",
];

export async function mockApi(page: Page) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
            const hideNextDevButton = document.createElement("style");
            hideNextDevButton.textContent = "nextjs-portal { display: none; }";
            document.head.append(hideNextDevButton);
        });
        const realFetch = window.fetch.bind(window);
        window.fetch = async (input, init) => {
            if (input !== "/api/draft") return realFetch(input, init);
            const body = new ReadableStream<Uint8Array>({
                start(controller) {
                    init?.signal?.addEventListener("abort", () => controller.error(init.signal?.reason));
                    (window as unknown as DraftWindow).sendDraft = (event) => {
                        controller.enqueue(new TextEncoder().encode(`${JSON.stringify(event)}\n`));
                    };
                },
            });
            return new Response(body);
        };
    });
    await page.route("**/api/review", (route) => route.fulfill({ json: { findings: [] } }));
    const lines = [{ type: "text", text: "They come in white and black." }, { type: "done", stopReason: "end_turn" }];
    await page.route("**/api/rewrite", (route) =>
        route.fulfill({ body: lines.map((line) => `${JSON.stringify(line)}\n`).join("") }),
    );
}

export const sendDraft = (page: Page, event: object) =>
    page.evaluate((sent) => (window as unknown as DraftWindow).sendDraft(sent), event);

export const region = (page: Page) => page.locator("main [role=status]");

export async function openDraft(page: Page) {
    await mockApi(page);
    await page.goto("/draft?kind=story&product=Northfold+Buds&detail=Made+for+loud+streets");
    await expect(region(page)).toHaveText("AI is writing your draft.");
}

export async function streamDraft(page: Page) {
    for (const line of draft) await sendDraft(page, { type: "text", text: `${line}\n` });
    await expect(page.getByRole("article").getByText("[price]")).toBeVisible();
}

export async function finishDraft(page: Page) {
    await streamDraft(page);
    await sendDraft(page, { type: "done", stopReason: "end_turn" });
    await expect(region(page)).toContainText("Draft ready. 4 parts, 1 check.");
}

export async function expectNothingCutOff(page: Page) {
    const cutOff = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const outside = Array.from(document.querySelectorAll("main :not([role=status] *), header *")).filter((element) => {
            const { left, right, width: size } = element.getBoundingClientRect();
            const clipsText = getComputedStyle(element).overflowX !== "visible" && element.scrollWidth > element.clientWidth + 1;
            return size > 1 && (left < -1 || right > width + 1 || clipsText);
        });
        return { scrolls: document.documentElement.scrollWidth > width, outside: outside.map((element) => element.outerHTML.slice(0, 120)) };
    });
    expect(cutOff).toEqual({ scrolls: false, outside: [] });
}
