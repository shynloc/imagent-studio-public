/* eslint-disable @next/next/no-img-element */
import type { Ref } from "react";
import type { Dossier } from "@/modules/bento/taste";
import {edition,editionCSS,masthead,plateUrl,reportTitle,subtitle,inference} from "./dossier-edition";
import {stickerInks} from "@/modules/bento/report-reading";
function Sticker({tone,children}:{tone:number;children:string}){
  return <h4><span className="ed-sticker" style={{backgroundColor:stickerInks[tone]}}>{children}</span></h4>;
}
function Tags({values}:{values:string[]}){return <div className="ed-keys">{values.map(k=><span key={k}>{k}</span>)}</div>;}

export function DossierReport({profile,articleRef}:{profile?:Dossier|null;articleRef:Ref<HTMLElement>}){
  const data=profile&&edition(profile);
  return <><style>{editionCSS}</style><article ref={articleRef} className="pn-ed" aria-label={reportTitle}>
    <header className="ed-cover"><div><small className="ed-kicker">{masthead}</small><h3><span className="ed-sticker" style={{backgroundColor:stickerInks[9]}}>{reportTitle}</span></h3><p>{subtitle}</p>
      {data?.author&&<div className="ed-author">{data.author.avatar&&<img alt="作者头像" src={data.author.avatar}/>}<div><b>{data.author.name}</b><nav aria-label="作者社媒">{data.author.links.map((l,i)=><a key={i} href={l.url} target="_blank" rel="noopener noreferrer nofollow">{l.label} ↗</a>)}</nav></div></div>}</div>
      <img src={plateUrl} width="320" height="234" style={{height:"auto"}} alt=""/></header>
    {data&&<div className="ed-body"><section className="ed-overview"><Sticker tone={0}>审美总览</Sticker><Tags values={data.overviewKeys}/><p>{data.summary}</p></section>
      <p className="ed-meta">已保存 · {data.date} · {data.model}<br/>{data.scope}</p>
      {data.palette&&<section className="ed-facts"><Sticker tone={1}>色卡事实</Sticker><Tags values={data.factKeys}/><p>{data.palette.note}</p><ol className="ed-chips">{data.palette.entries.map(({name,count,color,rgb,sampled})=><li key={name}><i aria-hidden="true" style={{backgroundColor:color}}/>{name} · {count} 件<code>{rgb}</code><small>{sampled?"藏品色卡取样":"色系示意色"}</small></li>)}</ol></section>}
      <p className="ed-inference">{inference}</p>
      <div className="ed-grid">{data.sections.map(({number,label,items,keywords},i)=><section className="ed-chapter" key={number}><span aria-hidden="true" className="ed-no">{number}</span><Sticker tone={2+i}>{label}</Sticker>
        <div className="ed-keys">{!profile?.taste.editorial&&<small>阅读线索</small>}{keywords.map(k=><span key={k}>{k}</span>)}</div>
        {i===0&&data.palette&&<div className="ed-preferred-colors">{data.palette.entries.slice(0,4).map(s=><span key={s.name}><i style={{backgroundColor:s.color}}/>{s.name} · {s.rgb} · {s.sampled?"取样":"示意"}</span>)}</div>}
        {items.length?<ul>{items.map((item,i)=><li key={i}>{item}</li>)}</ul>:<p>证据不足</p>}</section>)}</div>
      <section className="ed-brief"><Sticker tone={7}>给创作 AI 的指令</Sticker><Tags values={data.briefKeys}/><p>{data.brief}</p></section>
      <section className="ed-gloss"><Sticker tone={8}>专业词笺</Sticker>{data.terms.length?<dl>{data.terms.map((t,i)=><div key={i}><dt>{t.name}</dt><dd>{t.meaning}</dd></div>)}</dl>:<p>旧档案没有记录相关术语，重新分析后可生成词笺。</p>}</section></div>}
  </article></>;
}
