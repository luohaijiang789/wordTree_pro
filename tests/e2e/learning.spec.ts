import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

async function proof(page: import("@playwright/test").Page, name: string) {
  if (!process.env.E2E_PROOF_DIRECTORY) return;
  await mkdir(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    scrollTo(0, 0);
  });
  await page.screenshot({
    path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    fullPage: !(await page.getByRole("dialog").isVisible()),
  });
}

test("three learning modules and multiple picture scenes are available without login", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const published = (
    await (await request.get("/api/v1/learning/lessons")).json()
  ).items;
  for (const route of ["pictures", "roots", "concepts"]) {
    const total = published.filter(
      (item: { category: string }) => item.category === route,
    ).length;
    const count = route === "roots" ? Math.min(total, 12) : total;
    await page.goto(`/${route}`);
    await expect(page.getByRole("link", { name: "开始理解" })).toHaveCount(
      count,
    );
  }
  for (const [slug, word] of [
    ["body-map", "wrist"],
    ["room-map", "window"],
    ["mall-map", "escalator"],
  ]) {
    await page.goto(`/explore/ielts/${slug}`);
    const label = page.getByRole("button", {
      name: `选择 ${word}`,
      exact: true,
    });
    await label.click();
    await expect(page.locator(".word-detail h2")).toHaveText(word);
    await expect(label).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "遮住中文", exact: true }).click();
    await expect(label.locator("span")).toHaveCount(0);
    await page.getByRole("button", { name: "显示中文", exact: true }).click();
    await proof(page, slug);
  }
  expect(errors).toEqual([]);
});

test("actual Mermaid root map, word detail, keyboard selection and recall", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/explore/ielts/act-family");
  const map = page.locator(".mermaid-map");
  await expect(map.locator("g.node")).toHaveCount(12, { timeout: 15000 });
  const reaction = map.getByRole("button", {
    name: "选择 reaction",
    exact: true,
  });
  const actor = map.getByRole("button", { name: "选择 actor", exact: true });
  await expect(actor.locator("br")).toHaveCount(1);
  await expect(actor.locator("strong")).toHaveText("actor");
  await expect(actor).toContainText("n. 演员");
  await expect(actor).not.toContainText("/");
  await expect(actor).not.toContainText(" · ");
  expect(
    await map.locator("g[data-word-index] foreignObject").evaluateAll((nodes) =>
      nodes.every((node) => {
        const label = node.querySelector(".nodeLabel")!;
        return (
          node.getBoundingClientRect().height <=
          Number.parseFloat(getComputedStyle(label).lineHeight) * 2 + 1
        );
      }),
    ),
  ).toBe(true);
  await reaction.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".word-detail h2")).toHaveText("reaction");
  await expect(reaction).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".word-detail")).toContainText("记忆联想");
  await expect(
    page.getByRole("heading", { name: "这些词从哪里来？" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "沿构词路径查看 react", exact: true })
    .click();
  await expect(page.locator(".word-detail h2")).toHaveText("react");
  await page
    .getByRole("button", { name: "沿构词路径查看 reaction", exact: true })
    .click();
  await page.getByRole("button", { name: "适应全图", exact: true }).click();
  await page.getByRole("button", { name: "放大导图", exact: true }).click();
  await page.getByRole("button", { name: "恢复导图大小", exact: true }).click();
  await page.getByRole("button", { name: "遮住中文", exact: true }).click();
  await expect(
    map.getByRole("button", { name: "选择 reaction", exact: true }),
  ).not.toContainText("反应");
  await expect(
    map.getByRole("button", { name: "选择 reaction", exact: true }),
  ).toContainText("n.");
  await page.getByRole("button", { name: "显示中文", exact: true }).click();
  await expect(
    map.getByRole("button", { name: "选择 reaction", exact: true }),
  ).toContainText("反应");
  await expect(
    map.getByRole("button", { name: "选择 reaction", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await proof(page, "act-family");
  await page.getByRole("button", { name: "遮挡回想", exact: true }).click();
  await expect(map).toHaveCount(0);
  await expect(page.locator(".word-detail")).toHaveCount(0);
  await expect(page.locator(".recall-answer")).toHaveCount(0);
  await page.getByRole("button", { name: "需要中文提示", exact: true }).click();
  await expect(page.locator(".recall-hint")).toBeVisible();
  await page.getByRole("button", { name: "揭晓参考词", exact: true }).click();
  await expect(page.locator(".recall-answer h3")).toHaveText("reaction");
  await page.getByRole("button", { name: "下一个词", exact: true }).click();
  await expect(page.locator(".recall-answer")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("flow diagrams and responsive study pages, including genuine 404", async ({
  page,
}) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of [
      "/pictures",
      "/roots",
      "/explore/ielts/body-map",
      "/explore/ielts/room-map",
      "/explore/ielts/act-family",
      "/explore/cs/http-messages",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (path.includes("act-family") || path.includes("http-messages")) {
        await expect(page.locator(".mermaid-map g.node").first()).toBeVisible({
          timeout: 15000,
        });
        await page
          .getByRole("button", { name: "适应全图", exact: true })
          .click();
        await expect
          .poll(async () =>
            page.locator(".map-viewport").evaluate((element) => {
              const drawing =
                element.firstElementChild!.getBoundingClientRect();
              return (
                drawing.width <= element.clientWidth + 1 &&
                drawing.height <= element.clientHeight + 1
              );
            }),
          )
          .toBe(true);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    if (width === 390) await proof(page, "http-mobile");
  }
  const response = await page.goto("/explore/ielts/missing");
  expect(response?.status()).toBe(404);
});

test("affix tree has explicit rules and remains selectable", async ({
  page,
}) => {
  await page.goto("/explore/ielts/re-prefix");
  await expect(page.locator(".mermaid-map g.node")).toHaveCount(13, {
    timeout: 15000,
  });
  await expect(page.locator(".mermaid-map .cluster")).toHaveCount(0);
  await expect(page.locator(".mermaid-map path[data-edge='true']")).toHaveCount(
    12,
  );
  await expect(page.locator(".mermaid-map g.node")).toHaveCount(13);
  await page
    .locator(".mermaid-map")
    .getByRole("button", { name: "选择 reconnect", exact: true })
    .click();
  await expect(page.locator(".word-detail h2")).toHaveText("reconnect");
  await page.getByRole("button", { name: "适应全图", exact: true }).click();
  await proof(page, "re-prefix-rules");
});

test("kitchen picture, checked pronunciation and cloze recall form a usable lesson", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/explore/ielts/kitchen-map");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "走进厨房：烹饪与收纳",
  );
  const labels = page.locator(".picture-scroll .scene-label");
  await expect(labels).toHaveCount(10);
  await labels.getByText("cupboard", { exact: true }).click();
  await expect(page.locator(".word-detail h2")).toHaveText("cupboard");
  await expect(page.locator(".word-detail")).toContainText("ˈkʌb.əd");
  await page.getByText("来源与发音说明", { exact: true }).click();
  await expect(page.locator(".source-details")).toContainText("Cambridge");
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect
      .poll(() =>
        page.locator(".picture-scroll").evaluate((panel) => {
          const active = panel
            .querySelector('button[aria-pressed="true"]')!
            .getBoundingClientRect();
          const area = panel.getBoundingClientRect();
          return active.left >= area.left && active.right <= area.right;
        }),
      )
      .toBe(true);
  }
  const overlap = await labels.evaluateAll((nodes) =>
    nodes.some((node, i) =>
      nodes.slice(i + 1).some((other) => {
        const a = node.getBoundingClientRect(),
          b = other.getBoundingClientRect();
        return (
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top
        );
      }),
    ),
  );
  expect(overlap).toBe(false);
  await proof(page, "kitchen-desktop");
  await page.setViewportSize({ width: 390, height: 1000 });
  await proof(page, "kitchen-mobile");
  await page.getByRole("button", { name: "遮挡回想", exact: true }).click();
  await expect(page.locator(".picture-scroll")).toHaveCount(0);
  await expect(page.locator(".recall-prompt")).not.toContainText("cupboard");
  await page.getByRole("button", { name: "揭晓参考词", exact: true }).click();
  await expect(page.locator(".recall-answer h3")).toHaveText("cupboard");
  const publishedLessons = (
    await (await request.get("/api/v1/learning/lessons")).json()
  ).items;
  const collections = (
    await (await request.get("/api/v1/catalog/collections")).json()
  ).items;
  expect(
    Object.fromEntries(
      collections.map((c: { id: string; published_groups: number }) => [
        c.id,
        c.published_groups,
      ]),
    ),
  ).toEqual(
    Object.fromEntries(
      ["ielts", "toefl", "cs"].map((id) => [
        id,
        publishedLessons.filter(
          (item: { collection_id: string }) => item.collection_id === id,
        ).length,
      ]),
    ),
  );
  expect(errors).toEqual([]);
});

test("airport scene keeps objects, travel documents and ground areas distinct", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/explore/ielts/airport-map");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "走进机场：从行李到登机口",
  );
  await expect(page.locator('svg[data-scene="airport"]')).toHaveCount(1);
  await expect(page.locator(".scene-label")).toHaveCount(12);
  await page.getByRole("button", { name: "选择 runway", exact: true }).click();
  await expect(page.locator(".word-detail")).toContainText("停机坪");
  await page.setViewportSize({ width: 390, height: 1000 });
  await page
    .locator(".word-selector")
    .getByRole("button", { name: "ticket", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".word-detail h2")).toHaveText("ticket");
  await expect(page.locator(".word-detail")).toContainText("boarding pass");
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        page.locator(".picture-scroll").evaluate((panel) => {
          const a = panel
              .querySelector('button[aria-pressed="true"]')!
              .getBoundingClientRect(),
            b = panel.getBoundingClientRect();
          return a.left >= b.left && a.right <= b.right;
        }),
      )
      .toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(
    await page.locator(".scene-label").evaluateAll((nodes) =>
      nodes.some((n, i) =>
        nodes.slice(i + 1).some((m) => {
          const a = n.getBoundingClientRect(),
            b = m.getBoundingClientRect();
          return (
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top
          );
        }),
      ),
    ),
  ).toBe(false);
  await proof(page, "airport-desktop");
  await page.setViewportSize({ width: 390, height: 1000 });
  await proof(page, "airport-mobile");
  await page.getByRole("button", { name: "遮挡回想", exact: true }).click();
  await expect(page.locator(".picture-scroll")).toHaveCount(0);
  await page.getByRole("button", { name: "揭晓参考词", exact: true }).click();
  await expect(page.locator(".recall-answer h3")).toHaveText("ticket");
  expect(errors).toEqual([]);
});

test("able is one directory tree, including its suffix branch and old link alias", async ({
  page,
}) => {
  await page.goto("/roots?q=able-family");
  const cards = page.locator(".lesson-card");
  await expect(
    cards.filter({ hasText: "able：能力词族与后缀用法" }),
  ).toHaveCount(1);
  await cards
    .filter({ hasText: "able：能力词族与后缀用法" })
    .getByRole("link", { name: "开始理解" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(23, {
    timeout: 15000,
  });
  await expect(dialog.locator("path[data-edge='true']")).toHaveCount(26);
  await expect(dialog.locator("g.cluster")).toHaveCount(0);
  expect(
    await dialog.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        Math.abs(r.left) < 1 &&
        Math.abs(r.top) < 1 &&
        Math.abs(r.width - innerWidth) < 1 &&
        Math.abs(r.height - innerHeight) < 1
      );
    }),
  ).toBe(true);
  await dialog.getByRole("button", { name: "适应全图", exact: true }).click();
  await expect
    .poll(() =>
      dialog.locator(".map-viewport").evaluate((el) => {
        const r = el.firstElementChild!.getBoundingClientRect();
        return r.width <= el.clientWidth + 1 && r.height <= el.clientHeight + 1;
      }),
    )
    .toBe(true);
  await proof(page, "able-overview");
  await dialog
    .getByRole("button", { name: "查看分支 现代构词", exact: true })
    .click();
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(7);
  await dialog
    .getByRole("button", { name: "选择 reliable", exact: true })
    .click();
  await expect(dialog.locator(".word-rule-path")).toContainText("y → i");
  await expect(dialog.locator(".root-workspace-detail")).toContainText(
    "不把开头 re-",
  );
  await proof(page, "able-suffix-path");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "全页导图学习", exact: true }),
  ).toBeFocused();
  await page.goto("/explore/ielts/able-suffix?view=map");
  await expect(page).toHaveURL(/\/able-family\?view=map$/);
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(23, {
    timeout: 15000,
  });
  await dialog
    .getByRole("button", { name: "后缀 · 可……的", exact: true })
    .click();
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(16);
  await expect(
    dialog.getByRole("button", { name: "选择 ability", exact: true }),
  ).toHaveCount(0);
  await proof(page, "able-suffix-focus");
});

test("able is a connected readable rule tree with explained selectable paths", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/explore/ielts/able-family?view=map");
  const dialog = page.getByRole("dialog");
  const graph = dialog.locator(".map-viewport");
  await expect(graph.locator("g[data-word-index]")).toHaveCount(23, {
    timeout: 15000,
  });
  await dialog
    .getByRole("button", { name: "独立词 · 能够", exact: true })
    .click();
  await expect(graph.locator("g[data-word-index]")).toHaveCount(7, {
    timeout: 15000,
  });
  await expect(graph.locator("path[data-edge='true']")).toHaveCount(7);
  await expect(graph.locator("g.cluster")).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "选择 rehabilitate", exact: true }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "选择 possible", exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(async () =>
      Number.parseInt(
        await dialog.locator(".map-tools > span:first-child").innerText(),
      ),
    )
    .toBeGreaterThanOrEqual(70);
  const geometry = await graph
    .locator("g[data-word-index]")
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return {
          word: node.getAttribute("aria-label")!.replace("选择 ", ""),
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
        };
      }),
    );
  const node = (word: string) => geometry.find((item) => item.word === word)!;
  expect(node("able").x).toBeLessThan(node("ability").x);
  expect(node("ability").x).toBeLessThan(node("inability").x);
  expect(node("disable").x).toBeLessThan(node("disabled").x);
  expect(
    geometry.some((a, i) =>
      geometry
        .slice(i + 1)
        .some(
          (b) =>
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y,
        ),
    ),
  ).toBe(false);
  for (const word of [
    "able",
    "ability",
    "inability",
    "unable",
    "enable",
    "disable",
    "disabled",
  ]) {
    await expect(
      graph
        .getByRole("button", { name: `选择 ${word}`, exact: true })
        .locator("br"),
    ).toHaveCount(1);
  }
  const rootTextColors = await graph
    .locator('g[data-root="true"] .nodeLabel')
    .evaluate((label) =>
      [...label.querySelectorAll("strong, p > span")].map(
        (el) => getComputedStyle(el).color,
      ),
    );
  expect(rootTextColors).toEqual(["rgb(255, 255, 255)", "rgb(255, 255, 255)"]);
  await proof(page, "able-rule-tree");
  if (process.env.E2E_PROOF_DIRECTORY) {
    const svg = await graph.locator("svg").evaluate((element) => {
      const copy = element.cloneNode(true) as SVGSVGElement;
      const box = (element as SVGSVGElement).viewBox.baseVal;
      copy.setAttribute("width", String(box.width));
      copy.setAttribute("height", String(box.height));
      copy.style.width = `${box.width}px`;
      copy.style.height = `${box.height}px`;
      const selector = "g.node rect, .nodeLabel, path[data-edge], marker path";
      const originals = element.querySelectorAll(selector);
      copy
        .querySelectorAll<SVGElement | HTMLElement>(selector)
        .forEach((node, index) => {
          const style = getComputedStyle(originals[index]);
          for (const property of [
            "fill",
            "stroke",
            "stroke-width",
            "color",
            "font-family",
            "font-size",
          ]) {
            node.style.setProperty(
              property,
              style.getPropertyValue(property),
              "important",
            );
          }
        });
      return copy.outerHTML;
    });
    await writeFile(
      `${process.env.E2E_PROOF_DIRECTORY}/able-rule-tree.svg`,
      svg,
    );
  }

  await graph
    .getByRole("button", { name: "选择 inability", exact: true })
    .click();
  await expect(dialog.locator(".word-rule-path li")).toHaveCount(3);
  await expect(dialog.locator(".word-rule-path")).toContainText("abil- + -ity");
  await expect(dialog.locator(".word-rule-path")).toContainText(
    "in- · 否定能力",
  );
  await expect(
    graph.locator("g[data-word-index][data-on-path='true']"),
  ).toHaveCount(3);
  await expect(graph.locator("path[data-on-path='true']")).toHaveCount(3);
  await proof(page, "able-inability-path");
  await graph
    .getByRole("button", { name: "选择 disabled", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(dialog.locator(".root-workspace-detail h2")).toHaveText(
    "disabled",
  );
  await expect(dialog.locator(".word-rule-path")).toContainText(
    "不再多加一个 e",
  );
  await expect(dialog.locator(".root-workspace-detail")).toContainText(
    "已禁用的",
  );
  await proof(page, "able-disabled-path");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "全页导图学习", exact: true }),
  ).toBeFocused();
  expect(errors).toEqual([]);
});

const rootFixtures = JSON.parse(
  readFileSync("data/editorial/learning-v9.json", "utf8"),
).groups.filter((group: { diagram: { tree?: unknown } }) => group.diagram.tree);
for (const fixture of rootFixtures) {
  test(`shared horizontal tree: ${fixture.slug}`, async ({ page, request }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const lesson = await (
      await request.get(
        `/api/v1/learning/lessons/${fixture.collection_id}/${fixture.slug}`,
      )
    ).json();
    await page.goto(
      `/explore/${fixture.collection_id}/${fixture.slug}?view=map`,
    );
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAttribute("data-rule-tree", "true");
    const graph = dialog.locator(".map-viewport");
    await expect(page.locator(".mermaid-map")).toHaveCount(1);
    await expect(
      dialog.locator(".root-workspace-eyebrow, .rule-tree-guide, .map-legend"),
    ).toHaveCount(0);
    await expect(graph).toBeVisible({ timeout: 15000 });
    const canvas = await graph.boundingBox();
    if (process.env.E2E_PROOF_DIRECTORY)
      await writeFile(
        `${process.env.E2E_PROOF_DIRECTORY}/layout-${fixture.slug}.json`,
        JSON.stringify(
          {
            viewport: page.viewportSize(),
            canvas,
            share: canvas!.height / page.viewportSize()!.height,
          },
          null,
          2,
        ) + "\n",
      );
    expect(canvas!.y).toBeLessThan(180);
    expect(canvas!.height).toBeGreaterThanOrEqual(700);
    await expect(graph.locator("g[data-word-index]")).toHaveCount(
      lesson.words.length,
      { timeout: 15000 },
    );
    await expect(graph.locator("g.node")).toHaveCount(
      lesson.diagram.tree.nodes.length,
    );
    await expect(graph.locator("path[data-edge='true']")).toHaveCount(
      lesson.diagram.tree.edges.length,
    );
    await expect(graph.locator("g.cluster")).toHaveCount(0);
    const positions = await graph
      .locator("g[data-tree-id]")
      .evaluateAll((nodes) =>
        Object.fromEntries(
          nodes.map((node) => {
            const r = node.getBoundingClientRect();
            return [
              node.getAttribute("data-tree-id"),
              { x: r.x, y: r.y, width: r.width, height: r.height },
            ];
          }),
        ),
      );
    for (const edge of lesson.diagram.tree.edges)
      expect(
        positions[edge.source].x + positions[edge.source].width,
      ).toBeLessThan(positions[edge.target].x);
    for (const node of await graph.locator("g[data-word-index]").all()) {
      await expect(node.locator("br")).toHaveCount(1);
      expect(await node.textContent()).not.toContain("/");
      expect(await node.textContent()).not.toContain(" · ");
    }
    await dialog.getByRole("button", { name: "适应全图", exact: true }).click();
    await proof(page, `${fixture.slug}-shared-template`);
    const target = lesson.words.at(-1).word;
    await graph
      .getByRole("button", { name: `选择 ${target}`, exact: true })
      .click();
    await expect(dialog.locator(".root-workspace-detail h2")).toHaveText(
      target,
    );
    await expect(dialog.locator(".word-rule-path li").first()).toBeVisible();
    await proof(page, `${fixture.slug}-shared-detail`);
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
  });
}

test("root directory searches non-preview meanings and keeps filters in the URL", async ({
  page,
  request,
}) => {
  const current = await (
    await request.get("/api/v1/learning/directory?category=roots")
  ).json();
  await page.goto("/roots");
  await expect(page.locator(".lesson-card")).toHaveCount(current.items.length);
  const search = page.getByRole("searchbox", { name: "搜索词根、单词或中文" });
  await search.fill("禁用");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(
    page
      .locator(".lesson-card h2")
      .filter({ hasText: "able：能力词族与后缀用法" }),
  ).toBeVisible();
  await proof(page, "roots-directory-search");
  await search.fill("zzznomatchx42");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await page
    .getByRole("navigation", { name: "学习方向筛选" })
    .getByRole("link", { name: "托福", exact: true })
    .click();
  await expect(
    page.getByText("没有找到匹配主题", { exact: true }),
  ).toBeVisible();
  await expect(search).toHaveValue("zzznomatchx42");
  await page.getByRole("link", { name: "查看全部主题" }).click();
  await expect(page.locator(".lesson-card")).toHaveCount(current.items.length);
  await proof(page, "roots-directory-empty-recovery");
});

test("root directory direction filters preserve navigation and normalize stale pages", async ({
  page,
  request,
}) => {
  const current = await (
    await request.get("/api/v1/learning/directory?category=roots")
  ).json();
  const toefl = await (
    await request.get(
      "/api/v1/learning/directory?category=roots&collection_id=toefl",
    )
  ).json();
  await page.goto("/roots");
  await page
    .getByRole("navigation", { name: "学习方向筛选" })
    .getByRole("link", { name: "托福", exact: true })
    .click();
  await expect(page.locator(".lesson-card")).toHaveCount(toefl.items.length);
  await page.goBack();
  await expect(page.locator(".lesson-card")).toHaveCount(current.items.length);
  await page.goto("/roots?page=99&collection=toefl");
  await expect(page).toHaveURL(/\/roots\?collection=toefl$/);
  await expect(page.locator(".lesson-card")).toHaveCount(toefl.items.length);
  await proof(page, "roots-directory-filter");
});

test("tree word search jumps across branches without changing the two-line cards", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/explore/ielts/able-family?view=map");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(23, {
    timeout: 15000,
  });
  await dialog
    .getByRole("button", { name: "独立词 · 能够", exact: true })
    .click();
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(7);
  const search = dialog.getByRole("searchbox", { name: "查找本课单词" });
  await search.fill("可靠");
  await expect(dialog.getByRole("status")).toHaveText("1 个匹配");
  await dialog
    .locator(".root-workspace-words")
    .getByRole("button", { name: "reliable", exact: true })
    .click();
  await expect(dialog.locator(".root-workspace-detail h2")).toHaveText(
    "reliable",
  );
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(23, {
    timeout: 15000,
  });
  await expect(dialog.locator(".word-rule-path")).toContainText("y → i");
  await expect(
    dialog
      .getByRole("button", { name: "选择 reliable", exact: true })
      .locator("br"),
  ).toHaveCount(1);
  await proof(page, "tree-cross-branch-search");
  await search.fill("zzznomatch");
  await expect(dialog.getByRole("status")).toHaveText("没有匹配的单词");
  await search.fill("");
  await expect(dialog.locator(".root-workspace-words button")).toHaveCount(23);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});
