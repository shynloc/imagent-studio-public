import { describe, expect, it } from "vitest";
import { createInkBath, inkDimensions } from "./ink-bath";
import { pigmentResolution } from "./ink-hd";

const w=96,h=72;
const bath=()=>createInkBath(w,h,()=>.46);
type Bath=ReturnType<typeof bath>;
function frame(b:Bath) { const data=new Uint8ClampedArray(w*h*4); b.render(data);return data; }
function tint(data:Uint8ClampedArray,p:number) {return 255-Math.min(data[p*4],data[p*4+1],data[p*4+2]);}
function darkness(data:Uint8ClampedArray) {
  let sum=0;for(let p=0;p<w*h;p++) sum+=tint(data,p);return sum;
}

describe("live water and pigment",()=>{
  it("starts with pigment and clear water even when reduced motion never advances the clock",()=>{
    const b=bath(),before=frame(b);
    expect(darkness(before)).toBeGreaterThan(w*h);
    expect(tint(before,(h/2)*w+w/2)).toBe(0);
    for(const dt of [0,-1,NaN,Infinity]) b.step(dt);
    expect(frame(b)).toEqual(before);
    expect(frame(bath())).toEqual(before);
  });
  it("stirs existing dye locally, without painting a cursor mark, and keeps a wake after release",()=>{
    const still=bath(),stirred=bath(),start=frame(still);
    // Find an actually colored edge, not a hand-picked inlet for this seed.
    let p=0;
    for(let i=1;i<w*h;i++) if(tint(start,i)>tint(start,p)) p=i;
    const x=(p%w)/w,y=Math.floor(p/w)/h;
    stirred.stir(x,y,.075,.045);
    expect(frame(stirred)).toEqual(start);
    stirred.step(.06);still.step(.06);
    const a=frame(stirred),b=frame(still);
    let near=0,far=0;
    for(let i=0;i<w*h;i++) {
      const difference=Math.abs(tint(a,i)-tint(b,i));
      if(Math.hypot((i%w)-x*w,Math.floor(i/w)-y*h)<h*.4) near+=difference;
      else far+=difference;
    }
    expect(near).toBeGreaterThan(30);expect(far).toBe(0);
    for(let n=0;n<18;n++){stirred.step(.07);still.step(.07);}
    expect(frame(stirred)).not.toEqual(frame(still));
  });
  it("dilutes between pours and begins a new one without resetting to an empty canvas",()=>{
    const b=bath();
    for(let n=0;n<55;n++) b.step(.1);
    const rich=darkness(frame(b));
    for(let n=0;n<150;n++) b.step(.1);
    const quiet=darkness(frame(b));
    expect(quiet).toBeLessThan(rich*.55);expect(quiet).toBeGreaterThan(0);
    for(let n=0;n<50;n++) b.step(.1);
    expect(darkness(frame(b))).toBeGreaterThan(quiet*2);
  });
  it("bounds work independently of pixel density, including narrow and wide fields",()=>{
    for(const ratio of [.1,.5,1,1.9,3,10,NaN,Infinity]) for(const compact of [false,true]) {
      const {width,height}=inkDimensions(ratio,compact);
      expect(width*height).toBeLessThan(compact?57000:88600);
      expect(Math.min(width,height)).toBeGreaterThan(60);
    }
  });
  it("resolves dye at the display density within the GPU pixel and side budgets",()=>{
    expect(pigmentResolution(782,448,2)).toEqual({width:1564,height:896});
    expect(pigmentResolution(342,310,3)).toEqual({width:855,height:775});
    for(const [w,h] of [[3840,2160],[2600,300],[640,2500]]){
      const r=pigmentResolution(w,h,3);
      expect(r.width*r.height).toBeLessThanOrEqual(1600000);
      expect(Math.max(r.width,r.height)).toBeLessThanOrEqual(2048);
      expect(Math.abs(r.width/r.height-w/h)/(w/h)).toBeLessThan(.01);
    }
  });
});
