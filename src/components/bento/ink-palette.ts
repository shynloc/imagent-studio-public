export type RGB = [number, number, number];
function hue([r,g,b]:RGB) {
  const hi=Math.max(r,g,b), c=hi-Math.min(r,g,b);
  return c===0?0:((hi===r?(g-b)/c:hi===g?2+(b-r)/c:4+(r-g)/c)*60+360)%360;
}
export function hueDistance(a:number,b:number){return 180-Math.abs(Math.abs(a-b)-180);}
export function pigments(n:2|3|6,random=Math.random):RGB[]{
  const offset=random()*360, colors:RGB[]=[];
  for(let i=0;i<n;i++){
    const target=(offset+360*i/n)%360;
    let found:RGB|undefined;
    for(let j=0;j<240;j++){
      const word=Math.floor(random()*0x1000000);
      const c:RGB=[word>>16,(word>>8)&255,word&255], hi=Math.max(...c),lo=Math.min(...c);
      if(hi>=135 && hi-lo>=95 && lo<134 && hueDistance(hue(c),target)<11){found=c;break;}
    }
    // Deterministic bounded fallback, still derived from this round's hue.
    const channel=(n:number)=>Math.round(68+138*Math.max(0,Math.min(1,Math.abs((target/60+n)%6-3)-1)));
    colors.push(found??[channel(0),channel(4),channel(2)]);
  }
  return colors;
}
