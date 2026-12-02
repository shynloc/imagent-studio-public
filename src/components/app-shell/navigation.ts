// Legacy order is part of the classic theme. Paper groups reference the same routes.
export const destinations = [
  ["仪表盘", "/dashboard", "▦"], ["全部提示词", "/notes", "▦"], ["灵感 Bento", "/bento", "▦"],
  ["归档", "/archive", "□"], ["回收站", "/trash", "↺"], ["分享管理", "/shares", "↗"],
  ["标签", "/tags", "#"], ["项目", "/projects", "P"], ["变量模板", "/templates", "T"],
  ["提示词百科", "/library", "✦"], ["设置", "/settings", "⚙"], ["AI Model", "/ai-models", "M"],
  ["AI ImageHub", "/imagehub", "◎"], ["新建 Prompt", "/notes/new", "+"],
] as const;
export type Destination = (typeof destinations)[number][1] | "/profile" | "/directory";

export const creativeGroup = ["灵感与创作", ["/bento", "/imagehub", "/ai-models"]] as const;
export const groups = [
  ["笔记本", ["/notes", "/dashboard", "/notes/new"]],
  creativeGroup,
  ["资料与整理", ["/library", "/templates", "/tags", "/projects"]],
  ["管理", ["/shares", "/archive", "/trash", "/settings", "/profile"]],
] as const satisfies readonly (readonly [string, readonly Destination[]])[];

const labels: Partial<Record<Destination, string>> = {
  "/notes": "提示词作品库", "/imagehub": "AI 画室", "/ai-models": "AI 模特",
  "/notes/new": "新建提示词", "/profile": "我的账户", "/directory": "资料导航",
};
export function labelFor(href: Destination) {
  return labels[href] ?? destinations.find((d) => d[1] === href)?.[0] ?? href;
}

export const paperMobile = [
  ["作品库", "/notes"], ["灵感", "/bento"], ["AI 画室", "/imagehub"], ["新建", "/notes/new"],
  ["资料", "/directory"], ["我的", "/profile"],
] as const satisfies readonly (readonly [string, Destination])[];

export function activeDestination(path: string | null): Destination | undefined {
  if (path === "/") return "/notes";
  const all = [...destinations.map(([, href]) => href), "/profile", "/directory"] as const;
  return all.filter((href) => path === href || path?.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];
}
