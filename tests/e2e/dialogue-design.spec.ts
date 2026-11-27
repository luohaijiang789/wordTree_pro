import { test, expect, type Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const pack = JSON.parse(
  readFileSync("data/editorial/daily/conversations-v1.json", "utf8"),
);
async function proof(page: Page, name: string) {
  if (process.env.E2E_PROOF_DIRECTORY) {
    mkdirSync(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    });
  }
}
for (const width of [1440, 390, 320])
  test(`focused lesson shows learning content in first viewport: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await page.goto("/concepts/cafe-order");
    await expect(page.locator(".dialogue-pair")).toBeVisible();
    await expect(page.locator(".dialogue-line")).toHaveCount(2);
    const pair = await page.locator(".dialogue-pair").boundingBox();
    const readingWidth=(await page.locator('.dialogue-reader').boundingBox())!.width;
    // Assert the user-facing requirement, independent of a fixed desktop pixel grid.
    const viewportHeight=await page.evaluate(()=>innerHeight);
    expect(pair!.y).toBeLessThan(viewportHeight/2);
    expect(pair!.y + pair!.height).toBeLessThan(width === 1440 ? 1000 : 844);
    await expect(
      page.locator(".desktop-sidebar,.mobile-nav,.topbar"),
    ).toHaveCount(0);
    await expect(page.locator(".dialogue-settings")).not.toHaveAttribute(
      "open",
      "",
    );
    await expect(page.locator(".dialogue-transcript")).not.toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if(process.env.E2E_PROOF_DIRECTORY){const fs=await import('node:fs');fs.mkdirSync(process.env.E2E_PROOF_DIRECTORY,{recursive:true});fs.writeFileSync(`${process.env.E2E_PROOF_DIRECTORY}/layout-${width}.json`,JSON.stringify({width,viewportHeight,pair,firstHalf:pair!.y<viewportHeight/2,fullyVisible:pair!.y+pair!.height<viewportHeight},null,2)+'\n');}
    await proof(page, `lesson-${width}`);
    await page.getByRole("tab", { name: "2 角色练习" }).click();
    await expect(page.getByLabel("你的英语回应")).toBeVisible();
    expect(Math.abs((await page.locator('.dialogue-practice').boundingBox())!.width-readingWidth)).toBeLessThanOrEqual(1);
    const input = await page.getByLabel("你的英语回应").boundingBox();
    expect(input!.y + input!.height).toBeLessThan(width === 1440 ? 1000 : 844);
    await proof(page, `practice-${width}`);
  });
test("guided reading advances through original exchanges into learner output", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  const course = pack.courses.find((c: any) => c.id === "cafe-order"),
    turns = course.paths[0].turns;
  for (let i = 0; i < 4; i++) {
    await expect(page.locator(".dialogue-reader-heading")).toContainText(
      `第 ${i + 1} / 4 段`,
    );
    for (const t of turns.slice(i * 2, i * 2 + 2))
      await expect(page.locator(".dialogue-pair")).toContainText(
        t.line.en.replace("{size}", "small").replace("{drink}", "coffee"),
      );
    if (i < 3)
      await page.getByRole("button", { name: "下一段", exact: true }).click();
  }
  await page.getByRole("button", { name: "我来接话", exact: true }).click();
  await expect(page.getByRole("tab", { name: "2 角色练习" })).toHaveAttribute(
    "data-state",
    "active",
  );
  for (let i = 0; i < 4; i++) {
    await page.getByLabel("你的英语回应").fill(`My first reply ${i}.`);
    await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
    if (i < 3)
      await page
        .getByRole("button", { name: "下一次回应", exact: true })
        .click();
  }
  await page.getByRole("button", { name: "换个条件，自己表达" }).click();
  await expect(page.getByRole("tab", { name: "3 换条件表达" })).toHaveAttribute(
    "data-state",
    "active",
  );
  await expect(page.getByLabel("你的新表达")).toBeVisible();
});
test("settings and references can be opened with the keyboard without covering the lesson", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  const summary = page.locator(".dialogue-settings>summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("对话路径", { exact: true }).selectOption("cup-change");
  await summary.click();
  await expect(page.locator(".dialogue-task")).toContainText("替代杯型");
  await page.getByText("完整对话 · 8 轮", { exact: true }).click();
  await expect(page.locator(".dialogue-turn")).toHaveCount(8);
  await expect(page.locator(".dialogue-transcript")).toBeVisible();
  await page.getByText("表达锦囊 · 5 句", { exact: true }).click();
  await expect(page.locator(".dialogue-phrasebank")).toBeVisible();
  await proof(page, "references-desktop");
});
test("scene directory has a clear start action and retains all courses", async ({
  page,
}) => {
  await page.goto("/concepts");
  await expect(page.locator(".daily-card")).toHaveCount(12);
  await expect(
    page.locator(".daily-start").getByRole("link", { name: "开始这一课" }),
  ).toBeInViewport();
  await proof(page, "directory-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await proof(page, "directory-phone");
  await page
    .locator(".daily-start")
    .getByRole("link", { name: "开始这一课" })
    .click();
  await expect(page.locator(".dialogue-pair")).toBeVisible();
});
