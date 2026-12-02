"use client";
import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { makeInk } from "./ink-water";
import type { AtlasWork } from "@/modules/bento/types";
import { createField, neonPulse,placeBody, stepField, threadPath, type FieldModel } from "./atlas-physics";
import styles from "./constellation.module.css";

function linkBend(model:FieldModel,a:number,b:number){
  const u=model.bodies[a],v=model.bodies[b];
  // The bend follows the original topology, not a frame-by-frame threshold:
  // dragging a line through the center must never make it suddenly flip.
  return Math.hypot((u.home.x+v.home.x)/2-50,(u.home.y+v.home.y)/2-49)<12 ? 0.48 : 0.16;
}

export function LivingField({works,tag,selected,onSelect,playing,photo,total}:{
  total:number;
  works:AtlasWork[];tag:string;selected:number;onSelect:(i:number)=>void;playing:boolean;photo:(work:AtlasWork)=>ReactNode;
}){
  const seed=useMemo(()=>createField(works,tag),[works,tag]);
  const core=works.length,stage=useRef<HTMLDivElement>(null);
  const paper=useRef<HTMLCanvasElement>(null);
  const scale=Math.max(.54,1.16-.085*Math.sqrt(works.length)-.06*Math.log2(Math.max(1,total)));
  const control=useRef<((value:boolean)=>void)|null>(null);
  useLayoutEffect(()=>{
    const el=stage.current!;
    const model=structuredClone(seed);
    const buttons=Array.from(el.querySelectorAll<HTMLButtonElement>("button[data-body]"));
    const nodes=[...buttons,el.querySelector<HTMLElement>("[data-core]")!];
    const lines=Array.from(el.querySelectorAll<SVGPathElement>("path[data-a]")).map(path=>({
      path,inner:path.nextElementSibling!,pulse:path.nextElementSibling!.nextElementSibling!,a:Number(path.dataset.a),b:Number(path.dataset.b),bend:Number(path.dataset.bend),
    }));
    let size={width:1,height:1,radius:25,coreRadius:32};
    let frame:number|undefined, last:number|undefined, visible=false, running=false;
    let ink:ReturnType<typeof makeInk>=null,aspect=0,rasterWidth=0,lastInk:number|undefined,inkCost=0,previous:{x:number;y:number}|undefined;
    let resizeInkTimer:ReturnType<typeof setTimeout>|undefined;
    let hover=-1,focus=-1,ignoreClick=false;
    let drag:{id:number;index:number;x:number;y:number;offsetX:number;offsetY:number;moved:boolean}|null=null;
    const fixed=new Set<number>();
    function paint(){
      model.bodies.forEach((p,i)=>{
        nodes[i].style.left=p.x.toFixed(3)+"%"; nodes[i].style.top=p.y.toFixed(3)+"%";
      });
      for(const {path,inner,pulse,a,b,bend} of lines){
        const u=model.bodies[a],v=model.bodies[b],d=threadPath(u,v,bend);
        path.setAttribute("d",d);inner.setAttribute("d",d);pulse.setAttribute("d",neonPulse(u,v,bend,model.time*1.65+b*.86+a*.23));
      }
    }
    function measure(){
      size={width:Math.max(1,el.clientWidth),height:Math.max(1,el.clientHeight),
        radius:buttons[0].offsetWidth/2,coreRadius:nodes.at(-1)!.offsetWidth/2};
      const ratio=size.width/size.height;
      const target=size.width*Math.min(2.5,window.devicePixelRatio||1);
      clearTimeout(resizeInkTimer);
      if(paper.current&&(Math.abs(aspect-ratio)>.035||Math.abs(target-rasterWidth)>Math.max(12,rasterWidth*.10))){
        const rebuild=()=>{
          if(!paper.current)return;
          ink?.dispose();aspect=ratio;rasterWidth=target;ink=makeInk(paper.current,ratio);
          previous=undefined;lastInk=undefined;
        };
        // Keep the current frame visible during a continuous window resize.
        if(ink)resizeInkTimer=setTimeout(rebuild,140);else rebuild();
      }
      model.bodies.forEach((b,i)=>placeBody(model,i,b,size));paint();
    }
    function tick(now:number){
      frame=undefined;
      if(!visible||document.hidden||!running)return;
      if(last===undefined)last=now;
      const elapsed=now-last;
      if(elapsed>=1000/32){
        fixed.clear();fixed.add(hover);fixed.add(focus);if(drag)fixed.add(drag.index);
        stepField(model,elapsed/1000,size,fixed);paint();last=now;
      }
      // Give ink its own cadence; nesting it under the graph's throttle cut a
      // nominal 19 Hz down to 15 Hz on common displays. Budget slower devices.
      lastInk??=now;
      if(ink && now-lastInk>=Math.max(1000/24-1,inkCost*2.3)){
        const started=performance.now();ink.step((now-lastInk)/1000);lastInk=now;
        inkCost=inkCost*.8+(performance.now()-started)*.2;
      }
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      if(frame!==undefined)cancelAnimationFrame(frame);
      frame=undefined;last=undefined;lastInk=undefined;previous=undefined;
      el.dataset.awake=String(visible&&!document.hidden&&running);
      if(visible&&!document.hidden&&running)frame=requestAnimationFrame(tick);
    }
    control.current=v=>{running=v;sync();};
    const indexOf=(target:EventTarget|null)=>{
      const button=target instanceof Element?target.closest<HTMLButtonElement>("button[data-body]"):null;
      return button&&el.contains(button)?Number(button.dataset.body):-1;
    };
    function down(e:PointerEvent){
      const i=indexOf(e.target);
      if(i<0||drag||!e.isPrimary||e.button!==0)return;
      ignoreClick=false;
      const rect=el.getBoundingClientRect(),p=model.bodies[i];
      drag={id:e.pointerId,index:i,x:e.clientX,y:e.clientY,moved:false,
        offsetX:p.x-(e.clientX-rect.left)/rect.width*100,offsetY:p.y-(e.clientY-rect.top)/rect.height*100};
      buttons[i].setPointerCapture(e.pointerId);
    }
    function move(e:PointerEvent){
      if(visible&&running&&e.isPrimary&&ink){
        const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
        if(previous)ink.stir(x,y,x-previous.x,y-previous.y);
        previous={x,y};
      }
      if(!drag||e.pointerId!==drag.id)return;
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
      drag.moved=true;el.dataset.dragging="true";
      const r=el.getBoundingClientRect(),b=model.bodies[drag.index];
      placeBody(model,drag.index,{x:(e.clientX-r.left)/r.width*100+drag.offsetX,y:(e.clientY-r.top)/r.height*100+drag.offsetY},size);
      b.vx=b.vy=0;paint();
    }
    function end(e:PointerEvent){
      if(!drag||e.pointerId!==drag.id)return;
      const button=buttons[drag.index];
      // Captured touch gestures don't consistently emit a compatibility click,
      // especially immediately after a drag. Activate an intentional tap once
      // and swallow only its possible native pointer click (not keyboard/AT).
      const tap=e.type==="pointerup"&&e.pointerType!=="mouse"&&!drag.moved;
      ignoreClick=drag.moved||tap;
      drag=null;delete el.dataset.dragging;
      if(button.hasPointerCapture(e.pointerId))button.releasePointerCapture(e.pointerId);
      if(tap)button.click();
    }
    function click(e:MouseEvent){if(e.detail&&ignoreClick){e.preventDefault();e.stopPropagation();ignoreClick=false;}}
    function over(e:PointerEvent){if(e.pointerType==="mouse"&&!drag)hover=indexOf(e.target);}
    function out(e:PointerEvent){if(e.pointerType==="mouse")hover=indexOf(e.relatedTarget);}
    function focused(e:FocusEvent){focus=e.target instanceof Element&&e.target.matches(":focus-visible")?indexOf(e.target):-1;}
    function blurred(){focus=-1;}

    const resize=new ResizeObserver(measure);resize.observe(el);measure();
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    observer.observe(el);
    const events=new AbortController(), opts={signal:events.signal};
    window.addEventListener("resize",measure,opts);
    document.addEventListener("visibilitychange",sync,opts);
    el.addEventListener("pointerdown",down,opts);el.addEventListener("pointermove",move,opts);
    el.addEventListener("pointerup",end,opts);el.addEventListener("pointercancel",end,opts);
    el.addEventListener("lostpointercapture",end,opts);el.addEventListener("click",click,{...opts,capture:true});
    el.addEventListener("pointerover",over,opts);el.addEventListener("pointerout",out,opts);
    el.addEventListener("pointerleave",()=>{previous=undefined;},opts);
    el.addEventListener("focusin",focused,opts);el.addEventListener("focusout",blurred,opts);
    return ()=>{events.abort();resize.disconnect();observer.disconnect();clearTimeout(resizeInkTimer);control.current=null;ink?.dispose();
      if(frame!==undefined)cancelAnimationFrame(frame);};
  },[seed]);
  useLayoutEffect(()=>{control.current?.(playing);},[playing,seed]);
  const center=seed.bodies[core];
  return <div className={styles.sky} ref={stage} role="group" aria-label={tag+" · 作品星图"} data-playing={playing} style={{"--body-scale":scale} as CSSProperties}>
    <canvas ref={paper} className={styles.ink} aria-hidden="true"/>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className={styles.threads}>
      <g className={styles.orbits}><ellipse cx="50" cy="49" rx="38" ry="34"/><ellipse cx="50" cy="49" rx="23" ry="20.6"/></g>
      {works.map((w,i)=><g key={w.id}><path className={styles.spoke} data-active={i===selected}
        data-a={core} data-b={i} data-bend={.11} d={threadPath(center,seed.bodies[i],.11)}/>
        <path className={styles.filament}/><path className={styles.signal}/></g>)}
      {seed.links.filter(l=>l.b!==core).map(({a,b})=>{
        const bend=linkBend(seed,a,b);
        return <g key={a+":"+b} style={{display:a===selected||b===selected?undefined:"none"}}><path className={styles.bridge} data-a={a} data-b={b} data-bend={bend}
          d={threadPath(seed.bodies[a],seed.bodies[b],bend)}/><path className={styles.filament}/><path className={styles.signal}/></g>;
      })}
    </svg>
    <div className={styles.nucleus} data-core=""><i aria-hidden="true">✴</i><strong title={tag}>{tag}</strong></div>
    {works.map((w,i)=><button key={w.id} type="button" className={styles.star} data-body={i}
      style={{left:seed.bodies[i].x+"%",top:seed.bodies[i].y+"%","--aura":w.palette[0]??"#8ecfc1"} as CSSProperties}
      title={w.title} aria-label={"聚焦："+w.title} aria-pressed={selected===i} onClick={()=>onSelect(i)}>
      <span className={styles.lens}>{photo(w)}</span><span className={styles.caption}>{w.title}</span>
    </button>)}
  </div>;
}
