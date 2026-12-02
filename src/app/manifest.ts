import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Imagent Studio",
    short_name: "Imagent Studio",
    description: "提示词笔记、灵感 Bento 与 AI 创作工坊",
    start_url: "/notes",
    display: "standalone",
    background_color: "#d6cbbd",
    theme_color: "#252320",
    lang: "zh-CN",
    categories: ["productivity", "utilities"],
    icons: [{ src: "/brand/imagent-symbol.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
