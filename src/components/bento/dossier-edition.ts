import {dimensions,type Dossier} from "@/modules/bento/taste";
import {keysOf,summaryOf,swatchesOf,termsOf} from "@/modules/bento/report-reading";

export const masthead="PERSONAL AESTHETIC DOSSIER";
export const reportTitle="我的美学档案";
export const subtitle="把藏品中反复出现的选择，写成下一次创作能用的指令。";
export const inference="以下是 AI 根据本次收藏提出的偏好判断。";
export function edition(p:Dossier){
  const palette=p.paletteFacts;
  const three=(raw:string[],fallback:string[])=>[...new Set([...raw,...fallback])].slice(0,3);
  return {
    overviewKeys:three([keysOf(p,"colors")[0],keysOf(p,"aesthetics")[0],keysOf(p,"design")[0]],["色彩","风格","构图"]),
    factKeys:three(swatchesOf(p).slice(0,3).map(c=>c.name+"色系"),["色卡","作品计数","取样范围"]),
    briefKeys:three([keysOf(p,"design")[0],keysOf(p,"visual")[0],keysOf(p,"aesthetics")[0]],["主体","光线","风格"]),
    date:p.completedAt.slice(0,10),model:p.model,author:p.author,summary:summaryOf(p),terms:termsOf(p),scope:`纳入 ${p.examined} / ${p.total} 件，实际看图 ${p.pictures} 张。`,
    palette:palette?{note:palette.works+" 件含有可统计色卡；每件作品在同一色系只计一次，不代表颜色的像素占比。",
      entries:swatchesOf(p)}:null,
    sections:Object.entries(dimensions).map(([key,label],i)=>({label,number:String(i+1).padStart(2,"0"),keywords:keysOf(p,key as keyof typeof dimensions),items:p.taste[key as keyof typeof dimensions]})),
    brief:p.taste.brief,
  };
}
// Original relief-print plate: a fan of folded, ribbed sheets around one eye.
// All values are constants or loop indices. No user data, fonts or external art.
const ribs=Array.from({length:84},(_,i)=>{
  const a=i/83*5.7-.9,r=57+51*i/83+12*Math.sin(a*3);
  const x=(159+Math.cos(a)*r).toFixed(2),y=(119+Math.sin(a)*r*.82).toFixed(2);
  return `<path d="M163 117 Q${(152+Math.cos(a-.64)*r*.88).toFixed(2)} ${(118+Math.sin(a-.64)*r*.67).toFixed(2)} ${x} ${y}"/>`;
}).join("");
export const plateSVG=`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="234" viewBox="0 0 320 234" aria-hidden="true"><path fill="#ebe3c7" d="M13 16l285-9 8 210-288 8z"/><path fill="#e95736" d="M28 30l247-8 7 179-248 8z"/><circle fill="#ffdb94" cx="206" cy="80" r="39"/><path fill="#273653" d="M31 157l114-87 73 75 61-43 3 99-248 8z"/><g fill="none" stroke="#f9edc8" stroke-width="1.25">${ribs}</g><circle cx="163" cy="117" r="10" fill="#1f2e43"/><circle cx="164" cy="114" r="3" fill="#fff4d1"/><path d="M8 48V21h28M285 215h25v-25" fill="none" stroke="#282d32" stroke-width="1.3"/></svg>`;
export const plateUrl="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(plateSVG);

// Shared verbatim by the app and the standalone, script-free report.
export const editionCSS=`
.pn-ed{--red:#aa3629;--line:#b9ae94;--ink:#272c35;box-sizing:border-box;color:var(--ink);background-color:#f8f3e5;background-image:repeating-linear-gradient(0deg,transparent 0 3px,#6e502508 3px 4px),radial-gradient(#816d4733 .5px,transparent .8px);background-size:auto,6px 7px;border:1px solid var(--line);font:16px/1.7 Georgia,"Songti SC","Noto Serif CJK SC",SimSun,serif;overflow-wrap:anywhere}
.pn-ed *{box-sizing:border-box}.pn-ed .ed-cover{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,35%);align-items:center;gap:1rem;border-top:7px solid var(--ink);border-bottom:3px double var(--ink);padding:clamp(22px,4vw,64px);overflow:hidden}
.pn-ed .ed-cover h3{font:650 clamp(2.5rem,5.2vw,5.8rem)/1.12 Georgia,"Songti SC","Noto Serif CJK SC",SimSun,serif;letter-spacing:-.065em;color:var(--ink);margin:.22em 0 .26em}
.ed-cover img{width:100%;display:block;transform:rotate(5deg);filter:drop-shadow(4px 7px 0 #332c2921)}
.pn-ed .ed-kicker,.pn-ed .ed-meta,.pn-ed .ed-no{font:600 .72rem/1.5 ui-monospace,monospace;letter-spacing:.14em;color:var(--red)}
.pn-ed :is(p,h4,ul,ol){margin:0}.ed-body{padding:clamp(18px,4vw,56px)}.pn-ed .ed-meta{font-size:.85rem;letter-spacing:.04em;padding-bottom:1rem;border-bottom:1px solid var(--line)}
.ed-facts{padding:1.35rem 0 1.9rem}.pn-ed h4{font:600 clamp(1.25rem,2vw,1.85rem)/1.35 Georgia,"Songti SC",SimSun,serif}
.ed-chips{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:12px 0 0}.ed-chips li{background:#fffcf1;border:1px solid var(--line);padding:4px 10px 4px 5px;font-size:.85rem}
.ed-chips i{display:inline-block;width:1.4em;height:1.4em;vertical-align:middle;border:1px solid #403a3a44;margin-right:5px}
.pn-ed .ed-inference{border-block:1px solid var(--ink);padding:.55rem 0;font-size:.86rem;color:#4d4b41}
.ed-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:clamp(20px,4vw,60px)}.ed-chapter{border-bottom:1px solid var(--line);padding:1.35rem 0}
.pn-ed .ed-no{float:right;letter-spacing:-.04em;font:italic 2rem/1 Georgia,serif;color:#a14c34}.ed-chapter ul{padding:.65rem 0 0 1.15rem}.ed-chapter li{margin-bottom:.35rem;white-space:pre-wrap}
.ed-brief{border-left:5px solid #d94e30;background:#26374a;color:#fff5df;padding:clamp(16px,3vw,36px);margin-top:1.6rem}.pn-ed .ed-brief h4{color:#f8dc9e;margin:0 0 .6rem}.ed-brief p{white-space:pre-wrap}
@media(max-width:620px){.pn-ed .ed-cover{grid-template-columns:minmax(0,1fr) 27%;gap:4px;padding:20px 15px}.pn-ed .ed-cover h3{font-size:clamp(2rem,8vw,3rem)}.ed-cover p{font-size:.82rem}.ed-grid{grid-template-columns:1fr}}
@media print{@page{size:A4;margin:14mm}body{background:white!important}.pn-ed{border:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}.ed-chapter h4,.ed-facts h4,.ed-brief h4{break-after:avoid}.ed-grid{display:block}.ed-brief{box-decoration-break:clone}.pn-ed li{orphans:2;widows:2}}
.pn-ed .ed-sticker{display:inline-block;color:#292828;padding:.1em .45em .14em;border:1px solid #50463b80;border-radius:3px 7px 4px 2px;box-shadow:1px 2px 0 #50463b40;transform:rotate(-1.1deg);background-image:repeating-linear-gradient(102deg,transparent 0 5px,#ffffff1c 5px 6px)}
.pn-ed .ed-chapter:nth-child(even) .ed-sticker{transform:rotate(.85deg)}.ed-overview{margin-bottom:1rem}.ed-overview p{margin-top:.85rem;max-width:50em;line-height:1.85}
.ed-keys,.ed-author nav{display:flex;flex-wrap:wrap;gap:5px 9px;margin-top:8px}.ed-keys span,.ed-gloss dt{background:#fffaf0;border:1px solid #b1a68d;color:#3c3a32;padding:1px 8px;font-size:.85rem;border-radius:12px}
.ed-author{display:flex;align-items:center;gap:12px;margin-top:16px}.pn-ed .ed-author img{width:52px;height:52px;object-fit:cover;border-radius:50%;transform:none;border:2px solid #fff}.ed-author a{color:#51372e;text-decoration:underline;font-size:.88rem}
.pn-ed .ed-chips li{padding:8px}.ed-chips code,.ed-chips small{display:block;color:#42433a}.ed-gloss{margin-top:24px}.ed-gloss dl{display:flex;gap:12px 24px;flex-wrap:wrap}.ed-gloss dl>div{max-width:19rem}.ed-gloss dt{display:inline-block}.ed-gloss dd{margin:.3em 0;color:#434137;font-size:.88rem}
.ed-preferred-colors{display:grid;gap:5px;margin-top:.7rem}.ed-preferred-colors span{font:.83rem/1.5 ui-monospace,monospace}.ed-preferred-colors i{display:inline-block;width:2.2em;height:1.1em;vertical-align:middle;margin-right:.55em;border:1px solid #5a574a70}
`;
