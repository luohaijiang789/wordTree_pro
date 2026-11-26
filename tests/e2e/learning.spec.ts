import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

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
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [route, count] of [
    ["pictures", 5],
    ["roots", 6],
    ["concepts", 4],
  ] as const) {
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

test("affix map groups show distinct memory branches and remain selectable", async ({
  page,
}) => {
  await page.goto("/explore/ielts/re-prefix");
  await expect(page.locator(".mermaid-map .cluster")).toHaveCount(3, {
    timeout: 15000,
  });
  await expect(page.locator(".mermaid-map g.node")).toHaveCount(13);
  await page
    .locator(".mermaid-map")
    .getByRole("button", { name: "选择 reconnect", exact: true })
    .click();
  await expect(page.locator(".word-detail h2")).toHaveText("reconnect");
  await page.getByRole("button", { name: "适应全图", exact: true }).click();
  await proof(page, "re-prefix-clusters");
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
  ).toEqual({ ielts: 11, toefl: 2, cs: 2 });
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

test("root workspace fills the viewport and keeps suffix and independent families separate", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/roots");
  await page
    .locator(".lesson-card")
    .filter({ hasText: "-able：可……的后缀" })
    .getByRole("link", { name: "开始理解" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(16, {
    timeout: 15000,
  });
  await expect(
    dialog.getByRole("button", { name: "选择 possible", exact: true }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "选择 ability", exact: true }),
  ).toHaveCount(0);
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
  await expect
    .poll(() =>
      dialog.locator(".map-viewport").evaluate((el) => {
        const r = el.firstElementChild!.getBoundingClientRect();
        return r.width <= el.clientWidth + 1 && r.height <= el.clientHeight + 1;
      }),
    )
    .toBe(true);
  await proof(page, "able-overview");
  await dialog.getByRole("button", { name: /常见后缀用法/ }).click();
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(8);
  await proof(page, "able-suffix-focus");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "全页导图学习", exact: true }),
  ).toBeFocused();
  await page.goto("/explore/ielts/able-family?view=map");
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(7, {
    timeout: 15000,
  });
  await expect(dialog.locator(".root-workspace-groups")).toHaveCount(0);
  await dialog
    .getByRole("button", { name: "选择 enable", exact: true })
    .click();
  await expect(dialog.locator(".root-workspace-detail h2")).toHaveText(
    "enable",
  );
  await dialog.getByRole("button", { name: "遮住中文", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "选择 enable", exact: true }),
  ).not.toContainText("使能够");
  await proof(page, "able-family-focus");
  await page.goto("/explore/ielts/possible-family?view=map");
  await expect(dialog.locator("g[data-word-index]")).toHaveCount(5, {
    timeout: 15000,
  });
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await proof(page, "possible-workspace-mobile");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("able is a connected readable rule tree with explained selectable paths", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/explore/ielts/able-family?view=map");
  const dialog = page.getByRole("dialog");
  const graph = dialog.locator(".map-viewport");
  await expect(graph.locator("g[data-word-index]")).toHaveCount(7, {
    timeout: 15000,
  });
  await expect(graph.locator("path[data-edge='true']")).toHaveCount(6);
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
        await dialog.locator(".map-legend > span:first-child").innerText(),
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
  const rootTextColors = await graph.locator('g[data-root="true"] .nodeLabel').evaluate(label => [...label.querySelectorAll("strong, p > span")].map(el => getComputedStyle(el).color));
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
  await expect(dialog.locator(".word-rule-path li")).toHaveCount(2);
  await expect(dialog.locator(".word-rule-path")).toContainText("abil- + -ity");
  await expect(dialog.locator(".word-rule-path")).toContainText("in- · 否定能力");
  await expect(graph.locator("g[data-on-path='true']")).toHaveCount(3);
  await expect(graph.locator("path[data-on-path='true']")).toHaveCount(2);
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
