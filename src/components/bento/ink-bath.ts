import { createInkFlow, stride } from "./ink-flow";
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function inkDimensions(aspect: number, compact = false) {
  const ratio = Number.isFinite(aspect) ? clamp(aspect, .35, 5) : 1;
  const width = Math.round(Math.min(500, 308 * ratio, Math.sqrt((compact?56500:88000) * ratio)));
  return { width, height: Math.round(width / ratio) };
}

/** A persistent Eulerian dye field. Values are optical densities, not RGB
 * pixels: clear water is zero and overlapping pigments absorb transmitted light. */
export function createInkBath(w: number, h: number, random = Math.random) {
  const short = Math.min(w,h), size = w*h;
  const flow=createInkFlow(w,h,random), { vx,vy,cw,noise }=flow;
  let dye = new Float32Array(size*3), next = dye.slice();
  const predictor = dye.slice();
  const back = new Int32Array(size), dx = new Float32Array(size), dy = dx.slice();
  const transmittance = Uint8Array.from({length: 4096}, (_,i) => 255*Math.exp(-i/512));
  const lookup = (v: number) => transmittance[clamp(Math.round(v*512),0,4095)];
  function feed(dt: number) {
    for(const inlet of flow.inlets) {
      const t=flow.age-inlet.delay;
      if(t<0||t>7) continue;
      const {x,y,ax,ay,width:r,absorb,phase}=inlet,span=3*r;
      const rate=dt*4.3*clamp((7-t)*.8,0,1);
      for(let j=Math.max(0,Math.floor(y-span));j<Math.min(h,y+span+1);j++)
        for(let i=Math.max(0,Math.floor(x-span));i<Math.min(w,x+span+1);i++) {
          const a=((i-x)*ax+(j-y)*ay)/r,b=((j-y)*ax-(i-x)*ay)/r-.28*Math.sin(t*2.1+phase);
          const d=a*a*.46+b*b;
          if(d>5) continue;
          const filaments=.71+.21*Math.sin(b*6.7+t*2+phase)+.08*Math.sin(b*15-t*1.2+phase);
          const amount=rate*Math.exp(-d)*filaments, k=(j*w+i)*3;
          for(let c=0;c<3;c++) dye[k+c]+=amount*absorb[c];
        }
    }
  }

  // Predictor followed by a bounded MacCormack correction. Plain bilinear
  // advection alone repeatedly blurs the narrow pigment filaments into fog.
  function transport(dt: number) {
    for(let y=0,p=0;y<h;y++) for(let x=0;x<w;x++,p++) {
      const k=(y>>2)*cw+(x>>2),a=(x%stride)/stride,b=(y%stride)/stride;
      const wa=(1-a)*(1-b),wb=a*(1-b),wc=(1-a)*b,wd=a*b;
      dx[p]=dt*(wa*vx[k]+wb*vx[k+1]+wc*vx[k+cw]+wd*vx[k+cw+1]);
      dy[p]=dt*(wa*vy[k]+wb*vy[k+1]+wc*vy[k+cw]+wd*vy[k+cw+1]);
      const xx=clamp(x-dx[p],0,w-1.001), yy=clamp(y-dy[p],0,h-1.001);
      const base=((yy|0)*w+(xx|0))*3, u=xx-(xx|0),v=yy-(yy|0);
      back[p]=base;
      const top=base+w*3;
      for(let c=0;c<3;c++) predictor[p*3+c]=(1-v)*((1-u)*dye[base+c]+u*dye[base+3+c])
        +v*((1-u)*dye[top+c]+u*dye[top+3+c]);
    }
    const fade=Math.exp(-dt*(flow.age>15?.38:.085));
    const diffusion=Math.min(.18,dt*(flow.age>12?1.2:.32));
    for(let y=0,p=0;y<h;y++) for(let x=0;x<w;x++,p++) {
      const xx=clamp(x+dx[p],0,w-1.001), yy=clamp(y+dy[p],0,h-1.001);
      const base=((yy|0)*w+(xx|0))*3,u=xx-(xx|0),v=yy-(yy|0),top=base+w*3;
      const lo=back[p], hi=lo+w*3;
      const left=(x>0?p-1:p)*3,right=(x+1<w?p+1:p)*3;
      const above=(y>0?p-w:p)*3,below=(y+1<h?p+w:p)*3;
      for(let c=0;c<3;c++) {
        const k=3*p+c;
        const reversed=(1-v)*((1-u)*predictor[base+c]+u*predictor[base+3+c])
          +v*((1-u)*predictor[top+c]+u*predictor[top+3+c]);
        const t=dye[lo+c],r=dye[lo+3+c],b=dye[hi+c],d=dye[hi+3+c];
        const corrected=predictor[k]+.5*(dye[k]-reversed);
        const carried=clamp(corrected,Math.min(t,r,b,d),Math.max(t,r,b,d));
        const neighborhood=.25*(predictor[left+c]+predictor[right+c]+predictor[above+c]+predictor[below+c]);
        next[k]=fade*(carried+diffusion*(neighborhood-carried));
      }
    }
    [dye,next]=[next,dye];
  }

  function render(out: Uint8ClampedArray) {
    for(let p=0;p<size;p++) {
      const k=p*3,j=p*4;
      // Soft grazing light on a concentration ridge, not on a baked normal
      // map. The underfold and highlights deform along with the pigment.
      const q=p>=w && p%w!==0 ? k-(w+1)*3 : k;
      const fold=clamp(((dye[q]-dye[k])+(dye[q+1]-dye[k+1])+(dye[q+2]-dye[k+2]))*.21,-.18,.18);
      for(let c=0;c<3;c++) {
        const light=lookup(dye[k+c]);
        out[j+c]=light+(fold>0?(255-light)*fold:light*fold);
      }
      out[j+3]=255;
    }
  }
  // Begin mid-pour so the static accessible view also has resolved filaments.
  // This initializes *concentration*, once, at simulation resolution. Even the
  // very first stroke can peel dye out of this state. No images are sampled.
  function initialCondition() {
    for(const inlet of flow.inlets) {
      const {x,y,ax,ay,width:r,phase,absorb}=inlet;
      const length=inlet.reach*(1-Math.exp(-.29*(flow.age-inlet.delay)));
      const radius=r*(1.5+.20*(flow.age-inlet.delay)),bound=length+radius*3;
      for(let j=Math.max(0,Math.floor(y-bound));j<Math.min(h,y+bound+1);j++)
        for(let i=Math.max(0,Math.floor(x-bound));i<Math.min(w,x+bound+1);i++) {
          let u=(i-x)*ax+(j-y)*ay, v=(j-y)*ax-(i-x)*ay;
          if(u< -2*r || u>length+2.4*radius || Math.abs(v)>3.6*radius) continue;
          v-=.64*r*(Math.sin(phase+u/short*14)-Math.sin(phase));
          u+=.37*r*noise(i/(r*1.4)+phase,j/(r*1.4));
          v+=.48*r*noise(i/(r*1.9),j/(r*1.9)+phase);
          const head=((u-length+.27*radius)/radius)**2+(v/(1.43*radius))**2;
          const core=Math.exp(-1.85*head)*(.33+.12*noise(i/r,j/r+phase));
          // Backtrace a parcel through the two starting vortex lips.
          for(const side of [-1,1]) {
            const cx=length-.24*radius,cy=side*radius*.89,a=u-cx,b=v-cy;
            const turn=-side*(2.5+.80*Math.sin(phase+side))*Math.exp(-(a*a+b*b)/(1.8*radius*radius));
            u=cx+a*Math.cos(turn)-b*Math.sin(turn);v=cy+a*Math.sin(turn)+b*Math.cos(turn);
          }
          const envelope=clamp((length-u)/r+.25,0,1);
          const band=v/(r*(.66+.42*clamp(u/length,0,1)));
          const neck=Math.exp(-.84*band*band)*envelope;
          const lip=((u-length)/(.68*radius))**2+(v/(radius*1.54))**2;
          const crown=Math.exp(-1.55*lip)*(.45+.52*Math.exp(-11*(lip-.61)**2));
          const silk=.72+.17*Math.cos(band*7.3+.8*Math.sin(phase+u/r*.47))+.11*Math.sin(band*13-u/r*.6);
          const amount=(neck*1.26+crown*1.18)*silk+core, p=(j*w+i)*3;
          for(let c=0;c<3;c++) dye[p+c]+=absorb[c]*amount;
        }
    }
  }
  initialCondition();
  return {stir:flow.stir, render, step(dt:number) {
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);flow.step(dt);feed(dt);transport(dt);
  }};
}
