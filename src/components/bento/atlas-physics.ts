// Coordinates are percentages of the stage; forces and collisions are measured
// in display pixels so resizing into portrait does not squash the physics.
export type Point = { x: number; y: number };
type Body = Point & { home: Point; vx: number; vy: number; phase: number };
export type FieldSize = { width: number; height: number; radius: number; coreRadius: number };
export type FieldModel = {
  bodies: Body[]; links: { a: number; b: number; weight: number }[]; time: number;
};
const angles = [[],[-34],[-148,28],[-135,-30,92],[-145,-40,38,139],
  [-87,-19,57,132,204],[-94,-33,26,86,146,211]];
const cap=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));

export function createField(works: ReadonlyArray<{id:string;labels:string[]}>, tag:string): FieldModel {
  const layout=angles[works.length]??[];
  const bodies=layout.map((angle,i)=>{
    const radians=angle*Math.PI/180;
    let hash=2166136261;
    for(const ch of works[i].id) hash=Math.imul(hash^ch.charCodeAt(0),16777619);
    const phase=(hash>>>0)/4294967296*Math.PI*2;
    const x=50+(35+2*Math.sin(phase))*Math.cos(radians),y=48+(32+2*Math.cos(phase))*Math.sin(radians);
    return {x,y,vx:3.4*Math.cos(phase),vy:3.4*Math.sin(phase),phase,home:{x,y}};
  });
  const core=bodies.length;
  bodies.push({x:50,y:49,vx:0,vy:0,phase:.8,home:{x:50,y:49}});
  const links=works.map((_,i)=>({a:i,b:core,weight:.85}));
  for(let i=0;i<core;i++) for(let j=i+1;j<core;j++){
    const shared=works[i].labels.filter(t=>t!==tag&&works[j].labels.includes(t)).length;
    if(shared) links.push({a:i,b:j,weight:1.35+Math.min(shared,3)*.38});
  }
  return {bodies,links,time:0};
}
export function placeBody(model:FieldModel,index:number,point:Point,size:FieldSize) {
  const b=model.bodies[index], r=index===model.bodies.length-1?size.coreRadius:size.radius;
  const mx=Math.min(40,100*Math.max(r+6,40)/size.width);
  const my=Math.min(35,100*(r+5)/size.height);
  b.x=cap(point.x,mx,100-mx);
  b.y=cap(point.y,my,100-my-Math.min(12,2000/size.height));
}
export function stepField(model:FieldModel,elapsed:number,size:FieldSize,fixed:ReadonlySet<number>) {
  const dt=cap(elapsed,0,.04), nodes=model.bodies,core=nodes.length-1;
  const sx=size.width/100,sy=size.height/100;
  model.time+=dt;
  nodes.forEach((b,i)=>{
    const coreNode=i===core,t=model.time,p=b.phase,amp=coreNode?1.8:6.3;
    const tx=b.home.x+amp*(Math.sin(t*.61+p)+.36*Math.cos(t*.34-p));
    const ty=b.home.y+amp*(Math.cos(t*.53+p*2)+.44*Math.sin(t*.31+p));
    const k=coreNode?2.6:1.65;
    b.vx+=(tx-b.x)*k*dt;b.vy+=(ty-b.y)*k*dt;
  });
  function impulse(a:number,b:number,dist:number,force:number,dx:number,dy:number){
    const x=force*dt*dx/dist/sx, y=force*dt*dy/dist/sy;
    const invA=a===core?0.32:1, invB=b===core?0.32:1;
    nodes[a].vx+=x*invA; nodes[a].vy+=y*invA;
    nodes[b].vx-=x*invB; nodes[b].vy-=y*invB;
  }
  for(const {a,b,weight} of model.links){
    const u=nodes[a],v=nodes[b],dx=(v.x-u.x)*sx,dy=(v.y-u.y)*sy,dist=Math.max(.01,Math.hypot(dx,dy));
    const rest=Math.hypot((v.home.x-u.home.x)*sx,(v.home.y-u.home.y)*sy)*(b===core?1:.84);
    impulse(a,b,dist,weight*(dist-rest),dx,dy);
  }
  for(let a=0;a<nodes.length;a++) for(let b=a+1;b<nodes.length;b++){
    const dx=(nodes[b].x-nodes[a].x)*sx,dy=(nodes[b].y-nodes[a].y)*sy;
    const d=Math.hypot(dx,dy), min=size.radius+(b===core?size.coreRadius:size.radius)+17;
    if(d<min) impulse(a,b,d||1,-(min-d)*18,d?dx:1,dy);
  }
  const damping=Math.exp(-2.15*dt);
  nodes.forEach((b,i)=>{
    if(fixed.has(i)){b.vx=b.vy=0;return;}
    b.vx=cap(b.vx*damping,-28,28);b.vy=cap(b.vy*damping,-28,28);
    placeBody(model,i,{x:b.x+b.vx*dt,y:b.y+b.vy*dt},size);
  });
}
const fmt=(n:number)=>n.toFixed(3);
// A short segment of the same quadratic as threadPath. Cosine eases into
// both endpoints and reverses direction without a reset or discontinuity.
export function neonPulse(a:Point,b:Point,bend:number,phase:number){
  const t=(1-Math.cos(phase))*.5,lo=Math.max(0,t-.055),hi=Math.min(1,t+.055);
  const cx=(a.x+b.x)/2+(b.y-a.y)*bend,cy=(a.y+b.y)/2-(b.x-a.x)*bend;
  const coord=(v:number,c:number,z:number,s:number)=>(1-s)**2*v+2*s*(1-s)*c+s*s*z;
  const x=coord(a.x,cx,b.x,lo),y=coord(a.y,cy,b.y,lo);
  const qx=x+(hi-lo)*((1-lo)*(cx-a.x)+lo*(b.x-cx)),qy=y+(hi-lo)*((1-lo)*(cy-a.y)+lo*(b.y-cy));
  return `M${fmt(x)} ${fmt(y)} Q${fmt(qx)} ${fmt(qy)} ${fmt(coord(a.x,cx,b.x,hi))} ${fmt(coord(a.y,cy,b.y,hi))}`;
}
export function threadPath(from:Point,to:Point,bend:number) {
  const dx=to.x-from.x,dy=to.y-from.y;
  return `M${fmt(from.x)} ${fmt(from.y)} Q${fmt((from.x+to.x)/2+dy*bend)} ${fmt((from.y+to.y)/2-dx*bend)} ${fmt(to.x)} ${fmt(to.y)}`;
}
