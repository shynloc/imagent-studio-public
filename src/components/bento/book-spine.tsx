import Link from "next/link";
import type {CSSProperties} from "react";
import styles from "./book-shelf.module.css";

// Cloth, foil, edging and decorative tooling are paired for legible lettering.
const bindings=[
  ["#164e48","#fff0c7","#b7c986"],["#743d41","#fff0cd","#d49c71"],
  ["#d3bc82","#292e3c","#66533e"],["#344465","#f8edc1","#a9c4cc"],
  ["#a9c3ba","#243c40","#4b6a62"],["#644c66","#f9edc5","#c0a197"],
];
function seedOf(s:string){let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0)!,16777619);return h>>>0;}
function Block({seed}:{seed:number}){
  const motif=(seed>>>10)%3,tilt=(seed%23)-11;
  return <svg className={styles.tooling} aria-hidden="true" viewBox="0 0 70 68" fill="none" stroke="currentColor" strokeWidth="1.2">
    <g transform={`rotate(${tilt} 35 34)`}>{motif===0?<><path d="M27 65Q44 35 34 4"/>
      {Array.from({length:6},(_,i)=><g key={i} transform={`translate(${33+Math.sin(i*.6)*4} ${12+i*7.4}) scale(${.57+i*.08})`}><path d="M0 0Q-13-1-15-11Q-4-13 0 0ZM1 2Q7-11 21-10Q13 2 1 2Z"/><path d="M0 0l-12-8M1 2l16-9"/></g>)}</>:
      motif===1?<><path d="M35 22c-6-8-23-17-25-11-4 11 3 29 22 26-15 4-17 11-13 16 7 7 14-4 16-13 2 9 9 20 16 13 4-5 2-12-13-16 19 3 26-15 22-26-2-6-19 3-25 11z"/><path d="M35 21v24m-1-21l-6-11m8 11l6-11M15 17l17 16-16-6m38-10L38 33l16-6"/><circle cx="22" cy="24" r="3"/><circle cx="48" cy="24" r="3"/></>:
      <><circle cx="35" cy="33" r="22"/><ellipse cx="35" cy="33" rx="12" ry="22"/><ellipse cx="35" cy="33" rx="22" ry="9"/><path d="M9 47L60 18M35 4v58M20 59h30m-23 4h16"/><circle cx="54" cy="17" r="3" fill="currentColor"/></>}</g>
  </svg>;
}
export function BookSpine({group,busy,change}:{group:{name:string;count:number};busy:boolean;change:(action:"rename"|"remove",name:string)=>void}){
  const seed=seedOf(group.name),[cloth,foil,tool]=bindings[seed%bindings.length];
  const vars={"--cloth":cloth,"--foil":foil,"--tool":tool,"--weave":((seed>>>9)%39+52)+"deg","--grain":(3+(seed>>>13)%4)+"px"} as CSSProperties;
  return <article className={styles.book} style={vars} data-binding={(seed>>>3)%3}>
    <Link className={styles.spine} href={"/bento?"+new URLSearchParams({collection:group.name})}>
      <Block seed={seed}/><div className={styles.panel}><small>COLLECTION · {group.count} 件</small><h4 title={group.name}>{group.name}</h4></div>
      <span aria-hidden="true" className={styles.bands}/></Link>
    {group.name!=="原收藏"&&<details className={styles.manage}><summary aria-label={"管理收藏集："+group.name} title="管理收藏集">⋯</summary>
      <div><button disabled={busy} onClick={()=>change("rename",group.name)}>改名</button><button disabled={busy} onClick={()=>change("remove",group.name)}>解散</button></div></details>}
  </article>;
}
