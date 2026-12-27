import axe from "axe-core";
import { expect, test, type Page } from "@playwright/test";
import { expectNothingCutOff, finishDraft, mockApi, openDraft, region, sendDraft, streamDraft } from "./helpers";

type AxeWindow = Window & { axe: typeof axe };

async function tabTo(page: Page, name: RegExp | string) {
    const target = page.getByRole("button", { name, exact: typeof name === "string" });
    await expect(target).toBeEnabled();
    for (let presses = 0; presses < 40; presses++) {
        if (await target.evaluate((element) => element === document.activeElement)) return;
        await page.keyboard.press("Tab");
    }
    throw new Error(`Tab never reached ${name}`);
}

async function pressOn(page: Page, name: RegExp | string) {
    await tabTo(page, name);
    await page.keyboard.press("Enter");
}

async function sendStory(page: Page) {
    await pressOn(page, "Accept all");
    await expect(region(page)).toHaveText("Accepted.");
    await pressOn(page, /^Paragraph 2/);
    await expect(page.getByLabel("Review", { exact: true }).getByRole("heading", { level: 2 })).toBeFocused();

    await pressOn(page, "Rewrite with AI");
    await expect(region(page)).toContainText("Suggestion ready");
    await pressOn(page, "Reject");
    await expect(region(page)).toHaveText("Rejected.");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("They come in white and in black.");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: /^Paragraph 2/ })).toBeFocused();

    await pressOn(page, "Send");
    await expect(region(page)).toContainText("Sent.");
    await expect(page.getByText("Sent. Your story is ready to publish.")).toBeFocused();
}

async function expectNoAxeProblems(page: Page) {
    await page.evaluate(axe.source);
    const problems = await page.evaluate(async () => {
        const { violations } = await (window as unknown as AxeWindow).axe.run();
        return violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target }) => target) }));
    });
    expect(problems.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);
}

test("the whole flow works with only the keyboard", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    const story = page.getByRole("radio", { name: "Story" });
    for (let presses = 0; presses < 5; presses++) {
        await page.keyboard.press("Tab");
        if (await page.getByRole("radio", { name: "Newsroom post" }).evaluate((radio) => radio === document.activeElement)) break;
    }
    await page.keyboard.press("ArrowRight");
    await expect(story).toBeChecked();
    await page.keyboard.press("Tab");
    await page.keyboard.type("Northfold Buds");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Made for loud streets");
    await pressOn(page, "Write my draft");

    await expect(region(page)).toHaveText("AI is writing your draft.");
    await tabTo(page, "Stop");
    await streamDraft(page);
    await expect(page.getByRole("button", { name: "Stop" })).toBeFocused();
    await expect(region(page)).toHaveText("AI is writing your draft.");
    await expect(page.getByRole("article")).toHaveAttribute("aria-busy", "true");
    await sendDraft(page, { type: "done", stopReason: "end_turn" });
    await expect(region(page)).toContainText("Draft ready. 4 parts, 1 check.");
    await expect(page.getByRole("article")).toHaveAttribute("aria-busy", "false");
    await sendStory(page);
});

test("Stop is announced and keeps the draft", async ({ page }) => {
    await openDraft(page);
    await streamDraft(page);
    await pressOn(page, "Stop");
    await expect(region(page)).toHaveText("Stopped. Your draft so far is kept.");
    await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
});

test("Show me moves focus to the part", async ({ page }) => {
    await openDraft(page);
    await finishDraft(page);
    await pressOn(page, "Show me");
    await expect(page.getByRole("button", { name: /^Paragraph 2/ })).toBeFocused();
});

for (const width of [1280, 640, 320]) {
    test(`three screens have no serious axe problems and nothing cut off at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 720 });
        await page.goto("/");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoAxeProblems(page);
        await expectNothingCutOff(page);

        await openDraft(page);
        await finishDraft(page);
        await expectNoAxeProblems(page);
        await expectNothingCutOff(page);

        await sendStory(page);
        await expectNoAxeProblems(page);
        await expectNothingCutOff(page);
    });
}

test("reduced motion turns off transitions and animations", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDraft(page);
    await finishDraft(page);
    const moving = await page.evaluate(() =>
        Array.from(document.querySelectorAll("*")).filter((element) => {
            const { transitionDuration, animationName, scrollBehavior } = getComputedStyle(element);
            const slides = transitionDuration.split(",").some((duration) => parseFloat(duration) > 0);
            return slides || animationName !== "none" || scrollBehavior === "smooth";
        }).length,
    );
    expect(moving).toBe(0);
});
