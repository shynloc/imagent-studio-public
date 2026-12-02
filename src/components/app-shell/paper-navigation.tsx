"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeDestination, creativeGroup, destinations, groups, labelFor, paperMobile, type Destination } from "./navigation";
import { ProductMark } from "./brand-marks";

const icons: Record<Exclude<Destination, "/notes" | "/bento">, string> = {
  "/dashboard": "M3 3h8v8H3z M14 3h7v5h-7z M3 14h8v7H3z M14 11h7v10h-7z",
  "/archive": "M3 4h18v4H3z M5 8v12h14V8 M10 12h4",
  "/trash": "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v6 M14 10v6",
  "/shares": "M9 7H5v13h14v-5 M12 4h8v8 M20 4l-9 9",
  "/tags": "M3 4h8l10 10-7 7L3 10z M7 7h.01",
  "/projects": "M3 6h7l2 2h9v11H3z",
  "/templates": "M4 4h16v16H4z M4 9h16 M10 9v11",
  "/library": "M12 6C9 4 5 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-3-1-7-1-10 1z M12 6v14",
  "/settings": "M4 6h6m4 0h6 M4 12h10m4 0h2 M4 18h2m4 0h10 M10 4v4 M14 10v4 M7 16v4",
  "/ai-models": "M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-8 16-8 16 0",
  "/imagehub": "M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 9h.01",
  "/notes/new": "M12 4v16 M4 12h16",
  "/profile": "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M3 21c0-9 18-9 18 0",
  "/directory": "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
};

function NavLink({ href, active, label = labelFor(href) }: { href: Destination; active?: Destination; label?: string }) {
  return <Link prefetch={false} href={href} aria-current={active === href ? "page" : undefined}>
    {href === "/notes" || href === "/bento" ? <ProductMark href={href} /> :
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[href]} /></svg>}
    <span>{label}</span>
  </Link>;
}

function NavGroup({ group: [label, routes], active }: { group: (typeof groups)[number]; active?: Destination }) {
  return <div role="group" aria-label={label} className="paper-group">
    <p>{label}</p>{routes.map(href => <NavLink key={href} href={href} active={active} />)}
  </div>;
}

export function PaperGroups() {
  const active = activeDestination(usePathname());
  return groups.map(group => <NavGroup key={group[0]} group={group} active={active} />);
}

export function ClassicLinks() {
  const active = activeDestination(usePathname());
  return destinations.map(([label, href, icon]) => {
    if (href === creativeGroup[1][0]) return <NavGroup key={href} group={creativeGroup} active={active} />;
    if (creativeGroup[1].some(route => route === href)) return null;
    return <Link key={href} href={href} prefetch={false} aria-current={href === active ? "page" : undefined}>
      {href === "/notes" ? <ProductMark href={href} /> : <span aria-hidden="true">{icon}</span>}{label}
    </Link>;
  });
}

export function PaperMobileLinks() {
  const active = activeDestination(usePathname());
  return paperMobile.map(([label, href]) => <NavLink key={href} href={href} active={active} label={label} />);
}

export function WorkspaceLocation() {
  const active = activeDestination(usePathname());
  return active ? <span className="paper-location paper-only"><b aria-hidden="true">/</b> {labelFor(active)}</span> : null;
}
