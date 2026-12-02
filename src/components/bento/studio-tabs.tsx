import Link from "next/link";
export const bentoViews={gallery:"灵感收藏",collections:"收藏集",map:"美学DNA",profile:"美学档案",theater:"灵感影院"} as const;
export type StudioView=keyof typeof bentoViews;
export function CinemaMark(){return <svg className="cinema-mark" aria-hidden="true" width="22" height="22" viewBox="0 0 32 32" fill="none">
  <path d="m2 8 6 2v13l-6 2zM30 8l-6 2v13l6 2z" stroke="currentColor" strokeWidth="1.6"/>
  <rect x="8.5" y="5.5" width="15" height="21" rx="2" fill="#302b26" stroke="currentColor" strokeWidth="1.5"/>
  <path d="m14 11 6 5-6 5z" fill="#ecc37a"/><path d="M11 8h2m5 0h2m-9 16h2m5 0h2" stroke="#ecc37a"/></svg>;}
export function StudioTabs({view}:{view:StudioView}){return <nav className="bento-tabs" aria-label="灵感工作区">
  {Object.entries(bentoViews).map(([key,label])=><Link key={key} href={key==="gallery"?"/bento":"/bento?view="+key} aria-current={key===view?"page":undefined}>
    {key==="theater"?<CinemaMark/>:null}{label}</Link>)}</nav>;}
