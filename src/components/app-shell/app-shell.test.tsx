import { render, screen, within } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { AppShell } from "./app-shell";

describe("AppShell", () => {
  // jsdom does not load the app's global CSS. Include the real theme
  // visibility rules so inactive links are excluded from role queries.
  const style = document.createElement("style");
  beforeAll(() => {
    style.textContent = readFileSync(resolve("src/styles/appearance.css"), "utf8");
    document.head.append(style);
  });
  afterAll(() => style.remove());
  it("offers the desktop notebook destinations", () => {
    render(<AppShell>Notebook content</AppShell>);

    const navigation = screen.getByRole("navigation", {
      name: "桌面主导航",
    });

    for (const label of ["仪表盘", "全部提示词", "灵感 Bento", "归档", "回收站", "分享管理", "标签", "提示词百科", "设置", "AI 模特", "新建 Prompt"]) {
      expect(within(navigation).getByRole("link", { name: label })).toBeVisible();
    }
    expect(within(within(navigation).getByRole("group", { name: "灵感与创作" })).getAllByRole("link")
      .map(link => link.getAttribute("href"))).toEqual(["/bento", "/imagehub", "/ai-models"]);
    expect(within(navigation).queryByRole("link", { name: "AI 助手" })).not.toBeInTheDocument();
    expect(within(navigation).queryByRole("link", { name: "图床设置" })).not.toBeInTheDocument();
  });

  it("offers the mobile task navigation", () => {
    render(<AppShell>Notebook content</AppShell>);

    const navigation = screen.getByRole("navigation", {
      name: "移动主导航",
    });

    for (const label of ["作品库", "灵感", "AI 模特", "新建", "词库", "我的"]) {
      expect(within(navigation).getByRole("link", { name: label })).toBeVisible();
    }
  });
});
