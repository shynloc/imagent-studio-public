import { AppShell } from "@/components/app-shell/app-shell";
import { PaperGroups } from "@/components/app-shell/paper-navigation";

export default function DirectoryPage() {
  return <AppShell><section className="notebook-page">
    <header className="notebook-heading"><div><span className="section-kicker">DIRECTORY</span>
      <h2>资料导航</h2><p>从这里找到全部笔记、创作工具和管理入口。</p></div></header>
    <nav className="notebook-directory" aria-label="全部功能"><PaperGroups /></nav>
  </section></AppShell>;
}
