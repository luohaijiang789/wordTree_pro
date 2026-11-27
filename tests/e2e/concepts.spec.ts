import { test, expect, type Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const groups = JSON.parse(
  readFileSync("data/editorial/concepts/courses-v1.json", "utf8"),
).groups;
const storageKey = "wordtree.practice.v1";
async function proof(page: Page, name: string) {
  if (!process.env.E2E_PROOF_DIRECTORY) return;
  mkdirSync(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
  await page.screenshot({
    path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
  });
}
async function records(page: Page) {
  return page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k) || "{}"),
    storageKey,
  );
}
for (const group of groups) {
  test(`concept reading and glossary: ${group.collection_id}/${group.slug}`, async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const result = await request.get(
      `/api/v1/learning/lessons/${group.collection_id}/${group.slug}`,
    );
    expect(result.status()).toBe(200);
    const lesson = await result.json();
    expect(lesson.version).toBe(group.version);
    expect(lesson.diagram.guide).toEqual(group.diagram.guide);
    const guide = group.diagram.guide;
    await page.goto(`/explore/${group.collection_id}/${group.slug}`);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { level: 1 })).toHaveText(
      group.title,
    );
    expect(
      await dialog.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.x === 0 &&
          r.y === 0 &&
          Math.abs(r.width - innerWidth) < 1 &&
          Math.abs(r.height - innerHeight) < 1
        );
      }),
    ).toBe(true);
    await expect(page.locator(".concept-scenario")).toContainText(
      guide.scenario_en,
    );
    await expect(page.locator(".concept-glossary h2")).toHaveText(
      guide.steps[0].words[0],
    );
    await proof(page, `${group.slug}-desktop`);
    for (let i = 0; i < guide.steps.length; i++) {
      await page.locator(".concept-step-nav button").nth(i).click();
      await expect(page.locator(".concept-step-detail")).toContainText(
        guide.steps[i].explanation_en,
      );
      await expect(page.locator(".concept-step-detail")).toContainText(
        guide.steps[i].example_zh,
      );
      await expect(page.locator(".concept-glossary h2")).toHaveText(
        guide.steps[i].words[0],
      );
    }
    for (const word of group.senses) {
      await page
        .locator(".concept-glossary")
        .getByRole("button", { name: `选择 ${word.word}`, exact: true })
        .click();
      await expect(page.locator(".concept-glossary h2")).toHaveText(word.word);
      await expect(page.locator(".concept-word-example")).toContainText(
        word.example_en,
      );
      await expect(page.locator(".concept-word-meaning")).toHaveText(
        word.definition_zh,
      );
    }
    await page.getByRole("tab", { name: "关系对照", exact: true }).click();
    await expect(page.locator(".concept-contrast")).toHaveCount(
      guide.contrasts.length,
    );
    await expect(page.locator(".concept-relation-list article")).toHaveCount(
      group.diagram.edges.length,
    );
    await expect(page.locator(".concept-contrast-grid")).toContainText(
      guide.contrasts[0].distinction_en,
    );
    await page.getByRole("tab", { name: "分步理解", exact: true }).click();
    await page.locator(".concept-step-nav button").first().click();
    await page.setViewportSize({ width: 390, height: 900 });
    await page.getByRole("tab", { name: "分步理解", exact: true }).click();
    await page
      .locator(".concept-step-detail")
      .getByRole("button", {
        name: `选择 ${guide.steps[0].words[0]}`,
        exact: true,
      })
      .click();
    await expect(page.locator(".concept-glossary h2")).toBeInViewport();
    await page
      .getByRole("button", { name: "回到案例与练习", exact: true })
      .click();
    await expect(page.locator(".concept-scenario")).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await proof(page, `${group.slug}-phone`);
    expect(errors).toEqual([]);
  });
  test(`concept decisions and expression: ${group.collection_id}/${group.slug}`, async ({
    page,
    request,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const result = await request.get(
      `/api/v1/learning/lessons/${group.collection_id}/${group.slug}`,
    );
    expect(result.status()).toBe(200);
    const lesson = await result.json();
    expect(lesson.version).toBe(group.version);
    expect(lesson.diagram.guide).toEqual(group.diagram.guide);
    const guide = group.diagram.guide;
    await page.goto(
      `/practice/${group.collection_id}/${group.slug}?mode=concept`,
    );
    await expect(page.locator(".concept-word-meaning")).toHaveCount(0);
    for (let i = 0; i < guide.questions.length; i++) {
      const q = guide.questions[i];
      const answer = q.options.find((o: any) => o.id === q.answer);
      await page
        .getByRole("button", { name: `第 ${i + 1} 题`, exact: true })
        .click();
      await expect(page.locator(".concept-question h2")).toHaveText(
        q.prompt_en,
      );
      await page
        .getByRole("radio", { name: answer.text_en, exact: true })
        .check();
      await page.getByRole("button", { name: "核对判断", exact: true }).click();
      await expect(page.locator(".concept-answer-feedback")).toHaveAttribute(
        "data-result",
        "matched",
      );
      if (i === 0) await proof(page, `${group.slug}-decision`);
      await expect(page.locator(".concept-glossary h2")).toHaveText(q.words[0]);
      for (const option of q.options)
        await expect(page.locator(".concept-answer-feedback")).toContainText(
          option.explanation_zh,
        );
    }
    await page.getByRole("tab", { name: "英语表达", exact: true }).click();
    await page
      .getByRole("textbox", { name: "你的英语解释", exact: true })
      .fill(guide.expression.reference_en);
    await page
      .getByRole("button", { name: "对照参考表达", exact: true })
      .click();
    await expect(page.locator(".concept-expression-reference")).toContainText(
      guide.expression.reference_zh,
    );
    await expect(page.locator(".concept-expression-reference li")).toHaveCount(
      guide.expression.checklist.length,
    );
    const all = await records(page);
    const saved = all[`${lesson.id}:concept:v1`];
    expect(
      Object.values(saved.entries).filter(
        (e: any) => e.first?.outcome === "matched" && !e.first.assisted,
      ),
    ).toHaveLength(4);
    expect(saved.entries[`${lesson.id}:concept:expression`].first.outcome).toBe(
      "self",
    );
    await page.reload();
    await page.getByRole("tab", { name: "英语表达", exact: true }).click();
    await expect(
      page.getByRole("textbox", { name: "你的英语解释", exact: true }),
    ).toHaveValue(guide.expression.reference_en);
    expect(errors).toEqual([]);
  });
}

test("concept directory counts only concepts and supports direction filters", async ({
  page,
}) => {
  await page.goto("/concepts?track=academic");
  await expect(page.locator(".concept-course-card")).toHaveCount(7);
  await expect(page.locator(".concept-directory-filter > p")).toContainText(
    "7",
  );
  await proof(page, "concept-directory-desktop");
  await page
    .getByRole("navigation", { name: "按学习方向筛选" })
    .getByRole("link", { name: "计算机英语", exact: true })
    .click();
  await expect(page.locator(".concept-course-card")).toHaveCount(3);
  await page
    .getByRole("navigation", { name: "按学习方向筛选" })
    .getByRole("link", { name: "全部", exact: true })
    .click();
  await expect(page.locator(".concept-course-card")).toHaveCount(7);
});

test("academic search covers non-preview meanings, phone layout and direct practice", async ({ page }) => {
  await page.goto("/concepts?track=academic");
  await expect(page.locator(".concept-course-card")).toHaveCount(7);
  await page
    .getByRole("searchbox", { name: "搜索主题、术语或中文" })
    .fill("入渗");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page.locator(".concept-course-card")).toHaveCount(1);
  await expect(page.locator(".concept-course-card")).toContainText(
    "雨后的一滴水",
  );
  await page.getByRole("link", { name: "清除搜索", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(page.locator(".concept-course-card")).toHaveCount(7);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await proof(page, "concept-directory-phone");
  await page
    .locator(".concept-course-card")
    .filter({ hasText: "一次 HTTP 请求" })
    .getByRole("link", { name: "直接练习", exact: true })
    .click();
  await expect(
    page.getByRole("tab", { name: "情境判断 · 4", exact: true }),
  ).toHaveAttribute("data-state", "active");
});

test("wrong first decision, retry, hint and linked explanation remain distinct after refresh", async ({
  page,
  request,
}) => {
  const lesson = await (
    await request.get("/api/v1/learning/lessons/cs/http-messages")
  ).json();
  const guide = lesson.diagram.guide;
  const q = guide.questions[0];
  await page.goto("/practice/cs/http-messages?mode=concept");
  await page
    .getByRole("radio", {
      name: q.options.find((o: any) => o.id !== q.answer).text_en,
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "核对判断", exact: true }).click();
  await expect(page.locator(".concept-answer-feedback")).toHaveAttribute(
    "data-result",
    "unmatched",
  );
  await proof(page, "http-wrong-decision");
  await page.getByRole("button", { name: "再试一次", exact: true }).click();
  await page
    .getByRole("radio", {
      name: q.options.find((o: any) => o.id === q.answer).text_en,
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "核对判断", exact: true }).click();
  await page.reload();
  await expect(page.locator(".concept-answer-feedback")).toHaveAttribute(
    "data-result",
    "matched",
  );
  let saved = (await records(page))[`${lesson.id}:concept:v1`];
  let entry = saved.entries[`${lesson.id}:concept:${q.id}`];
  expect(entry.first.outcome).toBe("unmatched");
  expect(entry.latest).toBe("matched");
  expect(entry.attempts).toBe(2);
  await page.getByRole("button", { name: "第 2 题", exact: true }).click();
  await page.getByRole("button", { name: "需要提示", exact: true }).click();
  const second = guide.questions[1];
  await page
    .getByRole("radio", {
      name: second.options.find((o: any) => o.id === second.answer).text_en,
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "核对判断", exact: true }).click();
  await page.getByRole("button", { name: "第 3 题", exact: true }).click();
  await page.getByRole("button", { name: "回看相关解释", exact: true }).click();
  await expect(page.locator(".concept-step-detail")).toContainText(
    guide.steps.find((s: any) => s.id === guide.questions[2].step_id)
      .explanation_en,
  );
  await page.getByRole("button", { name: "练一练", exact: true }).click();
  const third = guide.questions[2];
  await page
    .getByRole("radio", {
      name: third.options.find((o: any) => o.id === third.answer).text_en,
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "核对判断", exact: true }).click();
  await page.getByRole("button", { name: "第 4 题", exact: true }).click();
  await expect(page.locator(".concept-word-meaning")).toHaveCount(0);
  await page.getByRole("button", { name: "查看本课词义", exact: true }).click();
  await expect(page.locator(".concept-word-meaning")).toBeVisible();
  const fourth = guide.questions[3];
  await page
    .getByRole("radio", {
      name: fourth.options.find((o: any) => o.id === fourth.answer).text_en,
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "核对判断", exact: true }).click();
  saved = (await records(page))[`${lesson.id}:concept:v1`];
  expect(
    saved.entries[`${lesson.id}:concept:${second.id}`].first.assisted,
  ).toBe(true);
  expect(saved.entries[`${lesson.id}:concept:${third.id}`].first.assisted).toBe(
    true,
  );
  expect(
    saved.entries[`${lesson.id}:concept:${fourth.id}`].first.assisted,
  ).toBe(true);
});

for (const slug of ["http-messages", "water-cycle"])
  test(`relation overview remains keyboard accessible: ${slug}`, async ({
    page,
    request,
  }) => {
    const collection = slug === "http-messages" ? "cs" : "toefl";
    const lesson = await (
      await request.get(`/api/v1/learning/lessons/${collection}/${slug}`)
    ).json();
    await page.goto(`/explore/${collection}/${slug}`);
    await page.getByRole("tab", { name: "关系对照", exact: true }).click();
    await page
      .getByRole("button", { name: "查看关系全图", exact: true })
      .click();
    const graph = page.locator(".concept-overview");
    await expect(graph.locator("g[data-word-index]")).toHaveCount(8, {
      timeout: 15000,
    });
    const node = graph.locator("g[data-word-index]").last();
    await node.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".concept-glossary h2")).toHaveText(
      lesson.words.at(-1).word,
    );
    await page.getByRole("button", { name: "适应全图", exact: true }).click();
    await proof(page, `${slug}-relations`);
  });

test("concept rounds keep older text records, handle corruption, and freeze on another tab update", async ({
  page,
  context,
}) => {
  await page.goto("/practice/ielts/body-map?mode=cloze");
  await page.getByRole("textbox", { name: "你的答案" }).fill("retained draft");
  await page.goto("/practice/cs/http-messages?mode=concept");
  const all = await records(page);
  expect(
    Object.values(all).some((s: any) =>
      Object.values(s.entries).some((e: any) => e.draft === "retained draft"),
    ),
  ).toBe(true);
  const other = await context.newPage();
  await other.goto("/practice/cs/http-messages?mode=concept");
  await other.getByRole("radio").first().check();
  await expect(
    page.getByText("另一个标签页更新了练习记录", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("radio").first()).toBeDisabled();
  await other.close();
  await page.evaluate(
    (k) => localStorage.setItem(k, "{bad record"),
    storageKey,
  );
  await page.reload();
  await expect(
    page.getByText("本机记录暂不可读", { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole("radio").first()).toBeEnabled();
  expect(await page.evaluate((k) => localStorage.getItem(k), storageKey)).toBe(
    "{bad record",
  );
});

test("unavailable storage still allows concept decisions and expression reference is not an objective score", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Storage.prototype, "getItem", {
      value() {
        throw new Error("disabled");
      },
    });
  });
  await page.goto("/practice/cs/http-messages?mode=concept");
  await expect(page.getByRole("radio").first()).toBeEnabled();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "核对判断", exact: true }).click();
  await expect(page.locator(".concept-answer-feedback")).toBeVisible();
  await page.getByRole("tab", { name: "英语表达", exact: true }).click();
  await page
    .getByRole("textbox", { name: "你的英语解释" })
    .fill("A client sends a request.");
  await page.getByRole("button", { name: "看看句式支架", exact: true }).click();
  await page.getByRole("button", { name: "对照参考表达", exact: true }).click();
  await expect(page.locator(".concept-expression")).toContainText("不自动评分");
  await expect(page.locator(".concept-expression-reference")).toContainText(
    "404",
  );
});
