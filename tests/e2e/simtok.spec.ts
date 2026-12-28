import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

const FIXTURES = path.resolve("tests/fixtures");
const STAGE_SELECTOR =
  '[data-testid="stage-frame"], [data-testid="import-preview"], [data-testid="ai-preview"], [data-testid="creator-preview"]';

function activeCard(page: Page): Locator {
  return page.locator('[data-testid="card-shell"].is-active').first();
}

async function activeKey(page: Page): Promise<string> {
  return (await activeCard(page).getAttribute("data-card-key")) ?? "";
}

async function waitStageReady(page: Page, scope?: string): Promise<void> {
  const root = scope ? page.locator(scope) : activeCard(page);
  const frame = root.locator(STAGE_SELECTOR).first();
  const run = frame.getByTestId("stage-run");
  if ((await run.count()) > 0) await run.click();
  await expect(frame).toHaveAttribute("data-stage-state", "ready", { timeout: 20_000 });
}

async function gotoApp(page: Page): Promise<void> {
  await page.goto("/");
  await expect(activeCard(page)).toBeVisible({ timeout: 30_000 });
  await waitStageReady(page);
}

async function openLibrary(page: Page): Promise<void> {
  await page.getByTestId("open-library").click();
  await expect(page.getByTestId("library-sheet")).toBeVisible();
}

async function closeSheet(page: Page, testId: string): Promise<void> {
  await page.getByTestId(testId).getByTestId("sheet-close").click();
  await expect(page.getByTestId(testId)).toHaveCount(0);
}

async function waitActiveLocal(page: Page, oldKey?: string): Promise<string> {
  await page.waitForFunction(
    ({ oldKey }) => {
      const el = document.querySelector('[data-testid="card-shell"].is-active');
      const key = el?.getAttribute("data-card-key") ?? "";
      return key.startsWith("local:") && key !== oldKey;
    },
    { oldKey },
    { timeout: 20_000 },
  );
  const key = await activeKey(page);
  await expect(activeCard(page)).toBeVisible();
  return key;
}

async function importCard(page: Page, file: string, save = true): Promise<void> {
  await openLibrary(page);
  await page.getByTestId("library-import").click();
  await expect(page.getByTestId("import-sheet")).toBeVisible();
  await page.getByTestId("import-file-input").setInputFiles(path.join(FIXTURES, file));
  await expect(page.getByTestId("import-info")).toBeVisible();
  await expect(page.getByTestId("import-save")).toBeDisabled();
  await waitStageReady(page, '[data-testid="import-sheet"]');
  await expect(page.getByTestId("import-save")).toBeEnabled();
  if (save) await page.getByTestId("import-save").click();
}

test("builtin feed: tabs, keyboard, prediction, explanation, seen and saved", async ({ page }) => {
  await gotoApp(page);
  // 首屏由本地洗牌决定，重启舞台后应恢复同一张卡的读数。
  const title = activeCard(page).locator(".card-title");
  await expect(title).not.toHaveText("");
  const readout = activeCard(page).getByTestId("readout");
  await expect(readout).toHaveText(/\d/);
  const initial = (await readout.textContent())!;

  await activeCard(page).getByTestId("stage-stop").click();
  await expect(activeCard(page).getByTestId("stage-gate")).toContainText("舞台已停止");
  await waitStageReady(page);
  await expect(readout).toHaveText(initial);

  await page.getByTestId("feed-tab-math").click();
  await expect(activeCard(page).locator(".category-pill")).toContainText("数学");
  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(14);
  await waitStageReady(page);

  await page.getByTestId("feed-tab-all").click();
  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(58);
  await waitStageReady(page);

  const shuffledBefore = await page.locator("[data-testid=card-shell]").evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-card-key")),
  );
  await page.getByTestId("shuffle-feed").click();
  await page.waitForTimeout(300);
  const shuffledAfter = await page.locator("[data-testid=card-shell]").evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-card-key")),
  );
  expect(shuffledAfter).not.toEqual(shuffledBefore);
  await waitStageReady(page);

  const firstKey = await activeKey(page);
  await page.keyboard.press("ArrowDown");
  await page.waitForFunction(
    (oldKey) =>
      document.querySelector('[data-testid="card-shell"].is-active')?.getAttribute("data-card-key") !==
      oldKey,
    firstKey,
  );
  await waitStageReady(page);
  await page.keyboard.press("ArrowUp");
  await page.waitForFunction(
    (key) =>
      document.querySelector('[data-testid="card-shell"].is-active')?.getAttribute("data-card-key") ===
      key,
    firstKey,
  );
  await waitStageReady(page);

  await activeCard(page).getByTestId("predict-button").click();
  await expect(page.getByTestId("prediction-sheet")).toBeVisible();
  await page.getByTestId("prediction-option-0").click();
  await expect(page.getByTestId("prediction-option-0")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("prediction-continue").click();
  await expect(page.getByTestId("explanation-sheet")).toBeVisible();
  await expect(page.getByTestId("prediction-result")).toContainText("你的答案");
  await expect(page.getByTestId("prediction-result")).toContainText("正确答案");
  expect((await page.getByTestId("explanation-headline").innerText()).length).toBeGreaterThan(0);
  await expect(activeCard(page)).toHaveAttribute("data-seen", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("explanation-sheet")).toHaveCount(0);

  const save = activeCard(page).getByTestId("save-card");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("e");
  await expect(page.getByTestId("explanation-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("explanation-sheet")).toHaveCount(0);
});

test("library: search, copy to mine, trust, hide and built-in-only", async ({ page }) => {
  await gotoApp(page);
  await openLibrary(page);
  await expect(page.locator('[data-testid="library-item"]')).toHaveCount(58);

  await page.getByTestId("library-search").fill("bayes");
  await expect(page.locator('[data-testid="library-item"]')).toHaveCount(1);
  await page.getByTestId("library-search").fill("");
  await expect(page.locator('[data-testid="library-item"]')).toHaveCount(58);

  const firstBuiltin = page.locator('[data-testid="library-item"][data-origin="builtin"]').first();
  await firstBuiltin.getByTestId("library-action-copy").click();
  await expect(page.getByTestId("toast")).toContainText("已复制为我的卡");
  await expect(page.locator('[data-testid="library-item"]')).toHaveCount(59);

  await page.getByTestId("library-tab-created").click();
  await expect(page.locator('[data-testid="library-item"]')).toHaveCount(1);
  const copy = page.locator('[data-testid="library-item"][data-origin="created"]').first();
  await expect(copy.locator(".source-reviewed")).toHaveCount(0);
  await expect(copy.locator(".trust-pill")).toContainText("未信任");
  await copy.getByTestId("library-action-trust").click();
  await expect(copy.locator(".trust-pill")).toContainText("已信任");
  await closeSheet(page, "library-sheet");

  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(59);
  await page.getByTestId("toggle-builtin-only").click();
  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(58);
  await page.getByTestId("toggle-builtin-only").click();
  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(59);

  await openLibrary(page);
  await page.getByTestId("library-tab-builtin").click();
  const builtinRow = page.locator('[data-testid="library-item"][data-origin="builtin"]').first();
  await builtinRow.getByTestId("library-action-hide").click();
  await expect(page.getByTestId("toast")).toContainText("已隐藏");
  await closeSheet(page, "library-sheet");
  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(58);

  await openLibrary(page);
  await page.getByTestId("library-tab-builtin").click();
  const hiddenRow = page.locator('[data-testid="library-item"][data-origin="builtin"]').first();
  await expect(hiddenRow).toHaveClass(/is-hidden-card/);
  await hiddenRow.getByTestId("library-action-hide").click();
  await expect(page.getByTestId("toast")).toContainText("取消隐藏");
  await closeSheet(page, "library-sheet");
  await expect(page.locator('[data-testid="card-shell"]')).toHaveCount(59);
});

test("import, provenance, export, conflicts and duplicate skip", async ({ page }) => {
  await gotoApp(page);
  await importCard(page, "import-card.simtok.json");
  const firstKey = await waitActiveLocal(page);
  const imported = activeCard(page);
  await expect(imported.locator(".card-title")).toHaveText("导入测试卡：基础率");
  await expect(imported.locator(".source-badge")).toHaveText(["用户卡 · 未审核"]);
  await expect(imported.locator(".source-reviewed")).toHaveCount(0);
  await expect(imported.getByTestId("stage-gate")).toBeVisible();
  await waitStageReady(page);
  await expect(imported.getByTestId("readout")).toContainText("后验概率");
  await expect(imported.getByTestId("readout")).toContainText("15.3%");

  await imported.getByTestId("card-menu").click();
  await expect(page.getByTestId("card-menu-sheet")).toBeVisible();
  await page.getByTestId("menu-export").click();
  await expect(page.getByTestId("export-sheet")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-download").click(),
  ]);
  const exportPath = await download.path();
  expect(exportPath).toBeTruthy();
  expect(download.suggestedFilename().endsWith(".simtok.json")).toBe(true);
  const exported = JSON.parse(readFileSync(exportPath as string, "utf8")) as Record<string, unknown>;
  expect(exported.id).toBe("fixture.import-bayes");
  expect(exported.title).toBe("导入测试卡：基础率");
  expect(exported.schema).toBe("simtok.card");
  for (const key of ["localId", "trusted", "seen", "saved", "hidden", "apiKey", "origin"]) {
    expect(exported).not.toHaveProperty(key);
  }
  expect(firstKey).not.toContain("fixture.import-bayes");
  expect(JSON.stringify(exported)).not.toContain(firstKey.slice(6));
  await closeSheet(page, "export-sheet");

  await importCard(page, "import-card-v2.simtok.json", false);
  await page.getByTestId("import-save").click();
  await expect(page.getByTestId("import-conflict-dialog")).toContainText("已存在不同内容");
  await page.getByTestId("import-conflict-save-new").click();
  const secondKey = await waitActiveLocal(page, firstKey);
  expect(secondKey).not.toBe(firstKey);
  await expect(activeCard(page).locator(".card-title")).toHaveText("导入测试卡：第二版");

  await importCard(page, "import-card.simtok.json", false);
  await page.getByTestId("import-save").click();
  await expect(page.getByTestId("import-conflict-dialog")).toContainText("已存在相同卡片");
  await page.getByTestId("import-conflict-cancel").click();
  await expect(page.getByTestId("import-conflict-dialog")).toHaveCount(0);
  await closeSheet(page, "import-sheet");

  await openLibrary(page);
  await page.getByTestId("library-tab-imported").click();
  await expect(page.locator('[data-testid="library-item"][data-origin="imported"]')).toHaveCount(2);
});

test("manual creator: template, preview gate, save and run", async ({ page }) => {
  await gotoApp(page);
  await openLibrary(page);
  await page.getByTestId("library-create").click();
  await expect(page.getByTestId("creator-sheet")).toBeVisible();

  await page.getByTestId("creator-title").fill("手动创建的测试卡");
  await page.getByTestId("creator-subtitle").fill("从基础模板开始");
  await page.getByTestId("creator-tags").fill("test, template");
  await page.getByTestId("creator-headline").fill("拖动控件，读数会变。");
  await page.getByTestId("creator-body").fill("这是一张用于自动化测试的手动卡片。");
  await page.getByTestId("creator-takeaway").fill("卡片可以由你自己制作。");
  await page.getByTestId("creator-author-name").fill("测试用户");
  await page.getByTestId("creator-license").fill("CC BY 4.0");
  await page.getByTestId("creator-template").click();
  await page.getByTestId("creator-preview-button").click();
  await expect(page.getByTestId("creator-preview")).toBeVisible();
  await expect(page.getByTestId("creator-save")).toBeDisabled();
  await waitStageReady(page, '[data-testid="creator-sheet"]');
  await expect(page.getByTestId("creator-preview-status")).toContainText("ready");
  await expect(page.getByTestId("creator-save")).toBeEnabled();
  await page.getByTestId("creator-save").click();

  await waitActiveLocal(page);
  const card = activeCard(page);
  await expect(card.locator(".card-title")).toHaveText("手动创建的测试卡");
  await expect(card.locator(".source-badge")).toHaveText(["我的卡"]);
  await expect(card.locator(".source-reviewed")).toHaveCount(0);
  await expect(card.getByTestId("stage-gate")).toBeVisible();
  await waitStageReady(page);
  await expect(card.getByTestId("readout")).toContainText("振幅");
});

test("AI generation: BYOK settings, mock provider, gated preview, save and key hygiene", async ({ page }) => {
  await gotoApp(page);
  const aiCard = JSON.parse(readFileSync(path.join(FIXTURES, "ai-card.json"), "utf8")) as Record<
    string,
    unknown
  >;
  let modelsCalls = 0;
  let chatCalls = 0;
  const chatCapture: { body?: Record<string, unknown> } = {};
  await page.route("https://mock.simtok.test/v1/models", async (route) => {
    modelsCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [{ id: "mock-model" }] }),
    });
  });
  await page.route("https://mock.simtok.test/v1/chat/completions", async (route) => {
    chatCalls += 1;
    chatCapture.body = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ message: { content: JSON.stringify(aiCard) } }],
      }),
    });
  });

  await page.getByTestId("open-settings").click();
  await expect(page.getByTestId("settings-sheet")).toBeVisible();
  await page.getByTestId("ai-base-url").fill("https://mock.simtok.test/v1");
  await page.getByTestId("ai-model").fill("mock-model");
  await page.getByTestId("ai-key").fill("sk-test-secret");
  await page.getByTestId("ai-test").click();
  await expect(page.getByTestId("ai-test-status")).toContainText("连接成功");
  expect(modelsCalls).toBe(1);
  await page.getByTestId("settings-save").click();
  await expect(page.getByTestId("settings-sheet")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("simtok:ai-key:remembered"))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("simtok:ai-key"))).toBe("sk-test-secret");

  await openLibrary(page);
  await page.getByTestId("library-ai").click();
  await expect(page.getByTestId("ai-sheet")).toBeVisible();
  await expect(page.getByTestId("ai-no-key")).toHaveCount(0);
  await page.getByTestId("ai-topic").fill("样本均值为什么越来越像钟形？");
  await page.getByTestId("ai-generate").click();
  await expect(page.getByTestId("ai-result")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("ai-result")).toContainText("AI 生成 · 未审核");
  await expect(page.getByTestId("ai-save")).toBeDisabled();
  expect(chatCalls).toBe(1);
  expect(chatCapture.body?.model).toBe("mock-model");
  expect(chatCapture.body?.response_format).toEqual({ type: "json_object" });
  expect(JSON.stringify(chatCapture.body)).not.toContain("sk-test-secret");
  await waitStageReady(page, '[data-testid="ai-sheet"]');
  await expect(page.getByTestId("ai-preview-status")).toContainText("ready");
  await page.getByTestId("ai-save").click();

  await waitActiveLocal(page);
  const card = activeCard(page);
  await expect(card.locator(".card-title")).toHaveText("AI 测试卡：基础率");
  await expect(card.locator(".source-badge")).toHaveText(["AI 生成 · 未审核"]);
  await expect(card.locator(".source-reviewed")).toHaveCount(0);

  await card.getByTestId("card-menu").click();
  await page.getByTestId("menu-export").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-download").click(),
  ]);
  const exportPath = await download.path();
  const exportedText = readFileSync(exportPath as string, "utf8");
  const exported = JSON.parse(exportedText) as Record<string, unknown>;
  expect(exportedText).not.toContain("sk-test-secret");
  expect(exported).not.toHaveProperty("apiKey");
  expect(String(exported.id)).toMatch(/^simtok\.ai\./);
  expect(JSON.stringify(exported.meta)).toContain("mock-model");
});

test("AI generation is disabled without a key", async ({ page }) => {
  await gotoApp(page);
  await openLibrary(page);
  await page.getByTestId("library-ai").click();
  await expect(page.getByTestId("ai-sheet")).toBeVisible();
  await expect(page.getByTestId("ai-no-key")).toContainText("还没有配置 API key");
  await expect(page.getByTestId("ai-generate")).toBeDisabled();
  await page.getByTestId("ai-go-settings").click();
  await expect(page.getByTestId("settings-sheet")).toBeVisible();
});

test("malicious fixture cannot read parent storage, fetch, open popups or submit forms", async ({ page }) => {
  await gotoApp(page);
  const externalRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("example.invalid")) externalRequests.push(request.url());
  });
  await importCard(page, "security-card.simtok.json", false);
  await waitStageReady(page, '[data-testid="import-sheet"]');
  const frame = page.frameLocator('[data-testid="import-preview"] iframe');
  await expect(frame.locator("#out")).toContainText("父页面存储：被阻止", { timeout: 5_000 });
  await expect(frame.locator("#out")).toContainText("自身存储：被阻止");
  await expect(frame.locator("#out")).toContainText("弹窗：被阻止");
  await expect(frame.locator("#out")).toContainText("fetch：被阻止", { timeout: 5_000 });
  expect(externalRequests).toEqual([]);
});

test("a self-navigating stage is detected and stopped", async ({ page }) => {
  await gotoApp(page);
  await importCard(page, "navigate-card.simtok.json", false);
  await waitStageReady(page, '[data-testid="import-sheet"]');
  await expect(page.getByTestId("stage-nav-notice")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("stage-nav-notice")).toContainText("卡片试图离开当前页面");
  await expect(page.getByTestId("stage-nav-notice").locator("button")).toBeVisible();
  await expect(page.locator('[data-testid="import-preview"] iframe')).toHaveCount(0);
  await expect(page.getByTestId("import-save")).toBeDisabled();
});

test.describe("mobile viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("fits without horizontal overflow and still runs the stage", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== "http://127.0.0.1:4176") requests.push(request.url());
    });
    await gotoApp(page);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
    await expect(page.locator(".feed-tab")).toHaveCount(5);
    await expect(page.locator('[data-testid="card-shell"].is-active iframe')).toHaveCount(1);
    const before = await activeKey(page);
    await activeCard(page).getByTestId("next-card").click();
    await page.waitForFunction(
      (oldKey) =>
        document.querySelector('[data-testid="card-shell"].is-active')?.getAttribute("data-card-key") !==
        oldKey,
      before,
    );
    await waitStageReady(page);
    expect(requests).toEqual([]);
  });
});

