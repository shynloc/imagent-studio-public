import { createInkFlow } from "./ink-flow";
import { inkDimensions } from "./ink-bath";
import * as shaders from "./ink-shaders";

export function pigmentResolution(cssWidth:number,cssHeight:number,dpr:number) {
  const w=Math.max(1,cssWidth),h=Math.max(1,cssHeight);
  const scale=Math.min(Math.max(1,dpr||1),2.5,2048/Math.max(w,h),Math.sqrt(1600000/(w*h)));
  return {width:Math.max(2,Math.floor(w*scale)),height:Math.max(2,Math.floor(h*scale))};
}

/** The grid uploaded each frame contains only water velocity. Pigment is
 * transported on the GPU at the display resolution, never enlarged from it. */
export function createHDInk(width:number,height:number,aspect:number,random:()=>number) {
  const surface=document.createElement("canvas");
  surface.width=width;surface.height=height;
  const gl=surface.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:false});
  if(!gl)return null;
  const release=()=>gl.getExtension("WEBGL_lose_context")?.loseContext();
  if(!gl.getExtension("EXT_color_buffer_float")){release();return null;}
  const textures:WebGLTexture[]=[],frames:WebGLFramebuffer[]=[],programs:WebGLProgram[]=[];
  function dispose(){
    for(const t of textures) gl!.deleteTexture(t);
    for(const f of frames) gl!.deleteFramebuffer(f);
    for(const p of programs) gl!.deleteProgram(p);
    release();
  }
  const uniforms=["src","predicted","water","world","texel","dt","age","pose[0]","shape[0]","absorb[0]"] as const;
  type Pass={p:WebGLProgram; u:Record<(typeof uniforms)[number],WebGLUniformLocation|null>};
  function program(fragment:string):Pass {
    const g=gl!,p=g.createProgram();
    if(!p)throw Error("No ink program");
    programs.push(p);
    for(const [type,source] of [[g.VERTEX_SHADER,shaders.vertex],[g.FRAGMENT_SHADER,fragment]] as const){
      const s=g.createShader(type);if(!s)throw Error("No ink shader");
      g.shaderSource(s,source);g.compileShader(s);g.attachShader(p,s);g.deleteShader(s);
    }
    g.linkProgram(p);
    if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error("Ink shader: "+g.getProgramInfoLog(p));
    const u=Object.fromEntries(uniforms.map(n=>[n,g.getUniformLocation(p,n)])) as Pass["u"];
    g.useProgram(p);g.uniform1i(u.src,0);g.uniform1i(u.predicted,1);g.uniform1i(u.water,2);
    return {p,u};
  }
  function texture(w:number,h:number,internal:number,filter:number) {
    const g=gl!,t=g.createTexture();if(!t)throw Error("No ink texture");
    textures.push(t);g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,internal,w,h);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,filter);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,filter);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    return t;
  }
  function target(){
    const g=gl!,t=texture(width,height,g.RGBA16F,g.LINEAR),f=g.createFramebuffer();
    if(!f)throw Error("No ink framebuffer");
    frames.push(f);g.bindFramebuffer(g.FRAMEBUFFER,f);
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);
    if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error("Incomplete ink target");
    return {t,f};
  }
  try{
    const dims=inkDimensions(aspect,true),flow=createInkFlow(dims.width,dims.height,random);
    const init=program(shaders.prime),forward=program(shaders.predict),correct=program(shaders.correct),show=program(shaders.display);
    let dye=target(),next=target();
    const pred=target(),water=texture(flow.cw,flow.ch,gl.RG32F,gl.NEAREST);
    const velocity=new Float32Array(flow.cw*flow.ch*2);
    const pose=new Float32Array(24),shape=pose.slice(),absorb=new Float32Array(18);
    let previous:typeof flow.inlets|undefined;
    function refreshInlets() {
      if(previous===flow.inlets)return;
      previous=flow.inlets;
      flow.inlets.forEach((s,i)=>{
        pose.set([s.x,s.y,s.ax,s.ay],i*4);shape.set([s.phase,s.delay,s.reach,s.width],i*4);
        absorb.set(s.absorb,i*3);
      });
      for(const {p,u} of [init,correct]){
        gl!.useProgram(p);gl!.uniform4fv(u["pose[0]"],pose);gl!.uniform4fv(u["shape[0]"],shape);gl!.uniform3fv(u["absorb[0]"],absorb);
      }
    }
    function bind(unit:number,t:WebGLTexture|null) {
      gl!.activeTexture(gl!.TEXTURE0+unit);gl!.bindTexture(gl!.TEXTURE_2D,t);
    }
    function draw(pass:Pass,f:WebGLFramebuffer|null,dt:number) {
      const g=gl!;g.bindFramebuffer(g.FRAMEBUFFER,f);g.useProgram(pass.p);
      g.uniform1f(pass.u.dt,dt);g.uniform1f(pass.u.age,flow.age);
      g.drawArrays(g.TRIANGLES,0,3);
    }
    function paint(){
      bind(0,dye.t);draw(show,null,0);
    }
    for(const {p,u} of [init,forward,correct,show]){
      gl.useProgram(p);gl.uniform2f(u.world,flow.w,flow.h);gl.uniform2f(u.texel,1/width,1/height);
    }
    gl.disable(gl.DITHER);gl.viewport(0,0,width,height);
    refreshInlets();bind(0,null);bind(1,null);draw(init,dye.f,0);paint();
    if(gl.getError()!==gl.NO_ERROR)throw Error("Cannot initialize HD ink");
    return {surface,dispose,stir:flow.stir,lost:()=>gl.isContextLost(),step(elapsed:number){
      const dt=Math.min(.1,elapsed);
      flow.step(dt);refreshInlets();
      for(let i=0;i<flow.vx.length;i++){velocity[2*i]=flow.vx[i];velocity[2*i+1]=flow.vy[i];}
      bind(2,water);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,flow.cw,flow.ch,gl.RG,gl.FLOAT,velocity);
      bind(0,dye.t);bind(1,null);draw(forward,pred.f,dt);
      bind(1,pred.t);draw(correct,next.f,dt);[dye,next]=[next,dye];
      paint();
    }};
  }catch(error){
    dispose();
    if(process.env.NODE_ENV==="development") console.warn("HD ink unavailable; using Canvas 2D.",error);
    return null;
  }
}
