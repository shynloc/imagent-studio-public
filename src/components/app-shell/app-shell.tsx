import type { ReactNode } from "react";
import { SessionControls } from "@/components/auth/session-controls";
import { SyncStatus } from "@/components/ui/sync-status";
import { DesktopSidebar } from "./desktop-sidebar";
import { ProductMark, StudioMark } from "./brand-marks";
import { MobileNav } from "./mobile-nav";
import { WorkspaceLocation } from "./paper-navigation";

export function AppShell({ children }: { children: ReactNode }) {
  return <div className="app-shell">
    <DesktopSidebar />
    <div className="app-shell__main">
      <header className="topbar">
        <div className="topbar__identity">
          <h1 aria-label="Prompt Notebook"><a className="brand" href="/notes" title="返回提示词作品库">
            <span className="brand-mobile"><StudioMark compact /> Imagent Studio</span>
            <span className="brand-desktop"><ProductMark href="/notes" /> Prompt Notebook</span>
          </a></h1>
          <WorkspaceLocation />
        </div>
        <div className="topbar__actions"><SyncStatus /><SessionControls /><a className="primary-action" href="/notes/new">新建 Prompt</a></div>
      </header>
      <main className="workspace">{children}</main>
    </div>
    <MobileNav />
  </div>;
}
