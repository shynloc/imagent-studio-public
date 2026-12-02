import type {Dossier} from "@/modules/bento/taste";
import {edition,editionCSS,inference,masthead,plateUrl,reportTitle,subtitle} from "./dossier-edition";
import {stickerInks} from "@/modules/bento/report-reading";

const W=794,H=1123,M=55,limit=H-82;
const serif='Georgia,"Songti SC","Noto Serif CJK SC","SimSun",serif';
type Paint=(ctx:CanvasRenderingContext2D)=>void;
export function saveFile(blob:Blob,name:string){
  const src=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=src;a.download=name;document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(src),60000);
}
function paginate(profile:Dossier,image:HTMLImageElement,avatar?:HTMLImageElement){
  const measure=document.createElement("canvas").getContext("2d");
  if(!measure)throw Error("此浏览器无法绘制图片，请使用 HTML 导出。");
  const d=edition(profile),pages:Paint[][]=[[]];
  let page=pages[0],y=48;
  function rect(x:number,top:number,w:number,h:number,color:string){
    page.push(c=>{c.fillStyle=color;c.fillRect(x,top,w,h);});
  }
  function line(text:string,x:number,top:number,font:string,color:string){
    page.push(c=>{c.font=font;c.fillStyle=color;c.textBaseline="top";c.fillText(text,x,top);});
  }
  function room(height:number){
    if(y+height<=limit)return;
    page=[];pages.push(page);line(masthead,M,29,"bold 11px monospace","#943e30");rect(M,53,W-2*M,1,"#998e74");y=80;
  }
  function para(text:string,size=18,color="#28323b",indent=0){
    const font=size+"px "+serif,height=Math.ceil(size*1.58);measure!.font=font;
    const max=W-2*M-indent;
    for(const raw of text.split(/\r\n|[\n\r]/)){
      // Wrap by measured graphemes so both CJK and long unbroken model IDs fit.
      let part="",width=0;
      for(const {segment} of segmenter.segment(raw)){
        const advance=measure!.measureText(segment).width;
        if(part&&width+advance>max){room(height);line(part,M+indent,y,font,color);y+=height;part="";width=0;}
        part+=segment;width+=advance;
      }
      room(height);line(part,M+indent,y,font,color);y+=height;
    }
  }
  function heading(title:string,tone:number,no?:string){
    room(101);y+=14;rect(M,y,W-2*M,1,"#a99b83");y+=13;
    measure!.font="bold 26px "+serif;const width=measure!.measureText(title).width+22;
    rect(M+2,y+2,width,32,"#afa58f");rect(M,y,width,32,stickerInks[tone]);line(title,M+10,y+2,"bold 26px "+serif,"#263446");
    if(no)line(no,W-M-35,y,"italic 24px Georgia","#a74732");y+=42;
  }
  const segmenter=new Intl.Segmenter("zh",{granularity:"grapheme"});
  rect(M,37,W-2*M,5,"#28323d");
  line(masthead,M,72,"bold 13px monospace","#a84530");
  rect(M,100,312,70,stickerInks[9]);line(reportTitle,M+12,105,"bold 55px "+serif,"#243044");
  line(subtitle,M,185,"16px "+serif,"#403d36");
  page.push(c=>c.drawImage(image,W-268,51,218,161));y=237;
  if(d.author){if(avatar){const top=y;page.push(c=>{c.save();c.beginPath();c.arc(M+24,top+24,24,0,2*Math.PI);c.clip();c.drawImage(avatar,M,top,48,48);c.restore();});}
    const top=y;if(d.author.name)para(d.author.name,23,"#263446",avatar?64:0);if(avatar)y=Math.max(y,top+54);
    for(const link of d.author.links)para(link.label+" · "+link.url,15,"#40584f");}
  heading("审美总览",0);para(d.overviewKeys.join("  /  "),15,"#7a493f");para(d.summary);
  para("已保存 · "+d.date+" · "+d.model,15);para(d.scope,16);y+=8;
  if(d.palette){heading("色卡事实",1);para(d.factKeys.join("  /  "),15,"#7a493f");para(d.palette.note,15);
    d.palette.entries.forEach(({name,count,color,rgb,sampled},i)=>{
      const col=i%3;if(col===0)room(60);
      const x=M+col*223;rect(x,y+4,22,22,"#9e9077");rect(x+1,y+5,20,20,color);line(name+" · "+count+" 件 · "+(sampled?"取样":"示意"),x+28,y+3,"15px "+serif,"#34413e");line(rgb,x,y+29,"14px monospace","#354c49");
      if(col===2||i===d.palette!.entries.length-1)y+=60;
    });
  }
  room(58);y+=15;para(inference,15,"#934530");
  for(const [i,s] of d.sections.entries()){
    heading(s.label,2+i,s.number);if(s.keywords.length)para((profile.taste.editorial?"":"阅读线索：")+s.keywords.join("  /  "),15,"#7a493f");
    if(i===0)for(const c of d.palette?.entries.slice(0,4)??[]){room(27);rect(M,y+2,32,16,c.color);para(c.name+" · "+c.rgb+" · "+(c.sampled?"取样":"示意"),15,"#34413e",42);}
    for(const item of s.items.length?s.items:["证据不足"])para("· "+item,18,"#293842",7);
  }
  heading("给创作 AI 的指令",7);para(d.briefKeys.join("  /  "),15,"#7a493f");para(d.brief,20);
  heading("专业词笺",8);if(!d.terms.length)para("旧档案没有记录相关术语，重新分析后可生成词笺。");for(const term of d.terms)para("【"+term.name+"】 "+term.meaning,17);
  return pages;
}
function pageCanvas(page:Paint[],n:number,total:number,scale:number){
  const c=document.createElement("canvas");c.width=Math.floor(W*scale);c.height=Math.floor(H*scale);
  const ctx=c.getContext("2d");if(!ctx)throw Error("图片画布不可用。");
  ctx.scale(c.width/W,c.height/H);ctx.fillStyle="#f8f3e5";ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#e9e2d0";for(let y=4;y<H;y+=8)for(let x=(y%3)+3;x<W;x+=9)ctx.fillRect(x,y,.7,.7);
  page.forEach(op=>op(ctx));ctx.fillStyle="#a39983";ctx.fillRect(M,H-51,W-2*M,1);
  ctx.fillStyle="#4b4c49";ctx.font="12px monospace";ctx.fillText(masthead,M,H-30);
  ctx.textAlign="right";ctx.fillText(String(n+1).padStart(2,"0")+" / "+total,W-M,H-30);return c;
}
const encode=(c:HTMLCanvasElement,type:string)=>new Promise<Blob>((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("浏览器未能编码图片。")),type,.92));
// ISO 32000 page tree with independent JPEG XObjects. Offsets and stream
// lengths are byte-based; pages are encoded sequentially to bound memory.
function pdf(pages:Blob[],w:number,h:number){
  const parts:BlobPart[]=[],offsets=[0];let length=0;
  const add=(s:string|Blob)=>{const b=typeof s==="string"?new Blob([s]):s;parts.push(b);length+=b.size;};
  const obj=(id:number,s:string)=>{offsets[id]=length;add(id+" 0 obj\n"+s+"\nendobj\n");};
  add("%PDF-1.4\n");obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>(3+3*i)+" 0 R").join(" ")}] >>`);
  pages.forEach((b,i)=>{
    const id=3+3*i,paint="q 595.28 0 0 841.89 0 0 cm /Plate Do Q\n";
    obj(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Plate ${id+2} 0 R >> >> /Contents ${id+1} 0 R >>`);
    obj(id+1,`<< /Length ${paint.length} >>\nstream\n${paint}endstream`);
    offsets[id+2]=length;add(`${id+2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.size} >>\nstream\n`);add(b);add("\nendstream\nendobj\n");
  });
  const start=length;add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach(o=>add(String(o).padStart(10,"0")+" 00000 n \n"));add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"});
}
export async function downloadEdition(format:"html"|"png"|"pdf",p:Dossier,article:HTMLElement){
  const name=reportTitle+"-"+p.completedAt.slice(0,10)+"."+format;
  if(format==="html"){
    // React has already encoded every user string as a text node. Export only
    // the report, not the application shell, controls, scripts or session.
    const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'"><title>'+reportTitle+'</title><style>body{margin:0 auto;max-width:1050px;background:#e4dece}'+editionCSS+'</style><body>'+article.outerHTML+'</body></html>';
    saveFile(new Blob([html],{type:"text/html;charset=utf-8"}),name);return;
  }
  const image=new Image();image.src=plateUrl;await image.decode();
  let avatar:HTMLImageElement|undefined;
  if(p.author?.avatar){avatar=new Image();avatar.src=p.author.avatar;await avatar.decode();}
  const pages=paginate(p,image,avatar);
  if(format==="pdf"){
    const blobs:Blob[]=[];let w=0,h=0;
    for(const [i,page] of pages.entries()){const c=pageCanvas(page,i,pages.length,1.8);w=c.width;h=c.height;blobs.push(await encode(c,"image/jpeg"));c.width=c.height=1;}
    saveFile(pdf(blobs,w,h),name);return;
  }
  const scale=Math.min(1.8,15000/(H*pages.length),Math.sqrt(12e6/(W*H*pages.length)));
  const out=document.createElement("canvas");out.width=Math.floor(W*scale);const height=Math.floor(H*scale);out.height=height*pages.length;
  const ctx=out.getContext("2d");if(!ctx)throw Error("图片画布不可用，请改用 PDF。");
  pages.forEach((page,i)=>{const c=pageCanvas(page,i,pages.length,scale);ctx.drawImage(c,0,i*height);c.width=c.height=1;});
  saveFile(await encode(out,"image/png"),name);out.width=out.height=1;
}
