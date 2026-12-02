import { expect, test, type Locator } from "@playwright/test";
import { THEME_KEY } from "../../src/components/appearance/theme";

async function expectLoaded(image: Locator, filename: string) {
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", "/brand/" + filename);
  await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
}

async function expectCreativeGroup(navigation: Locator) {
  const links = navigation.getByRole("group", { name: "灵感与创作" }).getByRole("link");
  await expect(links).toHaveText(["灵感 Bento", "AI 画室", "AI 模特"]);
  expect(await links.evaluateAll(items => items.map(item => item.getAttribute("href"))))
    .toEqual(["/bento", "/imagehub", "/ai-models"]);
  return links;
}

for (const theme of ["paper", "classic"] as const) {
  test(theme + ": branded desktop navigation, gallery and mobile entry points", async ({ page }) => {
    await page.addInitScript(({ key, theme }) => localStorage.setItem(key, theme), { key: THEME_KEY, theme });
    await page.goto("/notes");
    const sidebar = page.locator(".desktop-sidebar");
    const nav = sidebar.getByRole("navigation");
    const links = await expectCreativeGroup(nav);
    await expectLoaded(sidebar.locator(".sidebar-wordmark img"), "imagent-studio.svg");
    await expectLoaded(nav.getByRole("link", { name: theme === "paper" ? "提示词作品库" : "全部提示词" }).locator("img"), "prompt-notebook.webp");
    await expectLoaded(page.locator(".notebook-heading img"), "prompt-notebook.webp");
    await expectLoaded(links.first().locator("img"), "inspiration-bento.webp");
    await links.first().click();
    await expect(page).toHaveURL(/\/bento$/);
    await expect(links.first()).toHaveAttribute("aria-current", "page");
    await expectLoaded(page.locator(".bento-heading img"), "inspiration-bento.webp");

    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const mobile = page.getByRole("navigation", { name: "移动主导航" });
      await expectLoaded(page.getByRole("link", { name: "Imagent Studio", exact: true }).locator("img:visible"), "imagent-symbol.svg");
      await expectLoaded(mobile.getByRole("link", { name: "灵感", exact: true }).locator("img"), "inspiration-bento.webp");
      await expectLoaded(mobile.getByRole("link", { name: "作品库", exact: true }).locator("img"), "prompt-notebook.webp");
      const accessible = await page.locator(".module-identity, .topbar, .mobile-navigation").evaluateAll(els =>
        els.every(el => el.getBoundingClientRect().right <= window.innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1));
      expect(accessible).toBe(true);
    }
    await page.goto("/directory");
    await expectCreativeGroup(page.getByRole("navigation", { name: "全部功能" }));
  });
}
