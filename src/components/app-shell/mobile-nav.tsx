import { PaperMobileLinks } from "./paper-navigation";
import { ProductMark } from "./brand-marks";

const destinations = [["作品库", "/notes"], ["灵感", "/bento"], ["AI 模特", "/ai-models"], ["新建", "/notes/new"], ["AI 画室", "/imagehub"], ["词库", "/library"], ["我的", "/profile"]] as const;

export function MobileNav() { return <nav aria-label="移动主导航" className="mobile-navigation" data-testid="mobile-navigation">
  <div className="classic-only nav-items">{destinations.map(([label, href]) => <a className={label === "新建" ? "mobile-navigation__create" : undefined} href={href} key={label}>
    {(href === "/notes" || href === "/bento") && <ProductMark href={href} />}{label}
  </a>)}</div>
  <div className="paper-only nav-items"><PaperMobileLinks /></div>
</nav>; }
