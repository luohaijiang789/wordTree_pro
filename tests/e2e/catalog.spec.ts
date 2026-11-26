import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

test("raw catalog lazy opening, search, paging and provenance", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/library/cs");
  await expect(page.locator('section[aria-label="原始词表"]')).toHaveCount(0);
  await page.locator("summary").filter({ hasText: "原始词表查询" }).click();
  const raw = page.getByRole("region", { name: "原始词表" });
  await expect(raw.getByRole("status")).toContainText("56 条");
  const firstWord = await raw
    .getByRole("heading", { level: 3 })
    .first()
    .textContent();
  await page.getByRole("link", { name: "下一页", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(raw.getByRole("heading", { level: 3 }).first()).not.toHaveText(
    firstWord || "",
  );
  await page.getByLabel("单词或中文释义", { exact: true }).fill("port");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page).toHaveURL(/q=port/);
  await expect(
    raw.getByRole("heading", { name: "port", exact: true }),
  ).toBeVisible();
  await expect(
    raw.getByText("原始词表 · 尚未教学审核", { exact: true }),
  ).toBeVisible();
  await expect(raw).toContainText("WordTree 网络术语补充");
  await expect(raw).toContainText("端点");
  if (process.env.E2E_PROOF_DIRECTORY) {
    await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/catalog-search.png`,
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
});

test("raw catalog empty recovery and phone layout keep the word list available", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/library/cs?q=port");
  const raw = page.getByRole("region", { name: "原始词表" });
  await page
    .getByLabel("单词或中文释义", { exact: true })
    .fill("zz-no-match-zz");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(
    raw.getByText("没有找到匹配的词汇", { exact: true }),
  ).toBeVisible();
  await raw.getByRole("link", { name: "全部词表", exact: true }).click();
  await expect(raw.getByRole("status")).toContainText("56 条");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "搜索", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const groups = await request.get("/api/v1/catalog/collections/cs/groups");
  const collections = (
    await (await request.get("/api/v1/catalog/collections")).json()
  ).items;
  expect((await groups.json()).items).toHaveLength(
    collections.find((item: { id: string }) => item.id === "cs")
      .published_groups,
  );
  expect(errors).toEqual([]);
});

test("local editorial review board is clearly a draft with inspectable answers", async ({
  page,
}) => {
  await page.goto(
    pathToFileURL(path.resolve("output/phase-03/editorial-preview.html")).href,
  );
  await expect(page.getByText(/未发布草稿：三个主题、13 个义项/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(3);
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(13);
  await expect(page.getByRole("img")).toHaveCount(2);
  await page
    .locator("#cs details")
    .last()
    .getByText("查看参考答案与判分草稿", { exact: true })
    .click();
  await expect(page.locator("#cs details").last()).toContainText("port");
  if (process.env.E2E_PROOF_DIRECTORY) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/editorial-review.png`,
    });
    for (const id of ["ielts", "toefl", "cs"]) {
      await page.locator(`#${id} figure`).screenshot({
        path: `${process.env.E2E_PROOF_DIRECTORY}/diagram-${id}.png`,
      });
    }
  }
});
