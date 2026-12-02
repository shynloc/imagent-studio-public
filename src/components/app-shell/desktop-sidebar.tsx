import { ClassicLinks, PaperGroups } from "./paper-navigation";
import { StudioMark } from "./brand-marks";

export function DesktopSidebar() {
  return <aside className="desktop-sidebar" data-testid="desktop-sidebar">
    <a className="sidebar-wordmark" href="/notes" aria-label="Imagent Studio · 返回提示词作品库"><StudioMark /></a>
    <nav aria-label="桌面主导航" className="desktop-navigation">
      <div className="classic-only nav-items"><ClassicLinks /></div>
      <div className="paper-only nav-items"><PaperGroups /></div>
    </nav>
    <p className="sidebar-note">把灵感、提示词和生成作品留在同一本可搜索的手札里。</p>
  </aside>;
}
