import { expect, test, type Page } from "@playwright/test";

async function mockGallery(page: Page) {
  let requests = 0;
  await page.route("**/api/v1/notes?**", route => {
    const more = new URL(route.request().url()).searchParams.has("cursor");
    requests++;
    return route.fulfill({ json: {
      data: Array.from({ length: 18 }, (_, i) => ({
        id: `density-${more ? 18 + i : i}`, title: `光影习作 · ${more ? 18 + i : i}`,
        prompt: "从窗边观察四季的光，采集柔和阴影与质感。", favorite: true, version: 1,
        tags: [{ id: "light", name: "自然光" }], images: [], coverImage: null, characterProfiles: [],
      })), meta: { nextCursor: more ? null : "second" },
    } });
  });
  return () => requests;
}

function firstRow(page: Page) {
  return page.locator(".prompt-card").evaluateAll(cards => {
    const firstTop = cards[0]?.getBoundingClientRect().top;
    return cards.filter(card => Math.abs(card.getBoundingClientRect().top - firstTop) < 4).length;
  });
}

for (const theme of ["paper", "classic"]) {
  test(`gallery fits 3–6 cards, remembers density and preserves loaded notes (${theme})`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.addInitScript(value => localStorage.setItem("prompt-notebook:appearance:v1", value), theme);
    const requests = await mockGallery(page);
    await page.goto("/notes");
    const picker = page.getByRole("combobox", { name: "每行卡片" });
    const cards = page.locator(".prompt-card");
    await expect(cards).toHaveCount(18);
    await expect(picker).toHaveValue("auto");
    if (theme === "paper") expect(await firstRow(page)).toBe(3);
    await page.getByRole("button", { name: "加载更多" }).click();
    await expect(cards).toHaveCount(36);
    const before = requests();
    for (const count of ["3", "4", "5", "6"]) {
      await picker.selectOption(count);
      await expect.poll(() => firstRow(page)).toBe(Number(count));
    }
    expect(requests()).toBe(before);
    await expect(cards).toHaveCount(36);
    await expect(cards.first().getByRole("link", { name: "编辑" })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(`six-columns-${theme}.png`) });
    await page.reload();
    await expect(picker).toHaveValue("6");
    await expect.poll(() => firstRow(page)).toBe(6);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await expect.poll(() => firstRow(page)).toBeLessThanOrEqual(2);
      const card = cards.first();
      await expect(card).toBeVisible();
      expect((await card.boundingBox())!.width).toBeGreaterThanOrEqual(143);
      expect(await card.evaluate(el => el.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
      await card.getByRole("button", { name: /^预览/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: "关闭预览" }).click();
    }
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/favorites?manage=1");
    await expect.poll(() => firstRow(page)).toBe(6);
    await picker.selectOption("auto");
    await expect(page.locator(".prompt-grid")).not.toHaveAttribute("data-columns");
    await page.reload();
    await expect(picker).toHaveValue("auto");
  });
}

test("invalid or unavailable browser storage never prevents choosing a layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.addInitScript(() => {
    localStorage.setItem("prompt-notebook:gallery-density:v1", "999");
    Object.defineProperty(Storage.prototype, "setItem", { value: () => { throw new Error("Storage blocked"); } });
  });
  await mockGallery(page);
  await page.goto("/notes");
  const picker = page.getByRole("combobox", { name: "每行卡片" });
  await expect(picker).toHaveValue("auto");
  await picker.selectOption("6");
  await expect.poll(() => firstRow(page)).toBe(6);
});
