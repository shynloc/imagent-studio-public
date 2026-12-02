import type { Metadata } from "next";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { DEFAULT_THEME, themeBootstrap } from "@/components/appearance/theme";
import { ThemeSync } from "@/components/appearance/theme-client";

export const metadata: Metadata = {
  title: "Imagent Studio",
  description: "提示词笔记、灵感 Bento 与 AI 创作工坊。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-theme={DEFAULT_THEME} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body>{children}<ThemeSync /><ServiceWorkerRegistration /></body>
    </html>
  );
}
