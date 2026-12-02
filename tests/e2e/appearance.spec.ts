import { expect, test, type Page } from "@playwright/test";

async function registerTestUser(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("昵称").fill("Theme QA");
  await page.getByLabel("邮箱").fill(`theme-${crypto.randomUUID()}@example.com`);
  await page.getByLabel("密码").fill("theme-check-test-password");
  await page.getByRole("button", { name: "创建账号" }).click();
  await page.waitForURL("/");
}

test("paper is the default; classic restores the original navigation and survives reload", async ({ page }) => {
  await page.goto("/settings/appearance");
  const root = page.locator("html");
  const nav = page.getByRole("navigation", { name: "桌面主导航" });
  await expect(root).toHaveAttribute("data-theme", "paper");
  await expect(nav.getByRole("link", { name: "提示词作品库" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "设置" })).toHaveAttribute("aria-current", "page");
  const paperRoutes = await nav.locator("a:visible").evaluateAll(links => links.map(a => a.getAttribute("href")));
  for (const width of [960, 1280, 1487]) {
    await page.setViewportSize({ width, height: 900 });
    const wordmark = page.locator(".sidebar-wordmark");
    expect(await wordmark.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.getByRole("radio", { name: /经典手札/ }).check();
  await expect(root).toHaveAttribute("data-theme", "classic");
  await page.reload();
  await expect(page.getByRole("radio", { name: /经典手札/ })).toBeChecked();
  await expect(nav.getByRole("link", { name: "全部提示词" })).toBeVisible();
  const legacy = nav.locator("a:visible");
  await expect(legacy).toHaveCount(14);
  expect(paperRoutes).toEqual(expect.arrayContaining(await legacy.evaluateAll(links => links.map(a => a.getAttribute("href")))));
  await page.getByRole("radio", { name: /纸间画廊/ }).check();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "paper");
});

test("switching in another tab preserves the editor's live input and focus", async ({ page, context }) => {
  await page.goto("/notes/new");
  const prompt = page.getByLabel("Prompt", { exact: true });
  await prompt.fill("未保存的编辑内容");
  const settings = await context.newPage();
  await settings.goto("/settings/appearance");
  await settings.getByRole("radio", { name: /经典手札/ }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "classic");
  await expect(prompt).toBeFocused();
  await expect(prompt).toHaveValue("未保存的编辑内容");
});

test("mobile directory exposes legacy destinations and settings in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await registerTestUser(page);
  await page.goto("/notes");
  const mobile = page.getByRole("navigation", { name: "移动主导航" });
  await expect(mobile.getByRole("link")).toHaveCount(6);
  await expect(mobile.getByRole("link",{name:"灵感",exact:true})).toHaveAttribute("href","/bento");
  await mobile.getByRole("link", { name: "资料" }).click();
  const directory = page.getByRole("navigation", { name: "全部功能" });
  await expect(directory.getByRole("link")).toHaveCount(15);
  await directory.getByRole("link", { name: "设置" }).click();
  await page.getByRole("navigation", { name: "设置分类" }).getByRole("link", { name: "外观" }).click();
  await page.getByRole("radio", { name: /经典手札/ }).check();
  await expect(mobile.getByRole("link")).toHaveCount(7);
  await expect(mobile.getByRole("link", { name: "词库" })).toBeVisible();
});

test("the same saved note, gallery controls and detail actions work across themes", async ({ page, context }, info) => {
  await registerTestUser(page);
  await page.goto("/notes/new");
  await page.getByLabel("标题").fill("纸间 · 晨光");
  await page.getByLabel("Prompt", { exact: true }).fill("柔和晨光，落在摊开的笔记本上。");
  await page.getByRole("button", { name: "保存提示词" }).click();
  await page.waitForURL("/notes");
  const card = page.getByRole("article").filter({ hasText: "纸间 · 晨光" });
  await card.getByRole("button", { name: "收藏", exact: true }).click();
  await expect(card.getByRole("button", { name: "取消收藏" })).toBeVisible();
  await page.getByRole("searchbox").fill("晨光");
  await expect(card).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("paper-gallery.png") });
  const settings = await context.newPage();
  await settings.goto("/settings/appearance");
  await settings.getByRole("radio", { name: /经典手札/ }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "classic");
  await expect(page.getByRole("searchbox")).toHaveValue("晨光");
  await expect(card.getByRole("button", { name: "取消收藏" })).toBeVisible();
  await card.getByRole("button", { name: /预览/ }).click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByText("柔和晨光，落在摊开的笔记本上。", { exact: true })).toBeVisible();
  await expect(detail.getByRole("button", { name: /创建.*分享/ })).toBeVisible();
  await settings.getByRole("radio", { name: /纸间画廊/ }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "paper");
  await expect(detail).toBeVisible();
  await detail.getByRole("button", { name: "关闭预览" }).click();
  await expect(card.getByRole("link", { name: "编辑" })).toBeVisible();
});
