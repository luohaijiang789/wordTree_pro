import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const key = "wordtree.practice.v1";
async function proof(page: import("@playwright/test").Page, name: string) {
  if (process.env.E2E_PROOF_DIRECTORY) {
    await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    });
  }
}
async function stored(page: import("@playwright/test").Page) {
  return page.evaluate(
    (k) =>
      Object.values(JSON.parse(localStorage.getItem(k) || "{}")) as {
        entries: Record<
          string,
          {
            first: { answer: string; outcome: string; assisted: boolean };
            latest: string;
            attempts: number;
          }
        >;
      }[],
    key,
  );
}
test("fourth module is reachable from desktop, home and phone navigation", async ({
  page,
}) => {
  await page.goto("/practice");
  await expect(
    page.getByRole("heading", { name: "让理解，变成自己的表达。" }),
  ).toBeVisible();
  await expect(
    page.locator(".desktop-sidebar").getByRole("link", { name: "语境应用" }),
  ).toBeVisible();
  await expect(
    page.locator('.practice-course-grid [data-slot="card"]'),
  ).not.toHaveCount(0);
  await proof(page, "practice-directory");
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(
    page
      .getByRole("navigation", { name: "手机导航" })
      .getByRole("link", { name: "应用", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await proof(page, "practice-directory-phone");
  await page.goto("/today");
  await expect(
    page
      .locator(".method-grid")
      .getByRole("link")
      .filter({ hasText: "语境应用" }),
  ).toBeVisible();
});
test("wrong first answer, retry and refresh retain separate first-attempt evidence", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/practice/ielts/body-map?mode=cloze");
  const answer = page.getByRole("textbox", { name: "你的答案" });
  await answer.fill("elbow");
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "暂未匹配本课参考词" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "再试一次", exact: true }).click();
  await answer.fill(" HEAD. ");
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "与本课参考词匹配" }),
  ).toBeVisible();
  await expect(page.locator(".practice-first-result")).toContainText("elbow");
  await page.reload();
  await expect(page.locator(".practice-first-result")).toContainText("elbow");
  const sessions = await stored(page),
    entry = Object.values(sessions[0].entries)[0];
  expect(entry.first.outcome).toBe("unmatched");
  expect(entry.latest).toBe("matched");
  expect(entry.attempts).toBe(2);
  await proof(page, "practice-retry-preserves-first");
  expect(errors).toEqual([]);
});
test("hints and direct reference are not independent successes", async ({
  page,
}) => {
  await page.goto("/practice/ielts/body-map?mode=cloze");
  await page.getByRole("button", { name: "需要提示", exact: true }).click();
  await page.getByRole("textbox", { name: "你的答案" }).fill("head");
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  let entries = Object.values((await stored(page))[0].entries);
  expect(entries[0].first.assisted).toBe(true);
  await page.getByRole("button", { name: "下一题", exact: true }).click();
  await page.getByRole("button", { name: "直接看参考", exact: true }).click();
  entries = Object.values((await stored(page))[0].entries);
  expect(entries[1].first.outcome).toBe("revealed");
  expect(entries[1].attempts).toBe(0);
});
test("context distinctions explain options and complete without inventing mastery", async ({
  page,
}) => {
  await page.goto("/practice/ielts/airport-map?mode=contrast");
  await page.getByRole("radio", { name: "passport", exact: true }).check();
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  await expect(page.locator(".practice-feedback")).toContainText("旅行证件");
  await page.getByRole("button", { name: "下一题", exact: true }).click();
  await page.getByRole("radio", { name: "runway", exact: true }).check();
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  await page.getByRole("button", { name: "查看本轮记录" }).click();
  await expect(page.locator(".practice-complete")).toContainText(
    "首次无提示匹配 2 题",
  );
  await proof(page, "practice-contrast-complete");
});
test("open expression is self comparison rather than automated grading", async ({
  page,
}) => {
  await page.goto("/practice/ielts/body-map?mode=expression");
  await page
    .getByRole("textbox", { name: "你的英语句子" })
    .fill("She turned her head.");
  await page.getByRole("button", { name: "对照参考表达", exact: true }).click();
  await expect(page.locator(".practice-feedback")).toContainText("不自动判断");
  await page.getByRole("button", { name: "我已对照参考表达" }).click();
  await expect(
    page.getByRole("heading", { name: "已完成自主对照" }),
  ).toBeVisible();
  expect(Object.values((await stored(page))[0].entries)[0].first.outcome).toBe(
    "self",
  );
  await proof(page, "practice-expression-self-check");
});
test("corrupt records can be cleared explicitly without touching courses", async ({
  page,
}) => {
  await page.goto("/practice");
  await page.evaluate((k) => localStorage.setItem(k, "{broken"), key);
  await page.reload();
  await expect(page.getByRole("status")).toContainText("不可读取");
  await page.getByRole("button", { name: "清除本机记录" }).click();
  await page.getByRole("button", { name: "确认清除" }).click();
  await expect(page.getByRole("status")).toContainText("已清除");
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
  await expect(page.locator(".practice-course-grid")).toBeVisible();
});
test("unavailable storage stays usable and reports memory-only recording", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException("blocked", "SecurityError");
    };
  });
  await page.goto("/practice/ielts/body-map?mode=cloze");
  await expect(page.getByText("仅本页保留", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "你的答案" }).fill("head");
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "与本课参考词匹配" }),
  ).toBeVisible();
});
test("cross-tab updates stop stale edits from overwriting local evidence", async ({
  page,
  context,
}) => {
  await page.goto("/practice/ielts/body-map?mode=cloze");
  await page.getByRole("textbox", { name: "你的答案" }).fill("head");
  const second = await context.newPage();
  await second.goto("/practice/ielts/body-map?mode=cloze");
  await expect(second.getByRole("textbox", { name: "你的答案" })).toHaveValue(
    "head",
  );
  await second.getByRole("textbox", { name: "你的答案" }).fill("neck");
  await expect(page.getByText(/另一个标签页更新/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "核对答案", exact: true }),
  ).toBeDisabled();
  await second.close();
});
