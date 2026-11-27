import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const scenes = JSON.parse(
  readFileSync("data/editorial/pictures/scenes-v1.json", "utf8"),
).groups;
async function proof(page: import("@playwright/test").Page, name: string) {
  if (process.env.E2E_PROOF_DIRECTORY) {
    await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    });
  }
}
for (const fixture of scenes) {
  test(`generated picture scene: ${fixture.slug}`, async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const result = await request.get(
      `/api/v1/learning/lessons/${fixture.collection_id}/${fixture.slug}`,
    );
    expect(result.status()).toBe(200);
    const lesson = await result.json();
    expect(lesson.category).toBe("pictures");
    const asset = await request.get(lesson.diagram.image.path);
    expect(asset.status()).toBe(200);
    expect(
      createHash("sha256")
        .update(await asset.body())
        .digest("hex"),
    ).toBe(lesson.diagram.image.sha256);
    await page.goto(`/explore/${fixture.collection_id}/${fixture.slug}`);
    const workspace = page.getByRole("dialog");
    await expect(workspace.locator(".raster-scene")).toBeVisible();
    await expect
      .poll(() =>
        workspace
          .locator(".raster-scene")
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          ),
      )
      .toBe(true);
    expect(
      await workspace
        .locator(".raster-scene")
        .evaluate((img: HTMLImageElement) =>
          Math.abs(
            img.getBoundingClientRect().width /
              img.getBoundingClientRect().height -
              img.naturalWidth / img.naturalHeight,
          ),
        ),
    ).toBeLessThan(0.01);
    await expect(workspace.locator(".scene-label")).toHaveCount(
      fixture.senses.length,
    );
    const labels = workspace.locator(".scene-label");
    expect(
      await labels.evaluateAll((nodes) =>
        nodes.some((a, i) =>
          nodes.slice(i + 1).some((b) => {
            const x = a.getBoundingClientRect(),
              y = b.getBoundingClientRect();
            return (
              x.left < y.right &&
              x.right > y.left &&
              x.top < y.bottom &&
              x.bottom > y.top
            );
          }),
        ),
      ),
    ).toBe(false);
    await proof(page, fixture.slug);
    const target = fixture.senses.at(-1).word;
    await workspace
      .getByRole("button", { name: `选择 ${target}`, exact: true })
      .click();
    await expect(workspace.locator(".visual-word-detail h2")).toHaveText(
      target,
    );
    await workspace.getByText("主题说明", { exact: true }).click();
    await expect(workspace.locator(".visual-topic-note")).toContainText(
      "AI 生成插图",
    );
    await page.setViewportSize({ width: 390, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(workspace.locator(".visual-word-detail h2")).toHaveText(
      target,
    );
    await proof(page, fixture.slug + "-phone");
    expect(errors).toEqual([]);
  });
}
test("picture directory searches meanings and sends a selected scene into context practice", async ({
  page,
}) => {
  await page.goto("/pictures");
  await expect(page.locator(".lesson-card")).toHaveCount(11);
  await expect(page.locator(".lesson-cover .raster-scene")).toHaveCount(6);
  await proof(page, "picture-directory-generated");
  await page
    .getByRole("searchbox", { name: "搜索场景、物体或中文" })
    .fill("烧杯");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page.locator(".lesson-card")).toHaveCount(1);
  await expect(page.locator(".lesson-card")).toContainText("认识实验室");
  await page.getByRole("link", { name: "清除", exact: true }).click();
  await page
    .locator(".lesson-card")
    .filter({ hasText: "逛超市" })
    .getByRole("link", { name: "开始理解" })
    .click();
  await page.getByRole("link", { name: "练一练", exact: true }).click();
  await expect(page).toHaveURL(/\/practice\/ielts\/supermarket-scene/);
  await page.locator(".picture-word-bank").getByRole("button", { name: "trolley", exact: true }).click();
  await page.getByRole("button", { name: "位置 1，未填写", exact: true }).click();
  await expect(page.locator(".picture-feedback")).toContainText("配对正确");
  await page.goto("/practice/toefl/laboratory-scene?mode=contrast");
  await page.getByRole("radio", { name: "beaker", exact: true }).check();
  await page.getByRole("button", { name: "核对答案", exact: true }).click();
  await expect(page.locator(".practice-feedback")).toContainText("窄颈烧瓶");
  await proof(page, "laboratory-context-practice");
});
test("failed scene image keeps a visible fallback and working word navigation", async ({
  page,
}) => {
  await page.route("**/learning/scenes/supermarket-v1.webp", (route) =>
    route.abort(),
  );
  await page.goto("/explore/ielts/supermarket-scene");
  await expect(page.getByRole("status")).toContainText("插图暂时无法加载");
  await expect(page.locator(".scene-label")).toHaveCount(0);
  await page
    .locator(".visual-word-buttons")
    .getByRole("button", { name: "basket", exact: true })
    .click();
  await expect(page.locator(".visual-word-detail h2")).toHaveText("basket");
  await proof(page, "generated-scene-fallback");
});

test("a new distinction pack preserves the previous local round instead of overwriting it", async ({
  page,
  request,
}) => {
  const lesson = await (
    await request.get("/api/v1/learning/lessons/ielts/airport-map")
  ).json();
  const oldKey = `${lesson.id}:contrast:v1`,
    oldId = `${lesson.id}:contrast-01`;
  const old = {
    version: 1,
    key: oldKey,
    ids: [oldId],
    position: 0,
    entries: {
      [oldId]: {
        draft: "passport",
        hint: false,
        reference: false,
        first: { answer: "passport", outcome: "matched", assisted: false },
        latest: "matched",
        attempts: 1,
        feedback: true,
      },
    },
    updatedAt: new Date().toISOString(),
  };
  await page.goto("/practice");
  await page.evaluate(
    ({ key, value }) =>
      localStorage.setItem(
        "wordtree.practice.v1",
        JSON.stringify({ [key]: value }),
      ),
    { key: oldKey, value: old },
  );
  await page.goto("/practice/ielts/airport-map?mode=contrast");
  await expect(
    page.getByRole("radio", { name: "passport", exact: true }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "passport", exact: true }).check();
  const records = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("wordtree.practice.v1") || "{}"),
  );
  expect(records[oldKey]).toEqual(old);
  expect(Object.keys(records)).toContain(`${lesson.id}:contrast:v2`);
});
