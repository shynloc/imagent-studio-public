"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import { DefaultCover } from "@/components/notes/default-cover";
import type { BentoCard } from "@/modules/bento/types";
import { CinemaMark } from "./studio-tabs";

function Screen({cards,start,close}:{cards:BentoCard[];start:number;close?:()=>void}){
  const stage=useRef<HTMLDivElement>(null),touch=useRef<number|null>(null);
  const [selected,select]=useState(start),[full,setFull]=useState(false),[hint,setHint]=useState("");
  const n=cards.length,index=n?selected%n:0,current=cards[index];
  useEffect(()=>{function sync(){setFull(!!stage.current&&document.fullscreenElement===stage.current);}
    document.addEventListener("fullscreenchange",sync);return()=>document.removeEventListener("fullscreenchange",sync);},[]);
  const move=(delta:number)=>{if(n>1)select((index+delta+n)%n);};
  async function fullscreen(){try{
    if(document.fullscreenElement===stage.current)await document.exitFullscreen();
    else if(stage.current?.requestFullscreen)await stage.current.requestFullscreen();
    else setHint("当前浏览器不提供网页全屏，请使用浏览器的全屏功能。");
  }catch{setHint("浏览器未允许全屏。仍可使用方向键或左右滑动。");}}
  // Never render more than five covers; preserve each card's identity as it moves.
  const offsets=n<=1?[0]:n===2?[0,1]:n===3?[-1,0,1]:n===4?[-1,0,1,2]:[-2,-1,0,1,2];
  return <div ref={stage} tabIndex={0} className="cinema-screen" role="region" aria-label="Cover Flow 放映台" onKeyDown={e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1);}
    if(e.key==="Escape"&&document.fullscreenElement===stage.current){e.preventDefault();e.stopPropagation();void document.exitFullscreen().catch(()=>{});}
  }}><header><strong><CinemaMark/> 灵感影院</strong><div><button onClick={fullscreen}>{full?"退出全屏":"全屏播放"}</button> {close&&<button onClick={close}>关闭影院</button>}</div></header>
    {current?<><div className="coverflow" onTouchStart={e=>{touch.current=e.touches[0]?.clientX??null;}} onTouchCancel={()=>{touch.current=null;}}
      onTouchEnd={e=>{const delta=(e.changedTouches[0]?.clientX??0)-(touch.current??0);if(touch.current!==null&&Math.abs(delta)>50)move(delta<0?1:-1);touch.current=null;}}>
      {offsets.map(offset=>{const pos=(index+offset+n)%n,card=cards[pos];
        return <button type="button" key={card.id} className="cinema-cover" data-slot={offset} aria-label={offset?"切换到 "+card.title:"当前作品："+card.title}
          tabIndex={offset?-1:0} onClick={()=>select(pos)}>{card.cover?<img src={offset?card.cover.thumbnailUrl:card.cover.displayUrl} alt="" draggable={false}/>:<DefaultCover/>}</button>;
      })}</div><p className="cinema-caption" aria-live="polite"><small>{index+1} / {n}</small><Link href={"/bento/"+current.id}>{current.title} ↗</Link></p>
      <div className="glass-controls"><button aria-label="上一条" disabled={n<2} onClick={()=>move(-1)}>←</button>
        <button disabled={n<2} onClick={()=>move(1+Math.floor(Math.random()*(n-1)))}>✧ 随机灵感</button>
        <button aria-label="下一条" disabled={n<2} onClick={()=>move(1)}>→</button></div></>:<p>还没有可放映的灵感。先在灵感收藏里收下一件作品。</p>}
    <small>{hint||"左右键或滑动切换 · Esc 退出全屏"}</small>
  </div>;
}
export function BentoTheater({cards,inline=false}:{cards:BentoCard[];inline?:boolean}){
  const dialog=useRef<HTMLDialogElement>(null),[reel,setReel]=useState<BentoCard[]>([]),[start,setStart]=useState(0);
  if(inline)return <Screen cards={cards} start={0}/>;
  return <><button type="button" disabled={!cards.length} onClick={()=>{setReel(cards);setStart(Math.floor(Math.random()*cards.length));dialog.current?.showModal();}}>
    <CinemaMark/> 灵感影院 · 随机重遇</button>
    <dialog ref={dialog} aria-label="灵感影院" className="bento-theater" onCancel={e=>{if(document.fullscreenElement)e.preventDefault();}} onClose={()=>setReel([])}>
      {reel.length>0&&<Screen cards={reel} start={start} close={()=>dialog.current?.close()}/>}</dialog></>;
}
