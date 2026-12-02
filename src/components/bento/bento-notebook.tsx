"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect,useRef,useState } from "react";
import { DefaultCover } from "@/components/notes/default-cover";
import { ReversePromptDialog } from "@/components/ai/reverse-prompt-workbench";
import { storePromptHandoff } from "@/modules/sync/prompt-handoff";
import type { BentoDetail } from "@/modules/bento/types";
import { bentoJson } from "./bento-client";
import { sourceLabels } from "./bento-gallery";
import { AnalysisPanel } from "./analysis-panel";
import { PaletteEditor } from "./palette-editor";
import { RelatedEntries } from "./related-entries";

type Draft=Pick<BentoDetail,"title"|"collection"|"style"|"interpretation"|"memory"|"creativePrompt"|"stylePrompt"|"negativePrompt"|"customPalette"|"aestheticTags">;
function fields(d:BentoDetail):Draft {
  const {title,collection,style,interpretation,memory,creativePrompt,negativePrompt,customPalette}=d;
  return {title,collection,style,interpretation,memory,creativePrompt,stylePrompt:d.stylePrompt??"",negativePrompt,customPalette,aestheticTags:d.aestheticTags??[]};
}
function ReturnLink(){return <Link className="bento-return" href="/bento"><span aria-hidden="true">←</span> 返回灵感 Bento</Link>;}
const sections=[["memory","个人记忆","Personal Connection"],["style","艺术风格","Art Style"],["interpretation","美学解读","Interpretation"],
  ["creativePrompt","原图复现提示词","Reconstruction Prompt"],["stylePrompt","风格提示词","Style Recipe"],["negativePrompt","负面提示词","Negative Prompt"]] as const;

export function BentoNotebook({id:lookupId,fromNote=false}:{id:string;fromNote?:boolean}){
  const router=useRouter();
  const [d,setD]=useState<BentoDetail|null>(null),[draft,setDraft]=useState<Draft|null>(null),[index,setIndex]=useState(0);
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false),[editing,setEditing]=useState(false),[reverse,setReverse]=useState(false);
  const [palette,setPalette]=useState<string[]>([]),[paletteStatus,setPaletteStatus]=useState(""),[retry,setRetry]=useState(0);
  const lock=useRef(false), cache=useRef(new Map<string,string[]>());
  const dirty=!!(d && draft && JSON.stringify(draft)!==JSON.stringify(fields(d)));
  const id=d?.id ?? lookupId;
  const [shelves,setShelves]=useState<{name:string}[]>([]);
  useEffect(()=>{if(!editing)return;const c=new AbortController();
    bentoJson<{name:string}[]>("/api/v1/bento/atlas?view=collections",{signal:c.signal}).then(r=>{if(!c.signal.aborted)setShelves(r.data);}).catch(()=>{});
    return()=>c.abort();},[editing]);
  useEffect(()=>{const c=new AbortController();
    bentoJson<BentoDetail>("/api/v1/bento/"+lookupId+(fromNote?"?from=note":""),{signal:c.signal}).then(({data})=>{if(!c.signal.aborted){setD(data);setDraft(fields(data));}})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});return ()=>c.abort();
  },[lookupId,fromNote]);
  useEffect(()=>{
    if(!dirty)return;
    const unload=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};
    const follow=(e:MouseEvent)=>{const a=e.target instanceof Element?e.target.closest("a[href]"):null;
      if(a && !window.confirm("尚有未保存的灵感笔记，确定离开吗？")){e.preventDefault();e.stopPropagation();}};
    window.addEventListener("beforeunload",unload);document.addEventListener("click",follow,true);
    return ()=>{window.removeEventListener("beforeunload",unload);document.removeEventListener("click",follow,true);};
  },[dirty]);
  const image=d?.images[index];
  useEffect(()=>{
    const c=new AbortController();const saved=image?.palette ?? (image ? cache.current.get(image.objectKey):undefined);
    setPalette(saved ?? []);setPaletteStatus("");
    if(image && !saved){
      setPaletteStatus("正在从图片中取色…");
      bentoJson<string[]>(`/api/v1/bento/${id}/image?index=${index}&palette=1`,{signal:c.signal}).then(({data})=>{
        if(!c.signal.aborted){cache.current.set(image.objectKey,data);setPalette(data);setPaletteStatus(data.length?"":"图片没有可提取的颜色。");}
      }).catch(()=>{if(!c.signal.aborted)setPaletteStatus("原图暂不可读，取色失败。");});
    }
    return ()=>c.abort();
  },[id,image,index,retry]);
  if(!d || !draft)return <section className="bento"><ReturnLink/><p role="status">{message || "正在打开灵感笔记…"}</p></section>;
  const entry=d, values=draft;
  const update=<K extends keyof Draft>(key:K,value:Draft[K])=>{if(!lock.current)setDraft(old=>old?{...old,[key]:value}:old);};
  const colors=values.customPalette.length?values.customPalette:palette;
  async function save(){
    if(lock.current)return;
    if((values.aestheticTags?.length??0)>20||values.aestheticTags?.some(t=>t.length>60)){setMessage("最多 20 个美学标签，每个不超过 60 字。");return;}
    lock.current=true;setBusy(true);setMessage("");
    try{await bentoJson("/api/v1/bento/"+id,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({...values,version:entry.version})});
      setD({...entry,...values,version:entry.version+1});setEditing(false);setMessage("灵感笔记已保存。");
    }catch(e){setMessage(e instanceof Error?e.message:"保存失败，输入仍保留。");}
    finally{lock.current=false;setBusy(false);}
  }
  async function remove(){
    if(lock.current||!window.confirm("移除此条灵感及其私人批注？原提示词笔记、生成作品和图片文件不会删除。"))return;
    lock.current=true;setBusy(true);
    try{await bentoJson("/api/v1/bento/"+id+"?version="+entry.version,{method:"DELETE"});router.replace("/bento");}
    catch(e){setMessage(e instanceof Error?e.message:"移除失败。");lock.current=false;setBusy(false);}
  }
  async function copy(text:string){try{await navigator.clipboard.writeText(text);setMessage("已复制。");}catch{setMessage("浏览器未允许复制，可以直接选择文字。");}}
  function create(mode:"color"|"image"|"prompt"|"style"){
    if(dirty && !window.confirm("笔记还有未保存的内容。继续前往 AI 画室？"))return;
    try{
      const prompt=mode==="style"?values.stylePrompt:mode==="color"?"使用以下配色创作："+colors.join("、") : values.creativePrompt || entry.originalPrompt || "参考这张作品，创作新的画面。";
      const token=storePromptHandoff("imagehub",prompt,mode==="color"||mode==="style"?"":values.negativePrompt);
      const params=new URLSearchParams({handoff:token});
      if(mode==="image"){params.set("bento",id);params.set("index",String(index));}
      router.push("/imagehub?"+params);
    }catch{setMessage("无法准备画室草稿，请检查浏览器存储或缩短提示词。");}
  }
  return <article className="bento bento-book"><header className="bento-heading"><div><ReturnLink/><h2>灵感笔记 <i>Aesthetic Note</i></h2></div>
    <div className="bento-tools">{editing?<><button disabled={busy} onClick={()=>{if(!dirty||confirm("放弃本次编辑？")){setEditing(false);setDraft(fields(entry));}}}>取消</button><button className="primary-action" disabled={busy||!values.title.trim()} onClick={save}>{busy?"保存中…":"保存笔记"}</button></>:<button onClick={()=>setEditing(true)}>编辑笔记</button>}</div></header>
    <div className="bento-spread"><div className="bento-plate">
      <div className="bento-art">{image?<img src={image.displayUrl} alt={entry.title}/>:<DefaultCover/>}</div>
      {entry.images.length>1?<div className="bento-strip">{entry.images.map((img,i)=><button key={img.objectKey+i} aria-pressed={i===index} aria-label={`查看第 ${i+1} 张图`} onClick={()=>setIndex(i)}><img src={img.thumbnailUrl} alt=""/></button>)}</div>:null}
      <dl><dt>收录来源</dt><dd>{sourceLabels[entry.source]}</dd><dt>收录日期</dt><dd>{new Date(entry.createdAt).toLocaleDateString("zh-CN")}</dd>
        {image?<><dt>图像尺寸</dt><dd>{image.width} × {image.height}</dd></>:null}
        {typeof entry.provenance.model==="string"?<><dt>模型</dt><dd>{entry.provenance.model}</dd></>:null}
        {typeof entry.provenance.sourceUrl==="string"?<><dt>原始出处</dt><dd>{entry.provenance.sourceUrl}</dd></>:null}
        <dt>灵感集</dt><dd>{editing?<><input aria-label="灵感集" list="bento-shelves" maxLength={80} value={values.collection} onChange={e=>update("collection",e.target.value)}/><datalist id="bento-shelves">{shelves.map(s=><option value={s.name} key={s.name}/>)}</datalist></>:entry.collection?<Link href={"/bento?"+new URLSearchParams({collection:entry.collection})}>{entry.collection}</Link>:"未分集"}</dd></dl>
      {entry.noteId?<Link href={`/notes/${entry.noteId}/edit`}>打开原提示词笔记 ↗</Link>:null}
    </div><div className="bento-page"><small>FIELD NOTES ／ 灵感档案</small>
      {editing?<input aria-label="灵感标题" maxLength={200} value={values.title} onChange={e=>update("title",e.target.value)}/>:<h1>{entry.title}</h1>}
      <section><h3>色彩档案 <i>Color Palette</i></h3>
        <div className="bento-swatches">{palette.map(col=><button key={col} title={"复制 "+col} onClick={()=>copy(col)}><span style={{backgroundColor:col}}/>{col}</button>)}</div>
        {paletteStatus?<small>{paletteStatus} {paletteStatus.includes("失败")?<button onClick={()=>setRetry(v=>v+1)}>重试</button>:null}</small>:null}
        {!image?<small>这条灵感还没有配图。</small>:null}
        {palette.length>0?<button onClick={()=>copy(palette.join(" "))}>复制原始色卡</button>:null}
        {editing ? <PaletteEditor colors={values.customPalette} original={palette} disabled={busy} onChange={value=>update("customPalette",value)}/> :
          values.customPalette.length>0 && <div><h4>我的创作配色</h4><div className="bento-swatches">{values.customPalette.map((c,i)=><button key={i} onClick={()=>copy(c)}><span style={{backgroundColor:c}}/>{c}</button>)}</div></div>}
      </section>
      <section><h3>美学标签 <i>Threads</i></h3>
        {editing&&<label>用逗号分隔，每条笔记最多 20 个标签<input aria-label="美学标签" className="bento-tag-input" disabled={busy} defaultValue={values.aestheticTags?.join("，")} placeholder="例如：复古印刷，暖色调，留白" onChange={e=>update("aestheticTags",[...new Set(e.target.value.split(/[,，;；、]/).map(t=>t.trim()).filter(Boolean))])}/></label>}
        <div className="bento-thread-links">{[...new Set([...entry.tags,...values.aestheticTags??[]])].map(t=><Link key={t} href={"/bento?"+new URLSearchParams({view:"map",tag:t})}>#{t}</Link>)}</div>
        {!editing&&!entry.tags.length&&!values.aestheticTags?.length&&<small>编辑笔记并添加标签，即可把作品连到美学DNA。</small>}</section>
      {editing?<AnalysisPanel key={id+":"+index} id={id} index={index} available={!!image} busy={busy} values={values}
        apply={v=>{setDraft(old=>old?{...old,...v}:old);setMessage("已写入编辑草稿；保存笔记后生效。");}}/>:null}
      <p className="bento-prompt-hint">原图复现描述画面本身，尽量接近原作；风格提示词只保留画法，可在画室替换主体、添加描述或上传自己的垫图。</p>
      {sections.map(([k,name,en])=><section key={k}><h3>{name} <i>{en}</i></h3>{editing?<textarea aria-label={name} value={values[k]} disabled={busy} maxLength={k==="creativePrompt"?50000:k==="style"?4000:k==="negativePrompt"?8000:20000} onChange={ev=>update(k,ev.target.value)}/>:<p className={k==="memory"?"bento-memory":undefined}>{values[k] || (k==="creativePrompt"?entry.originalPrompt:"") || (k==="memory"?"为什么想把它留下？":"待补充")}</p>}</section>)}
      <div className="bento-tools"><button disabled={!image} onClick={()=>setReverse(true)}>从这张图反推提示词</button><button disabled={!colors.length} onClick={()=>create("color")}>只用配色创作</button><button disabled={!image} onClick={()=>create("image")}>用作参考图</button><button disabled={!values.creativePrompt && !entry.originalPrompt} onClick={()=>create("prompt")}>按原图复现</button><button disabled={!values.stylePrompt} onClick={()=>create("style")}>沿用风格创作</button></div>
    </div></div>
    {message?<p role="status" className="bento-feedback">{message}</p>:null}
    {!editing && entry.collection && <RelatedEntries key={id+":"+entry.collection} collection={entry.collection} id={id}/>}
    {!editing?<button type="button" disabled={busy} onClick={remove}>从灵感 Bento 移除</button>:null}
    {reverse && image?<ReversePromptDialog initialSource={{imageUrl:image.displayUrl}} onClose={()=>setReverse(false)} onUse={v=>{setDraft({...values,creativePrompt:v.prompt,negativePrompt:v.negativePrompt});setEditing(true);setReverse(false);setMessage("反推结果已放入草稿，保存后才会写入。");}}/>:null}
  </article>;
}
