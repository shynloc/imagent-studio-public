"use client";
import { useEffect,useRef,useState } from "react";
import { exportDossier,type StudioState,type Dossier } from "@/modules/bento/taste";
import { DossierReport } from "./dossier-report";
import { DossierAuthorForm } from "./dossier-author";
import { bentoJson } from "./bento-client";
const url="/api/v1/bento/dossier";
const post=<T,>(body:unknown)=>bentoJson<T>(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(r=>r.data);
export function DossierPanel(){
  const [state,set]=useState<StudioState|null>(null),[mode,setMode]=useState<Dossier["mode"]>("visual"),[agreed,consent]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState(""),[retry,setRetry]=useState(0);
  const active=useRef(false),mounted=useRef(true),pause=useRef(false);
  const article=useRef<HTMLElement>(null),exporting=useRef(false);
  const [formatting,setFormatting]=useState("");
  useEffect(()=>{mounted.current=true;const c=new AbortController();
    bentoJson<StudioState>(url,{signal:c.signal}).then(r=>{if(!c.signal.aborted)set(r.data);}).catch(e=>{if(!c.signal.aborted)setError(e.message);});
    return()=>{mounted.current=false;pause.current=true;c.abort();};
  },[retry]);
  async function run(){
    if(!state||active.current||(!state.run&&!agreed))return;
    active.current=true;pause.current=false;setBusy(true);setError("");setMessage("");
    try{
      let job=state.run??await post<StudioState["run"]>({action:"start",mode,consent:agreed});
      const initial=job;
      if(mounted.current){consent(false);set(s=>s&&({...s,run:initial}));}
      while(job&&mounted.current&&!pause.current){
        const step:Pick<StudioState,"profile"|"run">=await post({action:"next",id:job.id,offset:job.offset});
        job=step.run;
        if(mounted.current)set(s=>s&&({...s,run:step.run,profile:step.profile??s.profile}));
      }
      if(mounted.current)setMessage(job?"进度已保存，可以稍后继续。":"分析结束；可导出已完成的档案。");
    }catch(e){if(mounted.current){setError(e instanceof Error?e.message:"分析失败，可稍后继续。");setRetry(r=>r+1);}}
    finally{active.current=false;if(mounted.current)setBusy(false);}
  }
  async function discard(){if(!state?.run||busy||!confirm("放弃本次未完成的分析？上一份完整档案会保留。"))return;
    setBusy(true);try{await post({action:"discard",id:state.run.id});set(s=>s&&({...s,run:null}));}catch(e){setError(e instanceof Error?e.message:"操作失败");}finally{setBusy(false);}
  }
  function download(format:"md"|"json"){if(!state?.profile)return;
    const blob=new Blob([exportDossier(state.profile,format)],{type:format==="json"?"application/json;charset=utf-8":"text/markdown;charset=utf-8"});
    const src=URL.createObjectURL(blob),a=document.createElement("a");a.href=src;a.download="我的美学档案-"+state.profile.completedAt.slice(0,10)+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(src),1500);
  }
  async function artwork(format:"png"|"pdf"|"html"){
    if(!state?.profile||!article.current||exporting.current)return;
    exporting.current=true;setFormatting(format);setMessage("");
    const target=article.current,profile=state.profile;
    try{const {downloadEdition}=await import("./dossier-download");await downloadEdition(format,profile,target);setMessage(format.toUpperCase()+" 下载已开始。");}
    catch(e){setMessage(e instanceof Error?e.message:"导出失败，请重试。");}
    finally{exporting.current=false;setFormatting("");}
  }
  return <div className="taste-dossier">{state?.profile&&<DossierAuthorForm author={state.profile.author} onSave={author=>set(s=>s?.profile?{...s,profile:{...s.profile,author}}:s)}/>}<DossierReport profile={state?.profile} articleRef={article}/>
    {state?.profile&&<div className="bento-tools edition-tools" aria-busy={!!formatting}>
      {(["png","pdf","html"] as const).map(f=><button key={f} type="button" disabled={!!formatting} onClick={()=>void artwork(f)}>{formatting===f?"正在排印…":"导出 "+f.toUpperCase()}</button>)}
      <button onClick={()=>navigator.clipboard.writeText(state.profile!.taste.brief).then(()=>setMessage("创作指令已复制。")).catch(()=>setMessage("复制未获许可，可直接选择文字。"))}>复制创作指令</button>
      <button onClick={()=>download("json")}>导出 JSON</button><button onClick={()=>download("md")}>导出 Markdown</button></div>}
    {message&&<p role="status">{message}</p>}
    {error&&<p role="alert">{error} <button onClick={()=>{setError("");setRetry(i=>i+1);}}>刷新状态</button></p>}
    {!state&&!error&&<p role="status">正在打开档案…</p>}
    {state&&<><section className="taste-consent"><strong>{state.total} 件可见收藏</strong>
      {!state.run?<><label>分析方式 <select value={mode} disabled={busy} onChange={e=>{setMode(e.target.value as Dossier["mode"]);consent(false);}}>
        <option value="visual">看图与文字 · 图片反推模型</option><option value="text">仅文字与色卡 · 提示词优化模型</option></select></label>
        <p>不会发送个人记忆、来源链接或完整提示词字段。看图模式每件至多发送一张缩略图；图中文字和你写入美学描述的内容也会被模型看到。分析不会生图。</p>
        <label><input type="checkbox" checked={agreed} onChange={e=>consent(e.target.checked)}/> 同意向我的模型发送{mode==="visual"?"封面缩略图和美学描述":"标签、色卡和美学描述"}，预计最多 {Math.ceil(state.total/(mode==="visual"?6:24))} 次模型请求，可能产生费用。</label>
        <button className="primary-action" disabled={busy||!agreed||!state.total} onClick={run}>{busy?"正在准备…":state.profile?"重新建立档案":"AI 建立美学档案"}</button></>:
        <><p role="status">已处理 {state.run.offset} / {state.run.total} 件 · {state.run.mode==="visual"?"看图与文字":"仅文字与色卡"}</p><progress max={state.run.total} value={state.run.offset}/>
        {busy?<button onClick={()=>{pause.current=true;setMessage("本批完成后暂停。");}}>本批完成后暂停</button>:<><button onClick={run}>继续分析</button> <button onClick={discard}>放弃本次分析</button></>}</>}</section>
      </>}
  </div>;
}
