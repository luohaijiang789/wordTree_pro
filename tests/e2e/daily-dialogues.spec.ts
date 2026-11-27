import { test, expect, type Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const pack = JSON.parse(
  readFileSync("data/editorial/daily/conversations-v1.json", "utf8"),
);
const key = "wordtree.dialogue.v1";
async function proof(page: Page, name: string) {
  if (process.env.E2E_PROOF_DIRECTORY) {
    mkdirSync(process.env.E2E_PROOF_DIRECTORY, { recursive: true });
    await page.screenshot({
      path: `${process.env.E2E_PROOF_DIRECTORY}/${name}.png`,
    });
  }
}
function text(s: string, c: any, zh = false) {
  return s.replace(
    /\{([a-z][a-z0-9-]*)\}/g,
    (_, id) =>
      c.slots.find((x: any) => x.id === id).options[0][zh ? "zh" : "en"],
  );
}
async function openSettings(page: Page) {
  const panel = page.locator(".dialogue-settings");
  if (!(await panel.evaluate((el) => (el as HTMLDetailsElement).open)))
    await panel.locator("summary").click();
}
async function openFullText(page: Page) {
  await page.getByText("完整对话 · 8 轮", { exact: true }).click();
}
for (const c of pack.courses) {
  test(`daily reading: ${c.id}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/concepts/${c.id}`);
    await openSettings(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.title);
    await openFullText(page);
    for (const p of c.paths) {
      await page.getByLabel("对话路径", { exact: true }).selectOption(p.id);
      await expect(page.locator(".dialogue-turn")).toHaveCount(8);
      for (const turn of p.turns) {
        const line = page.locator(`.dialogue-turn`).nth(p.turns.indexOf(turn));
        await expect(line).toContainText(text(turn.line.en, c));
        await expect(line).toContainText(text(turn.line.zh, c, true));
      }
    }
    await page.getByLabel("显示中文").uncheck();
    await expect(
      page.locator(".dialogue-transcript .daily-translation"),
    ).toHaveCount(0);
    await page.getByLabel("显示中文").check();
    await expect(
      page.locator(".dialogue-transcript .daily-translation"),
    ).toHaveCount(8);
    await page
      .getByLabel("我来扮演", { exact: true })
      .selectOption(c.roles[1].id);
    await page.getByRole("tab", { name: "2 角色练习" }).click();
    await expect(page.locator(".dialogue-practice")).toContainText(
      c.roles[1].goal,
    );
    await expect(page.getByLabel("你的英语回应")).toBeEmpty();
    await page.getByRole("tab", { name: "1 听读对话" }).click();
    if (c.id === "cafe-order") await proof(page, "daily-cafe-reading-desktop");
    expect(errors).toEqual([]);
  });
  test(`daily role output and feedback: ${c.id}`, async ({ page }) => {
    await page.goto(`/concepts/${c.id}`);
    await page.getByRole("tab", { name: "2 角色练习" }).click();
    const p = c.paths[0],
      own = p.turns.filter((t: any) => t.role === c.roles[0].id);
    await expect(
      page.getByRole("button", { name: "保留首次作答，查看参考" }),
    ).toBeDisabled();
    for (let i = 0; i < own.length; i++) {
      if (i === 0)
        await page
          .getByRole("button", { name: "需要提示", exact: true })
          .click();
      await page
        .getByLabel("你的英语回应")
        .fill(`My original attempt ${i + 1}.`);
      await page
        .getByRole("button", { name: "保留首次作答，查看参考" })
        .click();
      await expect(page.locator(".dialogue-feedback")).toContainText(
        `My original attempt ${i + 1}.`,
      );
      await expect(page.locator(".dialogue-feedback")).toContainText(
        text(own[i].line.en, c),
      );
      for (const check of own[i].checks)
        await page
          .locator(".dialogue-feedback")
          .getByRole("checkbox", { name: text(check, c, true) })
          .check();
      await expect(page.locator(".dialogue-feedback")).toContainText(
        "这是一条练习记录",
      );
      if (i < own.length - 1)
        await page
          .getByRole("button", { name: "下一次回应", exact: true })
          .click();
    }
    await page.locator(".dialogue-response-check > summary").click();
    const wrong = p.check.options.find((o: any) => o.id !== p.check.answer);
    await page
      .getByRole("button", { name: text(wrong.text.en, c), exact: true })
      .click();
    await expect(page.locator(".dialogue-response-check")).toContainText(
      "还不能完成这个沟通任务",
    );
    for (const o of p.check.options)
      await expect(page.locator(".dialogue-response-check")).toContainText(
        text(o.feedback, c, true),
      );
    await page.reload();
    await page.getByRole("tab", { name: "2 角色练习" }).click();
    await expect(page.locator(".dialogue-feedback")).toContainText(
      "My original attempt 4.",
    );
    await page.getByRole("tab", { name: "3 换条件表达" }).click();
    await expect(page.locator(".dialogue-cue")).toContainText(
      text(c.roles[0].transfer.en, c),
    );
    await page
      .getByLabel("你的新表达")
      .fill("Could you check that for me? What should I do next?");
    await page.getByRole("button", { name: "保留表达，对照参考" }).click();
    await expect(page.locator(".dialogue-feedback")).toContainText(
      text(c.roles[0].model.en, c),
    );
    for (const check of c.roles[0].checks)
      await page
        .locator(".dialogue-feedback")
        .getByRole("checkbox", { name: text(check, c, true) })
        .check();
    await expect(page.locator(".dialogue-feedback")).toContainText(
      "已自查 3/3 项",
    );
    const stored = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!),
      key,
    );
    const round: any = Object.values(stored.rounds)[0];
    expect(round.attempts[own[0].id].first).toBe("My original attempt 1.");
    expect(round.attempts[own[0].id].hint).toBe(true);
    expect(round.response).toBe(wrong.id);
    expect(
      await page.evaluate(() => localStorage.getItem("wordtree.practice.v1")),
    ).toBeNull();
    if (c.id === "cafe-order") await proof(page, "daily-cafe-transfer-desktop");
  });
}
test("directory search, honest coverage, mobile layout and keyboard", async ({
  page,
}) => {
  await page.goto("/concepts");
  await expect(page.locator(".daily-card")).toHaveCount(12);
  await proof(page, "daily-directory-desktop");
  await page
    .getByRole("navigation", { name: "日常场景分类" })
    .getByRole("link", { name: "预约与电话", exact: true })
    .click();
  await expect(page.locator(".daily-card")).toHaveCount(2);
  await page
    .getByRole("navigation", { name: "日常场景分类" })
    .getByRole("link", { name: "全部场景", exact: true })
    .click();
  await page.getByRole("searchbox").fill("点单");
  await page.getByRole("button", { name: "查找场景" }).click();
  await expect(page.locator(".daily-card")).toHaveCount(1);
  await page.getByRole("link", { name: "清除", exact: true }).click();
  await expect(page.locator(".daily-card")).toHaveCount(12);
  await page
    .getByText("日常任务覆盖清单 · 已提供 12 项，待补 8 项", { exact: true })
    .click();
  await expect(page.locator(".daily-coverage .daily-ready")).toHaveCount(12);
  await expect(page.locator(".daily-coverage>div")).toHaveCount(20);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await proof(page, "daily-directory-phone");
  await page.goto("/concepts/cafe-order");
  await expect(page.getByRole("tab", { name: "1 听读对话" })).toBeEnabled();
  await page.getByRole("tab", { name: "1 听读对话" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "2 角色练习" })).toHaveAttribute(
    "data-state",
    "active",
  );
  await page
    .getByLabel("你的英语回应")
    .fill("Could I have a medium tea to go?");
  await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await proof(page, "daily-cafe-role-phone");
});
test("alternate role, oral attempt, slots and resetting only current conditions", async ({
  page,
}) => {
  await page.goto("/concepts/cafe-order");
  await openSettings(page);
  await page.getByLabel("我来扮演", { exact: true }).selectOption("b");
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  await page.getByLabel("我已口头作答（自报，无录音）").check();
  await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
  await expect(page.locator(".dialogue-feedback")).toContainText(
    "已自报口头作答",
  );
  await page.getByLabel("对话路径", { exact: true }).selectOption("cup-change");
  await expect(page.getByLabel("你的英语回应")).toBeEmpty();
  await page.getByLabel("你的英语回应").fill("Sorry, we have no small cups.");
  await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
  await page
    .getByRole("button", { name: "重新练习这组条件", exact: true })
    .click();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await expect(page.locator(".dialogue-feedback")).toContainText(
    "Sorry, we have no small cups.",
  );
  await page
    .getByRole("button", { name: "重新练习这组条件", exact: true })
    .click();
  await page.getByRole("button", { name: "确认重新练习", exact: true }).click();
  await expect(page.getByLabel("你的英语回应")).toBeEmpty();
  await page.getByLabel("对话路径", { exact: true }).selectOption("order");
  await expect(page.locator(".dialogue-feedback")).toContainText(
    "已自报口头作答",
  );
  await page.locator("#slot-drink").selectOption("tea");
  await expect(page.getByLabel("你的英语回应")).toBeEmpty();
});
test("corrupt storage stays intact and cross-tab changes freeze writing", async ({
  page,
  context,
}) => {
  await page.goto("/concepts");
  await page.evaluate((k) => localStorage.setItem(k, "{broken"), key);
  await page.goto("/concepts/cafe-order");
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  await expect(page.locator(".dialogue-storage-status")).toContainText("损坏");
  await page.getByLabel("你的英语回应").fill("Hello.");
  await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(
    "{broken",
  );
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.reload();
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  const other = await context.newPage();
  await other.goto("/concepts");
  await other.evaluate(
    (k) => localStorage.setItem(k, '{"version":1,"rounds":{}}'),
    key,
  );
  await expect(page.locator(".dialogue-storage-status")).toContainText(
    "另一标签页",
  );
  await expect(page.getByLabel("你的英语回应")).toBeDisabled();
  await other.close();
});
test("blocked storage falls back to memory and device speech handles start and stop", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Storage.prototype, "setItem", {
      value: () => {
        throw Error("blocked");
      },
    });
    const spoken: string[] = [];
    (window as any).__spoken = spoken;
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        cancel() {
          (window as any).__cancelled = true;
        },
        speak(u: SpeechSynthesisUtterance) {
          spoken.push(u.text);
          u.onend?.(new Event("end") as SpeechSynthesisEvent);
        },
      },
    });
  });
  await page.goto("/concepts/cafe-order");
  await page.locator(".dialogue-audio-options > summary").click();
  await page.getByRole("button", { name: "朗读整段", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "朗读结束" }),
  ).toBeVisible();
  expect((await page.evaluate(() => (window as any).__spoken)).length).toBe(8);
  await page.getByRole("button", { name: "停止", exact: true }).click();
  expect(await page.evaluate(() => (window as any).__cancelled)).toBe(true);
  await page.getByRole("tab", { name: "2 角色练习" }).click();
  await page.getByLabel("你的英语回应").fill("Hello, a tea please.");
  await page.getByRole("button", { name: "保留首次作答，查看参考" }).click();
  await expect(page.locator(".dialogue-storage-status")).toContainText(
    "无法写入",
  );
  await expect(page.locator(".dialogue-feedback")).toContainText(
    "Hello, a tea please.",
  );
});
test("daily courses are independent of academic API and unknown routes are 404", async ({
  page,
  request,
}) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/concepts");
  await expect(page.locator(".daily-card")).toHaveCount(12);
  await page.goto("/concepts/ask-for-help");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    pack.courses.find((c: any) => c.id === "ask-for-help").title,
  );
  expect((await request.get("/concepts/no-such-course")).status()).toBe(404);
});
