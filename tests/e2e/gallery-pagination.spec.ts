import { expect, test, type Page } from "@playwright/test";
import type { NoteView } from "../../src/components/notes/types";

function notes(start: number, count: number): NoteView[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `note-${start + i}`, title: `作品 ${start + i}`, prompt: "测试作品",
    negativePrompt: null, favorite: false, version: 1, updatedAt: "2026-12-01T00:00:00Z",
    tags: [], images: [], coverImage: null, characterProfiles: [],
  }));
}

async function galleryWithPages(page: Page) {
  const cursors: string[] = [];
  let reply: ((fail: boolean) => Promise<void>) | undefined;
  await page.route("**/api/v1/notes?**", async route => {
    const params = new URL(route.request().url()).searchParams;
    const cursor = params.get("cursor");
    if (!cursor) {
      const filtered = params.has("hasImage");
      await route.fulfill({ json: { data: filtered ? notes(90, 1) : notes(0, 24), meta: { nextCursor: filtered ? null : "page-2" } } });
      return;
    }
    cursors.push(cursor);
    reply = fail => fail ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: {
      data: notes(cursor === "page-2" ? 24 : 36, 12), meta: { nextCursor: cursor === "page-2" ? "page-3" : null },
    } });
  });
  await page.goto("/notes");
  const cards = page.locator(".prompt-card");
  await expect(cards).toHaveCount(24);
  return { cards, cursors, async respond(error = false) {
    await expect.poll(() => Boolean(reply)).toBe(true);
    await reply!(error);
    reply = undefined;
  } };
}

for (const theme of ["paper", "classic"]) for (const width of [1280, 390]) {
  test(`load more preserves the reading position across two pages (${theme}, ${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(value => localStorage.setItem("prompt-notebook:appearance:v1", value), theme);
    const { cards, cursors, respond } = await galleryWithPages(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    let navigations = 0;
    page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
    for (const count of [24, 36]) {
      const more = page.getByRole("button", { name: "加载更多", exact: true });
      await more.scrollIntoViewIfNeeded();
      const y = await page.evaluate(() => window.scrollY);
      expect(y).toBeGreaterThan(800);
      await more.click();
      // Hold the response: the previous cards and the viewport must survive a slow network.
      await expect(cards).toHaveCount(count);
      await expect(page.getByRole("button", { name: "正在加载…" })).toBeDisabled();
      expect(Math.abs(await page.evaluate(() => window.scrollY) - y)).toBeLessThanOrEqual(3);
      await respond();
      await expect(cards).toHaveCount(count + 12);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(Math.abs(await page.evaluate(() => window.scrollY) - y)).toBeLessThanOrEqual(3);
      await expect(cards.nth(count)).toContainText(`作品 ${count}`);
    }
    expect(cursors).toEqual(["page-2", "page-3"]);
    await expect(page.getByRole("button", { name: "加载更多", exact: true })).toHaveCount(0);
    expect(navigations).toBe(0);
  });
}

test("a failed page retries the same cursor in place and a filter supersedes an old page", async ({ page }) => {
  const { cards, cursors, respond } = await galleryWithPages(page);
  await page.getByRole("button", { name: "加载更多", exact: true }).click();
  await respond(true);
  await expect(cards).toHaveCount(24);
  await page.getByRole("button", { name: /加载失败.*重试/ }).click();
  await respond();
  await expect(cards).toHaveCount(36);
  await page.getByRole("button", { name: "加载更多", exact: true }).click();
  await expect.poll(() => cursors).toEqual(["page-2", "page-2", "page-3"]);
  await page.getByRole("combobox", { name: "图片", exact: true }).selectOption("without");
  await expect(cards).toHaveCount(1);
  await respond();
  await expect(cards.first()).toContainText("作品 90");
  await expect(cards).toHaveCount(1);
  await expect(page.getByRole("button", { name: "加载更多", exact: true })).toHaveCount(0);
});
