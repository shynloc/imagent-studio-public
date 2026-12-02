"use client";
import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import { analysisLabels, type AnalysisField, type BentoAnalysis } from "@/modules/bento/analysis";
import { bentoJson } from "./bento-client";

const keys=Object.keys(analysisLabels) as AnalysisField[];
export function AnalysisPanel({id,index,available,busy,values,apply}:{
  id:string;index:number;available:boolean;busy:boolean;values:BentoAnalysis;apply:(v:Partial<BentoAnalysis>)=>void;
}){
  const [result,setResult]=useState<BentoAnalysis|null>(null),[choices,setChoices]=useState<Partial<Record<AnalysisField,boolean>>>({});
  const selected=keys.filter(k=>choices[k]??!values[k].trim());
  const [pending,setPending]=useState(false),[error,setError]=useState("");
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function analyze(){
    if(active.current || !available)return;
    const ctrl=new AbortController(); active.current=ctrl;
    setPending(true);setError("");setResult(null);
    try{
      const {data}=await bentoJson<BentoAnalysis>(`/api/v1/bento/${id}/analysis?index=${index}`,{method:"POST",signal:ctrl.signal});
      if(!ctrl.signal.aborted){setResult(data);setChoices({});}
    }catch(e){if(!ctrl.signal.aborted)setError(e instanceof Error?e.message:"分析失败，原文未修改。");}
    finally{if(active.current===ctrl){active.current=null;setPending(false);}}
  }
  return <section className="bento-analysis"><h3>AI 分析 <i>Visual Study</i></h3>
    <p>{available?`仅把第 ${index+1} 张图发给你配置的图片反推模型，不发送个人记忆。`:"这条笔记没有配图，仍可手动编辑。"}</p>
    <button type="button" aria-busy={pending} disabled={pending||busy||!available} onClick={analyze}>{pending?"正在分析图像…":result?"重新分析":"AI 分析当前图片"}</button>
    {pending?<button type="button" onClick={()=>{active.current?.abort();active.current=null;setPending(false);}}>取消分析</button>:null}
    {error?<p role="alert">{error} · <Link href="/settings/ai">模型设置</Link></p>:null}
    {result?<div><p>请选择要写入草稿的建议。已有内容默认不选，未保存前不会修改笔记。</p>
      {keys.map(k=><label key={k}><span><input aria-label={"采用"+analysisLabels[k]} type="checkbox" checked={selected.includes(k)} onChange={e=>setChoices(old=>({...old,[k]:e.target.checked}))}/>{analysisLabels[k]}{values[k]?" · 将替换现有内容":""}</span><small>{result[k]}</small></label>)}
      <button type="button" disabled={busy||!selected.length} onClick={()=>{apply(Object.fromEntries(selected.map(k=>[k,result[k]])));setResult(null);}}>采用所选建议（{selected.length}）</button>
      <button type="button" onClick={()=>setResult(null)}>放弃建议</button></div>:null}
  </section>;
}
