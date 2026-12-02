import {describe,expect,it} from "vitest";
import {hueDistance,pigments} from "./ink-water";

describe("alternating ink pours",()=>{
  it("uses chromatic RGB samples from across the gamut with separated hues, even on fallback",()=>{
    let seed=107;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const used=new Set<string>();
    for(const random of [rand,()=>0,()=>.999])for(let k=0;k<70;k++){
      const n=([2,3,6] as const)[k%3],colors=pigments(n,random);expect(colors.length).toBe(n);
      const hues=colors.map(rgb=>{
        const [r,g,b]=rgb,hi=Math.max(...rgb),c=hi-Math.min(...rgb);expect(c).toBeGreaterThan(90);expect(hi).toBeGreaterThan(130);
        used.add(rgb.join(","));
        return ((hi===r?(g-b)/c:hi===g?2+(b-r)/c:4+(r-g)/c)*60+360)%360;
      });
      hues.forEach((a,i)=>hues.slice(i+1).forEach(b=>expect(hueDistance(a,b)).toBeGreaterThan(n===2?155:n===3?97:37)));
    }
    expect(used.size).toBeGreaterThan(150);
  });
});
