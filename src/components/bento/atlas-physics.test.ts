import { describe, expect, it } from "vitest";
import { createField,neonPulse, placeBody, stepField } from "./atlas-physics";

const works=Array.from({length:6},(_,i)=>({id:"work-"+i,labels:i<2?["版画","山"]:["版画"]}));
const size={width:346,height:310,radius:25,coreRadius:32};
describe("floating DNA physics",()=>{
  it("sends the luminous segment to both ends of the same curve and back",()=>{
    const a={x:0,y:20},b={x:100,y:50};
    expect(neonPulse(a,b,.25,0)).toMatch(/^M0\.000 20\.000/);
    expect(neonPulse(a,b,.25,Math.PI)).toMatch(/100\.000 50\.000$/);
    expect(neonPulse(a,b,.25,2*Math.PI)).toBe(neonPulse(a,b,.25,0));
    expect(neonPulse(a,b,.25,Math.PI/2)).toBe(neonPulse(a,b,.25,3*Math.PI/2));
  });
  it("has a reproducible initial field and only adds springs for real secondary relationships",()=>{
    const model=createField(works,"版画");
    expect(model).toEqual(createField(works,"版画"));
    expect(model.links.filter(l=>l.b!==6)).toEqual([{a:0,b:1,weight:1.35+.38}]);
  });
  it("keeps a held body still and transmits displacement through an actual spring",()=>{
    const model=createField(works,"版画"),baseline=structuredClone(model);
    const fixed=new Set([0]);
    placeBody(model,0,{x:70,y:27},size);
    for(let i=0;i<24;i++){stepField(model,1/32,size,fixed);stepField(baseline,1/32,size,fixed);}
    expect(model.bodies[0]).toMatchObject({x:70,y:27});
    expect(Math.hypot(model.bodies[1].x-baseline.bodies[1].x,model.bodies[1].y-baseline.bodies[1].y)).toBeGreaterThan(1);
    stepField(model,1/32,size,new Set());
    expect(model.bodies[0].x).not.toBe(70);
  });
  it("bounds thumbnails and labels after a long stall, overlapping drag or resize",()=>{
    for(const length of [1,2,6]){
      const m=createField(works.slice(0,length),"版画");
      placeBody(m,0,{x:50,y:49},size);
      for(let i=0;i<400;i++)stepField(m,i===0?180:1/30,size,new Set());
      for(const n of m.bodies){
        expect(n.x).toBeGreaterThan(0);expect(n.x).toBeLessThan(100);
        expect(n.y).toBeGreaterThan(0);expect(n.y).toBeLessThan(100);
        expect(Number.isFinite(n.vx+n.vy)).toBe(true);
      }
    }
  });
});
