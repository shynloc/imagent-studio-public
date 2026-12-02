"use client";
import {useRef,useState,type FormEvent} from "react";
import {authorSchema,type DossierAuthor} from "@/modules/bento/taste";
import {bentoJson} from "./bento-client";
const empty:DossierAuthor={name:"",avatar:null,links:[]};
async function thumbnail(file:File){
  if(file.size>5*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error("请选择 5 MB 以内的 JPEG、PNG 或 WebP 图片。");
  const src=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=src;await img.decode();
    const side=Math.min(img.naturalWidth,img.naturalHeight),canvas=document.createElement("canvas");canvas.width=canvas.height=192;
    const ctx=canvas.getContext("2d");if(!ctx||!side)throw Error();
    ctx.fillStyle="#faf4e6";ctx.fillRect(0,0,192,192);
    ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,192,192);return canvas.toDataURL("image/jpeg",.86);
  }finally{URL.revokeObjectURL(src);}
}
export function DossierAuthorForm({author,onSave}:{author?:DossierAuthor;onSave:(a:DossierAuthor)=>void}){
  const [draft,set]=useState<DossierAuthor>(author??empty),[busy,working]=useState(false),[reading,loading]=useState(false),[message,say]=useState("");
  const lock=useRef(false);
  async function save(e:FormEvent){
    e.preventDefault();if(lock.current||reading)return;
    const v=authorSchema.safeParse(draft);if(!v.success){say("请检查用户名和社媒信息：每条链接都需要名称和有效的 HTTPS 地址。");return;}
    lock.current=true;working(true);say("");
    try{const r=await bentoJson<DossierAuthor>("/api/v1/bento/dossier",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"author",author:v.data})});
      set(r.data);onSave(r.data);say("已保存，报告和导出将使用这份署名。");
    }catch(err){say(err instanceof Error?err.message:"保存失败。");}finally{working(false);lock.current=false;}
  }
  return <details className="dossier-byline"><summary>编辑报告署名、头像和社媒</summary><form onSubmit={save}><fieldset disabled={busy||reading}>
    <p>以下信息仅用于这份报告及其导出，不改变登录账号，也不会发送给 AI。留空即可匿名。</p>
    <label>报告用户名 <input maxLength={60} value={draft.name} onChange={e=>set({...draft,name:e.target.value})}/></label>
    <label>上传头像 <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
      const f=e.target.files?.[0];e.target.value="";if(!f)return;loading(true);say("");
      try{const avatar=await thumbnail(f);set(v=>({...v,avatar}));say("头像已就绪，保存后生效。");}
      catch{say("无法读取头像，请选择 5 MB 以内的 JPEG、PNG 或 WebP。");}finally{loading(false);}
    }}/></label>
    {draft.avatar&&<button type="button" onClick={()=>set({...draft,avatar:null})}>移除头像</button>}
    {draft.links.map((l,i)=><div className="byline-link" key={i}>
      <label>平台名称 {i+1}<input required maxLength={30} value={l.label} onChange={e=>set({...draft,links:draft.links.map((v,n)=>n===i?{...v,label:e.target.value}:v)})}/></label>
      <label>社媒地址 {i+1}<input required type="url" placeholder="https://…" maxLength={500} value={l.url} onChange={e=>set({...draft,links:draft.links.map((v,n)=>n===i?{...v,url:e.target.value}:v)})}/></label>
      <button type="button" onClick={()=>set({...draft,links:draft.links.filter((_,n)=>n!==i)})}>移除链接 {i+1}</button></div>)}
    {draft.links.length<5&&<button type="button" onClick={()=>set({...draft,links:[...draft.links,{label:"",url:""}]})}>添加社媒链接</button>}
    <button type="submit">{busy?"正在保存…":"保存报告署名"}</button></fieldset><p role="status">{reading?"正在处理头像…":message}</p>
  </form></details>;
}
