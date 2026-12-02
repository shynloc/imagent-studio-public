"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback,useEffect,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { chooseGalleryDensity,columnOptions,useGalleryDensity } from "@/components/notes/gallery-density";
import { DefaultCover } from "@/components/notes/default-cover";
import { ProductMark } from "@/components/app-shell/brand-marks";
import { BentoTheater } from "./bento-theater";
import { StudioTabs,type StudioView } from "./studio-tabs";
import { StudioIndex } from "./studio-index";
import { DossierPanel } from "./dossier-panel";
import type { BentoCard,BentoSource } from "@/modules/bento/types";
import { bentoJson } from "./bento-client";

const ConstellationAtlas=dynamic(()=>import("./constellation").then(m=>m.ConstellationAtlas),{loading:()=><p role="status">正在展开星图…</p>});
export const sourceLabels:Record<BentoSource,string>={upload:"图像收藏",generation:"AI 作品",note:"提示词笔记",detached:"独立灵感"};
export function BentoGallery({collection="",tag="",view="gallery",demo=false}:{collection?:string;tag?:string;view?:StudioView;demo?:boolean}) {
  const router=useRouter(), density=useGalleryDensity(), file=useRef<HTMLInputElement>(null);
  const pending=useRef<AbortController|null>(null), uploading=useRef(false);
  const [cards,setCards]=useState<BentoCard[]>([]),[cursor,setCursor]=useState<string|null>(null);
  const [query,setQuery]=useState(""),[search,setSearch]=useState(""),[busy,setBusy]=useState(false),[upload,setUpload]=useState(false);
  const [failure,setFailure]=useState(""),[uploadError,setUploadError]=useState("");
  useEffect(()=>{const t=setTimeout(()=>setSearch(query.trim()),220);return ()=>clearTimeout(t);},[query]);
  const load=useCallback(async(after?:string)=>{
    if(after && pending.current) return;
    pending.current?.abort(); const controller=new AbortController(); pending.current=controller;
    if(!after){setCards([]);setCursor(null);}
    setBusy(true);setFailure("");
    const p=new URLSearchParams({q:search,collection,tag});if(after)p.set("cursor",after);
    try {
      const {data,meta}=await bentoJson<BentoCard[]>("/api/v1/bento?"+p,{signal:controller.signal});
      if(!controller.signal.aborted){setCards(old=>after?[...old,...data]:data);setCursor(meta?.nextCursor ?? null);}
    }catch(e){if(!controller.signal.aborted)setFailure(e instanceof Error?e.message:"无法读取灵感。");}
    finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
  },[search,collection,tag]);
  useEffect(()=>{
    if(view!=="gallery"&&view!=="theater")return;
    const task=window.setTimeout(()=>void load(),0);
    return ()=>{window.clearTimeout(task);pending.current?.abort();};
  },[load,view]);
  async function capture(image?:File){
    if(!image || uploading.current)return;
    setUploadError("");
    if(image.size>10*1024*1024 || !["image/png","image/jpeg","image/webp"].includes(image.type)){setUploadError("请选择 10 MB 以内的 JPEG、PNG 或 WebP 图片。");return;}
    uploading.current=true; setUpload(true);
    try {
      const title=image.name.replace(/\.[^.]+$/,"").trim().slice(0,200)||"未命名灵感";
      const {data}=await bentoJson<{id:string}>("/api/v1/bento?"+new URLSearchParams({title,collection:collection||""}),{method:"POST",headers:{"content-type":image.type},body:image});
      router.push("/bento/"+data.id);
    }catch(e){setUploadError(e instanceof Error?e.message:"未能收录图片。");}
    finally{uploading.current=false;setUpload(false);if(file.current)file.current.value="";}
  }
  return <section className="notebook-page bento" onDragOver={e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();}}
    onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();void capture(e.dataTransfer.files[0]);}}}
    onPaste={e=>{const f=e.clipboardData.files[0];if(f){e.preventDefault();void capture(f);}}}>
    <header className="bento-heading"><div className="module-identity"><ProductMark href="/bento" /><div><span className="section-kicker">INSPIRATION BENTO</span><h2>灵感 Bento</h2><p>给值得再看一眼的作品，留一页笔记。</p></div></div>
      <button className="primary-action" type="button" disabled={upload} onClick={()=>file.current?.click()}>{upload?"正在收录、提取色卡…":"＋ 收下图片"}</button>
      <input hidden ref={file} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void capture(e.target.files?.[0])}/></header>
    <StudioTabs view={view}/>
    {uploadError?<p role="alert">{uploadError}</p>:null}
    {view==="profile"?<DossierPanel/>:view==="map"?<ConstellationAtlas key={tag} initialTag={tag} demo={demo}/>:view==="collections"?<StudioIndex/>:<>
    <div className="bento-controls"><nav aria-label="灵感范围"><Link aria-current={!collection&&!tag?"page":undefined} href={view==="theater"?"/bento?view=theater":"/bento"}>全部灵感</Link><Link aria-current={collection==="原收藏"?"page":undefined} href={view==="theater"?"/bento?view=theater&collection=原收藏":"/bento?collection=原收藏"}>原收藏</Link>{collection && collection!=="原收藏"?<b>{collection}</b>:null}{tag&&<b>美学标签 · {tag}</b>}</nav>
      <label>查找灵感<input type="search" value={query} maxLength={200} onChange={e=>setQuery(e.target.value)} placeholder="搜索标题或灵感集"/></label>
      {view==="gallery"&&<label>每行卡片<select value={density} onChange={e=>chooseGalleryDensity(e.target.value)}><option value="auto">自动</option>{columnOptions.map(k=><option key={k} value={k}>{k} 张</option>)}</select></label>}</div>
    {view==="gallery"&&<div className="bento-tools bento-gallery-tools"><BentoTheater cards={cards} /><Link href="/favorites?manage=1">批量管理已收藏的提示词 ↗</Link></div>}
    {failure?<p role="alert">{failure} <button onClick={()=>void load(cursor??undefined)}>重试</button> · <Link href="/sign-in?returnTo=/bento">登录</Link></p>:null}
    {view==="theater"?(!busy||cards.length>0?<BentoTheater inline cards={cards}/>:null):<div className="prompt-grid bento-grid" data-columns={density==="auto"?undefined:density} aria-busy={busy}>
      {cards.map(c=><Link className="bento-tile" key={c.id} href={"/bento/"+c.id}><div className="bento-mat">{c.cover?<img loading="lazy" src={c.cover.thumbnailUrl} alt=""/>:<DefaultCover/>}</div>
        {c.cover?.palette?.length ? <div aria-hidden="true" className="bento-color-line">{c.cover.palette.map(hex=><span key={hex} style={{backgroundColor:hex}}/>)}</div> : null}
        <small>{sourceLabels[c.source]}{c.collection && " · "+c.collection}</small><h3>{c.title}</h3></Link>)}
    </div>}
    {!busy && !failure && !cards.length?<p>{search?"没有找到匹配的灵感。":"这里还没有灵感。收下一张图片，或从提示词作品库、AI 画室加入。图片也可以拖到这里，或在此页粘贴。"}</p>:null}
    {busy && !cards.length?<p role="status">正在翻开灵感馆…</p>:null}
    {cursor?<button className="load-more" disabled={busy} onClick={()=>void load(cursor)}>{busy?"正在加载…":"加载更多"}</button>:null}
    </>}
  </section>;
}
