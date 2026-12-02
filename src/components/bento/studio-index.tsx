"use client";
import { useEffect,useState,useSyncExternalStore,type CSSProperties } from "react";
import {BookSpine} from "./book-spine";
import styles from "./book-shelf.module.css";
import { bentoJson } from "./bento-client";
type Group={name:string;count:number};
const shelfKey="bento:shelf-columns";
let fallback:string|undefined;
function readCols(){try{const v=fallback??localStorage.getItem(shelfKey);return v&&/^[1-6]$/.test(v)?v:"auto";}catch{return fallback??"auto";}}
function subscribe(notify:()=>void){window.addEventListener("storage",notify);window.addEventListener(shelfKey,notify);return()=>{window.removeEventListener("storage",notify);window.removeEventListener(shelfKey,notify);};}
function density(value:string){try{localStorage.setItem(shelfKey,value);fallback=undefined;}catch{fallback=value;}window.dispatchEvent(new Event(shelfKey));}
export function StudioIndex(){
  const [groups,setGroups]=useState<Group[]>([]),[query,setQuery]=useState(""),[name,setName]=useState("");
  const cols=useSyncExternalStore(subscribe,readCols,()=>"auto");
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[reload,setReload]=useState(0);
  useEffect(()=>{const c=new AbortController();
    bentoJson<Group[]>("/api/v1/bento/atlas?view=collections",{signal:c.signal}).then(r=>{
      if(!c.signal.aborted){setGroups(r.data);setReady(true);setError("");}
    }).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();
  },[reload]);
  async function change(action:"create"|"rename"|"remove",target:string){
    const next=action==="rename"?window.prompt("收藏集的新名称",target)?.trim():undefined;
    if(!target||busy||action==="rename"&&(!next||next===target)||action==="remove"&&!confirm("解散这个收藏集？作品与私人笔记会保留，只移除分组。"))return;
    setBusy(true);setError("");
    try{const r=await bentoJson<Group[]>("/api/v1/bento/atlas",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,name:target,next})});
      setGroups(r.data);setName("");}catch(e){setError(e instanceof Error?e.message:"未能更改收藏集。");}finally{setBusy(false);}
  }
  const matches=groups.filter(g=>g.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <div className={"bento-index "+styles.library}>
    <h3>我的收藏集</h3><p>按项目或主题归架。在灵感笔记的编辑页选择收藏集；解散收藏集不会删除作品。</p>
      <form onSubmit={e=>{e.preventDefault();void change("create",name.trim());}}><input aria-label="新收藏集名称" maxLength={80} value={name} placeholder="例如：海岸色彩研究" onChange={e=>setName(e.target.value)}/>
        <button disabled={busy||!name.trim()}>创建收藏集</button></form>
    {error&&<p role="alert">{error} <button onClick={()=>setReload(i=>i+1)}>重试</button></p>}
    {!ready&&!error&&<p role="status">正在整理藏馆…</p>}
    {ready&&<><div className={styles.filters}><label>筛选收藏集 <input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label>每行集数 <select value={cols} onChange={e=>density(e.target.value)}><option value="auto">自动</option>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} 本</option>)}</select></label></div>
      {matches.length>0&&<div className={styles.shelf} aria-label="收藏集书架" style={{"--asked":cols==="auto"?undefined:Number(cols)} as CSSProperties}>{matches.map(g=><BookSpine key={g.name} group={g} busy={busy} change={change}/>)}</div>}
      {!matches.length&&<p>{query?"没有匹配的结果。":"这里还没有收藏集，可以先创建一个空集。"}</p>}</>}
  </div>;
}
