"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { AtlasWork } from "@/modules/bento/types";
import { bentoJson } from "./bento-client";
import { specimens, specimenGroups } from "./atlas-specimens";
import { bentoViews } from "./studio-tabs";
import { LivingField } from "./living-field";
import styles from "./constellation.module.css";

type Group = { name: string; count: number };

const reduceQuery="(prefers-reduced-motion: reduce)";
const watchMotion=(notify:()=>void)=>{
  const query=window.matchMedia(reduceQuery);query.addEventListener("change",notify);
  return ()=>query.removeEventListener("change",notify);
};
const prefersStill=()=>window.matchMedia(reduceQuery).matches;
const serverStill=()=>true;
type MotionControls={ playing:boolean; toggle:()=>void };
function Photo({ work }: { work: AtlasWork }) {
  const [broken, setBroken] = useState(false);
  return work.thumbnail && !broken
    ? <img src={work.thumbnail} alt="" decoding="async" draggable={false} onError={() => setBroken(true)} />
    : <span className={styles.monogram} aria-hidden="true">{Array.from(work.title)[0] || "✦"}</span>;
}
function useAtlasRead<T>(url: string, retry: number, enabled = true) {
  const [result, setResult] = useState<{ url: string; retry: number; data?: T; cursor?: string | null; error?: string }>();
  useEffect(() => {
    if (!enabled) return;
    const c = new AbortController();
    bentoJson<T>(url, { signal: c.signal }).then(r => {
      if (!c.signal.aborted) setResult({ url, retry, data: r.data, cursor: r.meta?.nextCursor });
    }).catch(err => {
      if (!c.signal.aborted) setResult({ url, retry, error: err instanceof Error ? err.message : "未能打开地图。" });
    });
    return () => c.abort();
  }, [url, retry, enabled]);
  return result?.url === url && result.retry === retry ? result : undefined;
}

function Plate({ works, tag, chooseTag, number, demo, motion,total }: {
  total:number;
  works: AtlasWork[]; tag: string; chooseTag: (name: string) => void; number: number; demo: boolean; motion:MotionControls;
}) {
  const [selected, setSelected] = useState(0);
  const focus = works[selected];
  if (!focus) return <p role="status">这页暂时没有可见作品。可以换一条线索，或返回上一图版。</p>;
  const extra = works.map((w, i) => i === selected ? [] : w.labels.filter(t => t !== tag && focus.labels.includes(t)));
  return <div className={styles.spread}>
    <div id="dna-field" className={styles.field}>
      <div className={styles.dateline}><span>FIG. {String(number).padStart(2,"0")} / 漂浮星群</span>
        <button type="button" className={styles.motion} onClick={motion.toggle}>{motion.playing?"Ⅱ 暂停悬浮":"▷ 开启悬浮"}</button></div>
      <LivingField works={works} total={total} selected={selected} tag={tag} playing={motion.playing} onSelect={setSelected} photo={w=><Photo work={w}/>}/>
      <div className={styles.legend}><span><i/> 共有当前标签</span><span><i/> 另有共同标签</span><span>轻点聚焦 · 拖动作品</span></div>
    </div>
    <aside className={styles.inspector} aria-label="作品关系">
      <small className={styles.eyebrow}>FIELD NOTES &nbsp;/&nbsp; 观测手记</small>
      <div key={focus.id} className={styles.specimen}><Photo work={focus}/></div>
      {focus.palette.length>0 && <div className={styles.swatches} aria-label="作品色卡">{focus.palette.map((c,i)=><span key={i} style={{background:c}} title={c}/>)}</div>}
      <h4 aria-live="polite">{demo ? focus.title : <Link href={"/bento/"+focus.id}>{focus.title} ↗</Link>}</h4>
      <p>与本图版作品共享 <b>#{tag}</b>。{extra.some(v=>v.length) ? "沿虚线探索更多交集：" : "选择其他作品，或沿标签前往下一片星群。"}</p>
      {extra.some(v=>v.length) && <div className={styles.crossings}>{extra.map((tags,i)=>tags.length>0 && <button key={works[i].id} onClick={()=>setSelected(i)}>
        <b>↝ {works[i].title}</b><span>{tags.join(" · ")}</span></button>)}</div>}
      {focus.labels.some(t=>t!==tag) && <div className={styles.pivots}>{focus.labels.filter(t=>t!==tag).map(t=><button type="button" key={t} onClick={()=>chooseTag(t)}>#{t} ↗</button>)}</div>}
    </aside>
  </div>;
}
function Thread({ tag, total, chooseTag, demo, motion }: { tag: string; total: number; chooseTag: (name: string) => void; demo: boolean; motion:MotionControls }) {
  const [pages, setPages] = useState<(string|null)[]>([null]);
  const [retry, setRetry] = useState(0);
  const query = new URLSearchParams({view:"thread",tag});
  const cursor = pages.at(-1);
  if (cursor) query.set("cursor", cursor);
  const live = useAtlasRead<AtlasWork[]>("/api/v1/bento/atlas?"+query, retry, !demo);
  const samples=useMemo(()=>demo?specimens.filter(w=>w.labels.includes(tag)):null,[tag,demo]);
  const read = samples ? {data:samples,cursor:null,error:undefined} : live;
  return <section className={styles.thread}>
    <div className={styles.threadHead}><div><small className={styles.eyebrow}>CONSTELLATION &nbsp;/&nbsp; 当前星群</small><h3>由「{tag}」相连</h3></div>
      {demo ? <small>示例图版 · {total} 件</small> : <Link href={"/bento?"+new URLSearchParams({tag})}>全部 {total} 件作品 ↗</Link>}</div>
    {read?.error ? <p role="alert">{read.error} <button onClick={()=>setRetry(r=>r+1)}>重试读取作品</button></p> :
      read?.data ? <Plate key={cursor??"first"} works={read.data} total={total} tag={tag} chooseTag={chooseTag} number={pages.length} demo={demo} motion={motion}/> :
      <p role="status" className={styles.loading}>正在显影这片星群…</p>}
    <div className={styles.plateFoot}><small>每版最多六件 · 关系来自美学标签与原笔记标签</small>
      <div><button disabled={pages.length===1} onClick={()=>setPages(old=>old.slice(0,-1))}>← 上一版</button>
      <span>图版 {String(pages.length).padStart(2,"0")}</span>
      <button disabled={!read?.cursor} onClick={()=>{const next=read?.cursor;if(next)setPages(old=>old.at(-1)===next?old:[...old,next]);}}>下一版 →</button></div></div>
  </section>;
}

export function ConstellationAtlas({ initialTag, demo=false }: { initialTag: string; demo?:boolean }) {
  const reduced=useSyncExternalStore(watchMotion,prefersStill,serverStill);
  const [motionChoice,setMotionChoice]=useState<boolean|null>(null);
  const playing=motionChoice??!reduced;
  const root=useRef<HTMLElement>(null);
  const [browser,setBrowser]=useState<{fullscreen:boolean}|null>(null),[expanded,setExpanded]=useState(false),[expandError,setExpandError]=useState("");
  useEffect(()=>{
    setBrowser({fullscreen:Boolean(document.fullscreenEnabled && root.current?.requestFullscreen)});
    const sync=()=>setExpanded(document.fullscreenElement===root.current);
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);
  async function expand(){
    try {setExpandError(""); if(document.fullscreenElement===root.current)await document.exitFullscreen();else await root.current?.requestFullscreen();}
    catch {setExpandError("当前浏览器未能进入全屏，可以继续在此页探索。");}
  }
  const [choice,setChoice]=useState(initialTag), [query,setQuery]=useState(""), [all,setAll]=useState(false), [retry,setRetry]=useState(0);
  const live=useAtlasRead<Group[]>("/api/v1/bento/atlas?view=map",retry,!demo);
  const read=demo?{data:specimenGroups,error:undefined}:live;
  const groups=read?.data??[];
  const current=groups.find(g=>g.name===choice)??groups[0];
  const matches=groups.filter(g=>g.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const first=matches.slice(0,8);
  const shown=all||query.trim()?matches:current&&!first.includes(current)?[...first.slice(0,7),current]:first;
  function choose(name:string) {
    setChoice(name); setQuery("");
    const url=new URL(window.location.href); url.searchParams.set("view","map"); url.searchParams.set("tag",name);
    window.history.replaceState(null,"",url);
  }
  return <section ref={root} className={styles.atlas} aria-label={bentoViews.map}>
    <header className={styles.mast}><div><small className={styles.eyebrow}>BENTO OBSERVATORY &nbsp; / &nbsp; PLATE SERIES 01</small>
      <h2>{bentoViews.map} <em lang="en">Aesthetic DNA</em></h2><p>沿着共同的标签，读出你收藏里的美学脉络。</p></div>
      <div className={styles.mastActions}>{browser?.fullscreen&&<button type="button" aria-pressed={expanded} onClick={()=>void expand()}>{expanded?"退出全屏":"⛶ 全屏观测"}</button>}
        <div className={styles.seal} aria-hidden="true"><i>✴</i><span>私人观测站</span></div></div></header>
    {expandError&&<p role="status">{expandError}</p>}
    {demo&&<p className={styles.demo}>公开示例 · 六幅原创版画，不是你的收藏。 <Link href="/bento?view=map">返回我的{bentoViews.map} →</Link></p>}
    {read?.error ? <p role="alert">{read.error} <button onClick={()=>setRetry(r=>r+1)}>重试</button> · <Link href="/bento?view=map&demo=1">先探索示例星图</Link></p> :
     !read?.data ? <p role="status" className={styles.loading}>正在展开星图…</p> :
     !current ? <div className={styles.empty}><span>✧</span><h3>第一条星轨，始于一个标签</h3><p>打开一件灵感作品，在「编辑笔记 → 美学标签」添加词汇。带有相同标签的作品会在这里相遇。</p><Link href="/bento">去灵感收藏 →</Link> · <Link href="/bento?view=map&demo=1">先探索示例星图</Link></div> :
     <><div className={styles.index}><div className={styles.indexHead}><strong>线索索引 <small>/ {groups.length}</small></strong>
        <input type="search" aria-label="筛选标签" placeholder="搜索美学标签…" disabled={!browser} value={query} onChange={e=>setQuery(e.target.value)}/></div>
        <div className={styles.tags}>{shown.map(g=><button key={g.name} aria-pressed={g.name===current.name} onClick={()=>choose(g.name)}>{g.name} <small>{g.count}</small></button>)}
          {!query.trim()&&matches.length>8&&<button onClick={()=>setAll(v=>!v)}>{all?"收起":"展开全部"} {all?"−":"+"}</button>}
          {shown.length===0&&<small role="status">没有匹配的标签。清除搜索可查看全部线索。</small>}</div></div>
      {choice&&!groups.some(g=>g.name===choice)&&<p role="status">原标签已不在这份索引中，已显示「{current.name}」。</p>}
      <Thread key={current.name} tag={current.name} total={current.count} chooseTag={choose} demo={demo} motion={{playing,toggle:()=>setMotionChoice(!playing)}}/></>}
  </section>;
}
