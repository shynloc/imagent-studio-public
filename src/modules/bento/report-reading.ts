import type {Dossier} from "./taste";
export const stickerInks=["#eabda6","#c9dbaa","#b8dbe4","#e5c7d8","#e6d59c","#bdcfeb","#cabddd","#dfc7a4","#b9d6c5","#ead5c8"];
export const familyInks:Record<string,string>={黑:"#343135",灰:"#888583",白:"#fffef4",红:"#c54639",橙:"#df854a",黄:"#e6bd51",黄绿:"#a4af56",绿:"#558766",青:"#448e91",蓝:"#4b619b",紫:"#876c9f",品红:"#b95582"};
const glossary:Record<string,string>={
  留白:"让画面的一部分保持安静，给主体和视线留出空间。",漫射光:"光经过散射，阴影边界柔和。",套色:"用不同色版逐层叠印，让颜色组合成图。",
  版画:"在版面上制出图形，再把图像印到纸或其他载体上。",构图:"安排主体、空白和视线方向。",侧光:"从主体侧面照来的光，能凸显起伏和纹理。",
  低饱和:"颜色不鲜艳，视觉上更柔和。",不对称:"不用左右镜像，而以不同形状或面积保持平衡。",色温:"用偏暖或偏冷的色彩表现光的感觉。",
  肌理:"材料表面能被看见或触摸到的细节。",哑光:"表面不出现明显的镜面反光。",负空间:"主体周围或之间的空白形状。",逆光:"光从主体后方照来，轮廓更突出。"
};
const compact=(s:string,max:number)=>{const a=Array.from(s.trim());return a.length<=max?a.join(""):a.slice(0,max-1).join("")+"…";};
export function summaryOf(p:Dossier){
  if(p.taste.editorial)return p.taste.editorial.summary;
  const entries=[["颜色",p.taste.colors],["画面安排",p.taste.design],["光线和质感",p.taste.visual]] as const;
  const notes=entries.flatMap(([label,items])=>items[0]?[label+"方面，旧档案记下了「"+compact(items[0],18)+"」。"]:[]).join("");
  const text="这份摘要整理自已经保存的美学档案，没有重新调用模型。"+notes+
    "阅读时，可以先看颜色怎样彼此衬托，再留意主体放在哪里，以及光线怎样落在它上面。色卡统计回答的是某个色系出现在多少件收藏中，并不表示它占了多大的画面。偏好章节记录的是模型对这批收藏的解读，不等同于你对所有作品的固定选择。做下一张图时，可以从下面挑出一条最有共鸣的描述，只改一个条件，比较两次效果；再把适合自己的做法保留下来。";
  return Array.from(text).length>=200?text:text+"如果某个方面没有足够记录，可以先保留空白，等收藏了更多有代表性的作品，再进行比较。";
}
export function termsOf(p:Dossier){
  if(p.taste.editorial)return p.taste.editorial.terms;
  const body=Object.values(p.taste).flat().join(" ");
  return Object.entries(glossary).filter(([word])=>body.includes(word)).slice(0,8).map(([name,meaning])=>({name,meaning}));
}
export type Dimension="colors"|"aesthetics"|"design"|"visual"|"cautions";
const prompts:Record<Dimension,string[]>={colors:["主色","搭配","对比"],aesthetics:["风格","感受","材料"],design:["主体","空间","节奏"],visual:["取景","光线","层次"],cautions:["样本范围","证据强弱","例外情况"]};
export function keysOf(p:Dossier,k:Dimension){
  if(p.taste.editorial)return p.taste.editorial.keywords[k];
  const body=p.taste[k].join("，"),fragments=body.split(/[，。；、：,;：\n]/).map(s=>s.trim()).filter(s=>s&&s.length<=14);
  const extracted=[...new Set([...Object.keys(glossary).filter(s=>body.includes(s)),...fragments])].slice(0,4);
  return extracted.length>=3?extracted:[...new Set([...extracted,...prompts[k]])].slice(0,3);
}
export function swatchesOf(p:Dossier){
  return Object.entries(p.paletteFacts?.counts??{}).sort((a,b)=>b[1]-a[1]).map(([name,count])=>{
    const sample=p.paletteFacts?.samples?.[name as keyof typeof p.paletteFacts.counts],color=sample??familyInks[name];
    const rgb="RGB("+[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).join(", ")+")";
    return {name,count,color,rgb,sampled:!!sample};
  });
}
