/** A palette is a set of swatches, not a pixel-area measurement. Count works, not swatches. */
export const families=["黑","灰","白","红","橙","黄","黄绿","绿","青","蓝","紫","品红"] as const;
export type ColorFamily=typeof families[number];
export type PaletteFacts={works:number;counts:Partial<Record<ColorFamily,number>>;samples?:Partial<Record<ColorFamily,string>>};
export function colorFamily(hex:string):ColorFamily|null{
  if(!/^#[0-9a-f]{6}$/i.test(hex))return null;
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),c=hi-lo,l=(hi+lo)/2;
  if(hi<.13)return "黑";
  if(c<.1||(l>.9&&c<.15))return l>.84?"白":"灰";
  const h=((60*(hi===r?(g-b)/c:hi===g?(b-r)/c+2:(r-g)/c+4))%360+360)%360;
  if(h<15||h>=345)return "红";
  if(h<46)return "橙";if(h<68)return "黄";if(h<95)return "黄绿";if(h<164)return "绿";
  if(h<196)return "青";if(h<255)return "蓝";if(h<294)return "紫";return "品红";
}
export function addPalettes(prior:PaletteFacts|undefined,palettes:string[][]):PaletteFacts{
  const result={works:prior?.works??0,counts:{...prior?.counts},samples:{...prior?.samples}};
  for(const swatches of palettes){
    const seen=new Set(swatches.map(colorFamily).filter((c):c is ColorFamily=>!!c));
    for(const hex of swatches){const family=colorFamily(hex);if(family)result.samples[family]??=hex.toUpperCase();}
    if(seen.size)result.works++;
    for(const name of seen)result.counts[name]=(result.counts[name]??0)+1;
  }
  return result;
}
