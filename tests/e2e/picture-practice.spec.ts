import { test, expect, type Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const groups = [
  ...JSON.parse(readFileSync("data/editorial/learning-v9.json", "utf8")).groups,
  ...JSON.parse(readFileSync("data/editorial/pictures/scenes-v1.json", "utf8"))
    .groups,
].filter((g) =>
  [
    "body-map",
    "room-map",
    "mall-map",
    "kitchen-map",
    "airport-map",
    "supermarket-scene",
    "cafe-scene",
    "station-scene",
    "park-scene",
    "library-scene",
    "laboratory-scene",
  ].includes(g.slug),
);
const key = "wordtree.practice.v1";
async function proof(page: Page, name: string) {
  if (process.env.E2E_PROOF_DIRECTORY) {
    mkdirSync(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    });
  }
}
async function getLesson(
  request: import("@playwright/test").APIRequestContext,
  slug = "body-map",
  collection = "ielts",
) {
  const result = await request.get(
    `/api/v1/learning/lessons/${collection}/${slug}`,
  );
  expect(result.status()).toBe(200);
  return result.json();
}
for (const g of groups)
  test(`picture blank canvas and keyboard matching: ${g.slug}`, async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const lesson = await getLesson(request, g.slug, g.collection_id);
    await page.goto(`/practice/${g.collection_id}/${g.slug}`);
    const slots = page.locator(".picture-slot");
    await expect(slots).toHaveCount(lesson.diagram.nodes.length);
    await expect(slots.first()).toBeEnabled();
    expect(await slots.locator("strong").allTextContents()).toEqual(
      lesson.diagram.nodes.map(() => "____"),
    );
    expect(
      await slots.evaluateAll((nodes) =>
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
    const word = lesson.words.find(
      (w: any) => w.word === lesson.diagram.nodes[0].word,
    );
    const chip = page
      .locator(".picture-word-bank")
      .getByRole("button", { name: word.word, exact: true });
    const order = await page
      .locator(".picture-word")
      .first()
      .getAttribute("data-word-id");
    expect(order).not.toBeNull();
    const bank = await page
      .locator(".picture-word")
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-word-id")));
    expect(bank).not.toEqual(
      lesson.diagram.nodes.map(
        (n: any) => lesson.words.find((w: any) => w.word === n.word).id,
      ),
    );
    await chip.focus();
    await page.keyboard.press("Enter");
    await slots.first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".picture-feedback")).toContainText(
      word.example_en,
    );
    await expect(slots.first()).toHaveAttribute("data-state", "correct");
    await expect(chip).toBeDisabled();
    await proof(page, `${g.slug}-matching-desktop`);
    for (let i = 1; i < lesson.diagram.nodes.length; i++) {
      const next = lesson.words.find(
        (w: any) => w.word === lesson.diagram.nodes[i].word,
      );
      const nextChip = page
        .locator(".picture-word-bank")
        .getByRole("button", { name: next.word, exact: true });
      await nextChip.focus();
      await page.keyboard.press("Enter");
      await slots.nth(i).focus();
      await page.keyboard.press("Enter");
      await expect(slots.nth(i)).toHaveAttribute("data-state", "correct");
      await expect(page.locator(".picture-feedback")).toContainText(
        next.example_en,
      );
    }
    await expect(page.getByText("本图已完成", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await proof(page, `${g.slug}-matching-phone`);
    expect(errors).toEqual([]);
  });
test("real desktop drag gives relevant wrong/correct feedback and preserves first attempt on reload", async ({
  page,
  request,
}) => {
  const lesson = await getLesson(request);
  const first = lesson.words.find(
    (w: any) => w.word === lesson.diagram.nodes[0].word,
  );
  const wrong = lesson.words.find(
    (w: any) => w.word === lesson.diagram.nodes[1].word,
  );
  await page.goto("/practice/ielts/body-map?mode=picture");
  const slot = page.locator(".picture-slot").first();
  const chip = (word: string) =>
    page
      .locator(".picture-word-bank")
      .getByRole("button", { name: word, exact: true });
  await chip(wrong.word).dragTo(slot);
  await expect(page.locator(".picture-feedback")).toContainText("再试一次");
  await expect(page.locator(".picture-feedback")).toContainText(
    wrong.definition_zh,
  );
  await expect(page.locator(".picture-feedback")).toContainText(
    first.definition_zh,
  );
  await expect(chip(wrong.word)).toBeEnabled();
  await proof(page, "wrong-placement");
  await chip(first.word).dragTo(slot);
  await expect(page.locator(".picture-feedback")).toContainText(
    first.example_en,
  );
  await proof(page, "correct-placement");
  await page.reload();
  await expect(slot).toHaveAttribute("data-state", "correct");
  const record = (await page.evaluate(
    (k) => Object.values(JSON.parse(localStorage.getItem(k)!))[0],
    key,
  )) as any;
  expect(record.entries[first.id].first.outcome).toBe("unmatched");
  expect(record.entries[first.id].latest).toBe("matched");
  expect(record.entries[first.id].attempts).toBe(2);
  await page.getByRole("button", { name: "重新练习", exact: true }).click();
  await page.getByRole("button", { name: "确认重新开始", exact: true }).click();
  await expect(slot).toHaveAttribute("data-state", "blank");
});
test("Chinese hint, old records and other-tab conflict remain explicit", async ({
  page,
  request,
}) => {
  const lesson = await getLesson(request);
  await page.goto("/practice/ielts/body-map?mode=cloze");
  await page.getByRole("textbox", { name: "你的答案" }).fill("old draft");
  await page.goto("/practice/ielts/body-map?mode=picture");
  const slot = page.locator(".picture-slot").first();
  await slot.click();
  await page.getByRole("button", { name: "位置 1 的中文提示" }).click();
  const word = lesson.words.find(
    (w: any) => w.word === lesson.diagram.nodes[0].word,
  );
  await page
    .locator(".picture-word-bank")
    .getByRole("button", { name: word.word, exact: true })
    .click();
  await slot.click();
  const all = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!),
    key,
  );
  expect(all[`${lesson.id}:picture:v1`].entries[word.id].first.assisted).toBe(
    true,
  );
  expect(
    Object.values(all[`${lesson.id}:cloze:v1`].entries).map(
      (e: any) => e.draft,
    ),
  ).toContain("old draft");
  await page.evaluate(
    (k) => dispatchEvent(new StorageEvent("storage", { key: k })),
    key,
  );
  await expect(
    page.getByText("其他标签页已更新记录", { exact: false }),
  ).toBeVisible();
  await expect(
    page
      .locator(".picture-word")
      .filter({ hasText: lesson.diagram.nodes[1].word }),
  ).toBeDisabled();
});
test("failed image pauses practice and retry restores blank targets", async ({
  page,
}) => {
  await page.route("**/learning/scenes/supermarket-v1.webp", (route) =>
    route.abort(),
  );
  await page.goto("/practice/ielts/supermarket-scene");
  await expect(
    page.getByText("图片加载失败，已暂停作答", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".picture-slot")).toHaveCount(0);
  await expect(page.locator(".picture-word").first()).toBeDisabled();
  await page.unroute("**/learning/scenes/supermarket-v1.webp");
  await page.getByRole("button", { name: "重新加载图片" }).click();
  await expect(page.locator(".picture-slot")).toHaveCount(8);
  await expect(page.locator(".picture-word").first()).toBeEnabled();
});
test("real phone touch drag matches a word without requiring HTML drag support", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const lesson = await getLesson(request, "supermarket-scene");
  await page.goto("/practice/ielts/supermarket-scene");
  await page.getByRole("button", { name: "适应全图" }).click();
  const word = lesson.words.find(
    (w: any) => w.word === lesson.diagram.nodes[0].word,
  );
  const source = page
    .locator(".picture-word-bank")
    .getByRole("button", { name: word.word, exact: true });
  await source.scrollIntoViewIfNeeded();
  const a = await source.boundingBox();
  const b = await page.locator(".picture-slot").first().boundingBox();
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 1,
  });
  const start = { x: a!.x + a!.width / 2, y: a!.y + a!.height / 2 },
    end = { x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [start],
  });
  for (let i = 1; i <= 8; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: start.x + ((end.x - start.x) * i) / 8,
          y: start.y + ((end.y - start.y) * i) / 8,
        },
      ],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".picture-feedback")).toContainText("配对正确");
  await proof(page, "touch-placement-phone");
});
