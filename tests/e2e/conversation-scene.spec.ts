import { test, expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
async function shot(page: Page, name: string) {
  if (process.env.E2E_PROOF_DIRECTORY) {
    mkdirSync(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    });
  }
}
test("two local SVG characters speak in bubbles over the reused cafe scene", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  const stage = page.locator(".dialogue-stage");
  await expect(stage.locator(".scene-character")).toHaveCount(2);
  await expect(stage.locator("[data-slot=bubble]")).toHaveCount(2);
  for (const image of await stage.locator(".scene-character").all())
    expect(
      await image.evaluate(
        (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
      ),
    ).toBe(true);
  await expect(
    page.locator("article>.conversation-backdrop>img"),
  ).toHaveAttribute("src", "/learning/scenes/cafe-v1.webp");
  expect(
    await page
      .locator("article>.conversation-backdrop>img")
      .evaluate((el) => getComputedStyle(el).filter),
  ).toContain("blur(");
  await expect(stage).toContainText("Could I have a small coffee, please?");
  await shot(page, "cafe-scene-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "cafe-scene-phone");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  await expect(page.locator(".scene-compose .scene-character")).toBeVisible();
  await expect(page.locator(".scene-cue .scene-character")).toBeVisible();
  await page.getByLabel("你的英语回应").fill("Could I have a coffee to go?");
  await shot(page, "cafe-reply-phone");
});
test("role swap keeps character identities and moves the learner composer", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  const a = await page
      .locator(".dialogue-pair [data-role=a] img")
      .getAttribute("src"),
    b = await page
      .locator(".dialogue-pair [data-role=b] img")
      .getAttribute("src");
  await page.locator(".dialogue-settings>summary").click();
  await page.getByLabel("我来扮演", { exact: true }).selectOption("b");
  await page.locator(".dialogue-settings>summary").click();
  await expect(
    page.locator(".dialogue-pair [data-role=a] img"),
  ).toHaveAttribute("src", a!);
  await expect(
    page.locator(".dialogue-pair [data-role=b] img"),
  ).toHaveAttribute("src", b!);
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  await expect(page.locator(".scene-compose")).toHaveAttribute(
    "data-role",
    "b",
  );
  await expect(page.locator(".scene-cue .scene-message")).toHaveAttribute(
    "data-role",
    "a",
  );
});
test("changing the dialogue path resets the visible pair to its opening", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  await page.getByRole("button", { name: "下一段", exact: true }).click();
  await page.getByRole("button", { name: "下一段", exact: true }).click();
  await expect(page.locator(".dialogue-reader-heading")).toContainText(
    "第 3 / 4 段",
  );
  await page.locator(".dialogue-settings>summary").click();
  await page.getByLabel("对话路径", { exact: true }).selectOption("cup-change");
  await page.locator(".dialogue-settings>summary").click();
  await expect(page.locator(".dialogue-reader-heading")).toContainText(
    "第 1 / 4 段",
  );
  await expect(page.locator(".dialogue-pair")).toContainText(
    "I'd like a small coffee to go, with no sugar.",
  );
});
test("missing decorative images fall back without blocking practice", async ({
  page,
}) => {
  await page.route("**/learning/people/**", (r) => r.abort());
  await page.route("**/learning/scenes/cafe-v1.webp", (r) => r.abort());
  await page.goto("/concepts/cafe-order");
  await expect(
    page.locator(".dialogue-stage .scene-character-fallback"),
  ).toHaveCount(2);
  await expect(page.locator("article>.conversation-backdrop")).toHaveAttribute(
    "data-failed",
    "true",
  );
  await page.getByRole("button", { name: "下一段", exact: true }).click();
  await expect(page.locator(".dialogue-reader-heading")).toContainText(
    "第 2 / 4 段",
  );
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  await page.getByLabel("你的英语回应").fill("A coffee to go, please.");
  await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
  await expect(page.locator(".dialogue-feedback")).toContainText(
    "A coffee to go, please.",
  );
});
test("synthesised playback highlights the current speaker and stop clears it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).__utterances = [];
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        cancel() {},
        speak(u: any) {
          (window as any).__utterances.push(u);
        },
      },
    });
  });
  await page.goto("/concepts/cafe-order");
  await page.getByRole("button", { name: "听这一段", exact: true }).click();
  await expect(page.locator(".dialogue-pair [data-role=a]")).toHaveAttribute(
    "data-speaking",
    "true",
  );
  await page.evaluate(() => (window as any).__utterances[0].onend());
  await expect(page.locator(".dialogue-pair [data-role=b]")).toHaveAttribute(
    "data-speaking",
    "true",
  );
  await page.locator(".dialogue-audio-options>summary").click();
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await expect(page.locator(".dialogue-pair [data-speaking=true]")).toHaveCount(
    0,
  );
});
test("the shared picture companion uses the same cafe illustration", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  await page.getByRole("link", { name: /看图认词/ }).click();
  await expect(page).toHaveURL(/\/explore\/ielts\/cafe-scene$/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.locator('img[src="/learning/scenes/cafe-v1.webp"]').first(),
  ).toBeVisible();
});
