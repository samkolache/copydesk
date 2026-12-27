import { expect, test, type Page } from "@playwright/test";
import { expectNothingCutOff, finishDraft, mockApi, openDraft, region, sendDraft, streamDraft } from "./helpers";

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

const sheet = (page: Page) => page.getByRole("dialog", { name: "Review" });
const checksBar = (page: Page) => page.getByRole("button", { name: /^Checks \(\d+\)$/ });
const paragraph = (page: Page) => page.getByRole("button", { name: /^Paragraph 2/ });

async function startFromForm(page: Page) {
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("radio", { name: "Story" }).check();
    await page.getByLabel("Product name").fill("Northfold Buds");
    await page.getByLabel("What is the story?").fill("Made for loud streets");
    await page.getByRole("button", { name: "Write my draft" }).click();
    await expect(region(page)).toHaveText("AI is writing your draft.");
}

async function fillInPrice(page: Page) {
    await paragraph(page).click();
    await page.getByLabel("Text", { exact: true }).fill("They come in white and in black.");
    await page.getByRole("button", { name: "Done" }).click();
    await expect(paragraph(page)).toBeFocused();
}

async function expectSent(page: Page) {
    await expect(page.getByText("Sent. Your story is ready to publish.")).toBeFocused();
    await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
}

async function expectBigTapTargets(page: Page) {
    const small = await page.evaluate(() =>
        Array.from(document.querySelectorAll("button, header a, input:not([hidden]), textarea"))
            .map((control) => (control.matches("input, textarea") ? (control.closest("label, [data-label]") ?? control) : control))
            .filter((control) => control.checkVisibility({ visibilityProperty: true }))
            .map((control) => ({ name: control.textContent, box: control.getBoundingClientRect() }))
            .filter(({ box }) => box.width < 44 || box.height < 44)
            .map(({ name, box }) => `${name}: ${box.width} x ${box.height}`),
    );
    expect(small).toEqual([]);
}

test.describe("on a phone", () => {
    test.use(phone);

    test("draft, accept and send", async ({ page }) => {
        await startFromForm(page);
        await streamDraft(page);
        await sendDraft(page, { type: "done", stopReason: "end_turn" });
        await expect(region(page)).toContainText("Draft ready.");
        await expect(sheet(page)).toHaveCount(0);

        await page.getByRole("button", { name: "Accept all" }).tap();
        await expect(checksBar(page)).toBeFocused();
        await fillInPrice(page);
        await page.getByRole("button", { name: "Send" }).tap();
        await expectSent(page);
        await expect(checksBar(page)).toHaveCount(0);
        const story = await page.getByRole("article").boundingBox();
        const summary = await page.getByRole("heading", { name: "Summary" }).boundingBox();
        expect(summary!.y).toBeGreaterThan(story!.y + story!.height);

        await page.getByRole("button", { name: "Back to editing" }).tap();
        await expect(checksBar(page)).toBeVisible();
        await expect(sheet(page)).toHaveCount(0);
    });

    test("selecting a part opens the sheet, and Done, Escape and tapping outside close it", async ({ page }) => {
        await openDraft(page);
        await finishDraft(page);
        const close = [
            () => page.getByRole("button", { name: "Done" }).tap(),
            () => page.keyboard.press("Escape"),
            () => page.touchscreen.tap(195, 40),
        ];
        for (const closeSheet of close) {
            await paragraph(page).tap();
            await expect(sheet(page)).toHaveAttribute("aria-modal", "true");
            await expect(sheet(page).getByRole("heading", { level: 2 })).toBeFocused();
            await closeSheet();
            await expect(sheet(page)).toHaveCount(0);
            await expect(paragraph(page)).toBeFocused();
        }
    });

    test("the bar opens the checks, keeps focus inside, and gets focus back", async ({ page }) => {
        await openDraft(page);
        await finishDraft(page);
        await checksBar(page).tap();
        await expect(sheet(page).getByRole("heading", { level: 2 })).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        for (let presses = 0; presses < 20; presses++) {
            expect(await sheet(page).evaluate((element) => element.contains(document.activeElement))).toBe(true);
            await page.keyboard.press("Tab");
        }
        await page.keyboard.press("Escape");
        await expect(checksBar(page)).toBeFocused();
    });

    test("Show me closes the sheet, and tapping the part opens it again", async ({ page }) => {
        await openDraft(page);
        await finishDraft(page);
        await checksBar(page).tap();
        await page.getByRole("button", { name: "Show me" }).tap();
        await expect(sheet(page)).toHaveCount(0);
        await expect(paragraph(page)).toBeFocused();
        await expect(paragraph(page)).toBeInViewport({ ratio: 1 });
        await paragraph(page).tap();
        await expect(sheet(page).getByRole("heading", { level: 2 })).toBeFocused();
    });

    test("a blocked Send opens the sheet on what needs fixing", async ({ page }) => {
        await openDraft(page);
        await finishDraft(page);
        await page.getByRole("button", { name: "Accept all" }).tap();
        await page.getByRole("button", { name: "Send" }).tap();
        await expect(sheet(page).getByText("Fix these before you send.")).toBeFocused();
        await expect(sheet(page).getByRole("button", { name: "Show me" })).toBeVisible();
    });

    test("the status and Stop stay in view while streaming", async ({ page }) => {
        await openDraft(page);
        for (let line = 0; line < 30; line++) {
            await sendDraft(page, { type: "text", text: `Line ${line} of a long draft that keeps going down the page.\n` });
        }
        await expect(page.getByText("Line 29")).toBeAttached();
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
        await expect(page.getByText("AI is creating your draft...")).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole("button", { name: "Stop" })).toBeInViewport({ ratio: 1 });
    });

    test("tap targets are at least 44px", async ({ page }) => {
        await page.goto("/");
        await page.locator("input[type=file]").setInputFiles({ name: "brief.txt", mimeType: "text/plain", buffer: Buffer.from("Facts") });
        await expect(page.getByRole("button", { name: "Remove brief.txt" })).toBeVisible();
        await expectBigTapTargets(page);
        await openDraft(page);
        await expectBigTapTargets(page);
        await finishDraft(page);
        await expectBigTapTargets(page);
        await checksBar(page).tap();
        await expectBigTapTargets(page);
        await sheet(page).getByRole("radio", { name: "Ask AI" }).check();
        await expectBigTapTargets(page);
        await page.keyboard.press("Escape");
        await paragraph(page).tap();
        await expectBigTapTargets(page);
    });
});

test.describe("on a desktop", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("draft, accept and send", async ({ page }) => {
        await startFromForm(page);
        await streamDraft(page);
        await sendDraft(page, { type: "done", stopReason: "end_turn" });
        await expect(region(page)).toContainText("Draft ready.");
        await expect(checksBar(page)).toHaveCount(0);

        await page.getByRole("button", { name: "Accept all" }).click();
        await paragraph(page).click();
        await expect(sheet(page)).toHaveCount(0);
        await expect(page.getByRole("complementary", { name: "Review" })).toBeInViewport();
        await page.getByRole("button", { name: "Done" }).click();
        await fillInPrice(page);
        await page.getByRole("button", { name: "Send" }).click();
        await expectSent(page);
    });
});

for (const width of [320, 390, 734, 735, 768, 1024, 1068, 1069, 1440]) {
    test(`nothing scrolls sideways at ${width}px`, async ({ page }, testInfo) => {
        async function check(name: string) {
            await expectNothingCutOff(page);
            await testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });
        }

        await page.setViewportSize({ width, height: 844 });
        await mockApi(page);
        await page.goto("/");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await check("start");

        await openDraft(page);
        await streamDraft(page);
        await check("streaming");
        await sendDraft(page, { type: "done", stopReason: "end_turn" });
        await expect(region(page)).toContainText("Draft ready.");
        await check("review");
        if (width < 735) {
            await checksBar(page).click();
            await check("checks");
            await page.keyboard.press("Escape");
        }
        await paragraph(page).click();
        await check("part");
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Accept all" }).click();
        await fillInPrice(page);
        await page.getByRole("button", { name: "Send" }).click();
        await expectSent(page);
        await check("sent");
    });
}
