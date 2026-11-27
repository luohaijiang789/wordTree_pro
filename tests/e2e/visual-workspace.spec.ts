import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

async function capture(page: import("@playwright/test").Page, name: string) {
  if (!process.env.E2E_PROOF_DIRECTORY) return;
  await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
  await page.screenshot({
    path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
  });
}

test("legacy picture lessons retain the full-page scene workspace", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const { items } = await (
    await request.get("/api/v1/learning/lessons")
  ).json();
  for (const lesson of items.filter(
    (item: { category: string; image?: unknown }) =>
      item.category === "pictures" && !item.image,
  )) {
    await page.goto(`/explore/${lesson.collection_id}/${lesson.slug}`);
    const workspace = page.getByRole("dialog");
    await expect(workspace.getByRole("heading", { level: 1 })).toHaveText(
      lesson.title,
    );
    expect(
      await workspace.evaluate((element) => {
        const r = element.getBoundingClientRect();
        return (
          r.x === 0 &&
          r.y === 0 &&
          Math.abs(r.width - innerWidth) < 1 &&
          Math.abs(r.height - innerHeight) < 1
        );
      }),
    ).toBe(true);
    const canvas = workspace.locator(".visual-workspace-canvas");
    const bounds = (await canvas.boundingBox())!;
    expect(bounds.width).toBeGreaterThan(1300);
    expect(bounds.height).toBeGreaterThan(800);
    expect(bounds.y).toBeLessThan(100);
    await expect(workspace.locator(".visual-word-detail")).toHaveCount(0);
    const nodes = workspace.locator(
      'button[aria-label^="选择 "], g[data-word-index]',
    );
    await expect(nodes).toHaveCount(lesson.word_count, { timeout: 15000 });
    await expect(
      page.locator(".picture-scroll,.mermaid-map,.comparison-grid"),
    ).toHaveCount(1);
    await expect(workspace.locator(".map-legend")).toHaveCount(0);
    if (lesson.diagram_kind === "flow") {
      for (const node of await nodes.all())
        await expect(node.locator("br")).toHaveCount(1);
    }
    if (lesson.diagram_kind !== "table") {
      await workspace
        .getByRole("button", { name: "适应全图", exact: true })
        .click();
    }
    await capture(page, `full-page-${lesson.slug}`);
  }
  expect(errors).toEqual([]);
});

test("picture search, complete details, zoom, recall and return keep learning usable", async ({
  page,
}) => {
  await page.goto("/pictures");
  await page
    .locator(".lesson-card")
    .filter({ hasText: "走进机场" })
    .getByRole("link", { name: "开始理解" })
    .click();
  const workspace = page.getByRole("dialog");
  const search = workspace.getByRole("searchbox", { name: "查找本课单词" });
  await search.fill("登机");
  await workspace
    .locator(".visual-word-buttons")
    .getByRole("button", { name: "gate", exact: true })
    .click();
  const detail = workspace.getByRole("complementary", { name: "词条解释" });
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("gate");
  await expect(detail.locator(".phonetic")).not.toBeEmpty();
  await expect(detail.locator(".syllables")).toBeVisible();
  await detail.getByText("来源与发音说明", { exact: true }).click();
  await expect(detail.locator(".source-details a").first()).toBeVisible();
  await capture(page, "airport-full-detail");
  await workspace
    .getByRole("button", { name: "遮住中文", exact: true })
    .click();
  await expect(
    workspace
      .getByRole("button", { name: "选择 gate", exact: true })
      .locator("span"),
  ).toHaveCount(0);
  await workspace
    .getByRole("button", { name: "显示中文", exact: true })
    .click();
  await search.fill("zzznomatch");
  await expect(workspace.getByRole("status")).toHaveText("没有匹配的单词");
  await search.fill("");
  await workspace.getByRole("button", { name: "放大场景" }).click();
  await workspace
    .getByRole("button", { name: "适应全图", exact: true })
    .click();
  await workspace
    .getByRole("button", { name: "遮挡回想", exact: true })
    .click();
  await expect(workspace.locator(".picture-scroll")).toHaveCount(0);
  await workspace.getByRole("button", { name: "揭晓参考词" }).click();
  await expect(workspace.locator(".recall-answer h3")).toHaveText("gate");
  await workspace
    .getByRole("button", { name: "回到图解", exact: true })
    .last()
    .click();
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("gate");
  await workspace
    .getByRole("button", { name: "词条说明", exact: true })
    .click();
  await expect(detail).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/pictures$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("concept cases retain keyboard glossary selection and comparison meanings", async ({
  page,
}) => {
  await page.goto("/explore/cs/http-messages");
  const workspace = page.getByRole("dialog");
  const glossary = workspace.locator(".concept-glossary");
  const port = glossary.getByRole("button", { name: "选择 port", exact: true });
  await port.focus();
  await page.keyboard.press("Enter");
  await expect(glossary.locator("h2")).toHaveText("port");
  await glossary.getByText("内容依据与说明", { exact: true }).click();
  await expect(glossary.locator("details")).toContainText("端口不是消息步骤");
  await capture(page, "http-case-detail");
  await workspace.getByRole("link", { name: "返回目录", exact: true }).click();
  await expect(page).toHaveURL(/\/concepts\?track=academic$/);
  await page.goto("/explore/ielts/resource-actions");
  await glossary
    .getByRole("button", { name: "选择 reuse", exact: true })
    .click();
  await expect(glossary.locator("h2")).toHaveText("reuse");
  await workspace.getByRole("tab", { name: "关系对照", exact: true }).click();
  await expect(workspace.locator(".concept-contrast-grid")).toContainText(
    "Reuse keeps the item in use",
  );
  await capture(page, "resource-comparison-case");
});
