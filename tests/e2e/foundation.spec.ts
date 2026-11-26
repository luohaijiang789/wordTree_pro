import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("production navigation, API readiness and three collection directions", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const health = await request.get("/api/v1/health/ready");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({
    status: "ok",
    database: "connected",
    migrations: "current",
  });
  expect(health.headers()["x-request-id"]).toBeTruthy();
  await page.goto("/");
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "让词汇慢慢生根",
  );
  await expect(page.getByRole("link", { name: "了解方向" })).toHaveCount(3);
  const nav = page.getByRole("navigation", { name: "主导航", exact: true });
  for (const [name, path, title] of [
    ["看图学英语", "/pictures", "看图学英语"],
    ["词根词缀", "/roots", "词根词缀学习"],
    ["概念与流程", "/concepts", "概念与流程"],
    ["学习首页", "/today", "每天一点，让词汇慢慢生根。"],
  ]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
  if (process.env.E2E_PROOF_DIRECTORY) {
    await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/today-desktop.png`,
      fullPage: true,
    });
  }
  for (const id of ["ielts", "toefl", "cs"]) {
    await page.goto(`/library/${id}`);
    await expect(
      page.getByRole("link", { name: "开始理解" }).first(),
    ).toBeVisible();
    await page.getByRole("link", { name: "全部学习方向" }).click();
    await expect(page).toHaveURL(/\/library$/);
  }
  await page.goto("/status");
  await expect(page.getByText("正常", { exact: true })).toHaveCount(3);
  const missing = await page.goto("/library/missing");
  expect(missing?.status()).toBe(404);
  await expect(
    page.getByRole("link", { name: "返回词库", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("phone navigation and responsive pages do not overflow", async ({
  page,
}) => {
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of [
      "/today",
      "/library",
      "/library/cs",
      "/review",
      "/notebook",
      "/workbench",
      "/status",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/today");
  if (process.env.E2E_PROOF_DIRECTORY) {
    await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/today-mobile.png`,
      fullPage: true,
    });
  }
  const nav = page.getByRole("navigation", { name: "手机导航" });
  await expect(nav.getByRole("link")).toHaveCount(5);
  await expect(nav.getByRole("link", { name: "应用", exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "看图", exact: true }).click();
  await expect(page).toHaveURL(/\/pictures$/);
  await expect(
    nav.getByRole("link", { name: "看图", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});
