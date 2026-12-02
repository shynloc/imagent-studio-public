import { pigments } from "./ink-palette";

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const tau = Math.PI * 2;
export const stride = 4; // The water is smooth over several pigment cells.
const cycle = 24;

// A seeded gradient-noise stream function. Taking its rotated spatial gradient
// gives correlated eddies without drawing the noise itself into the pigment.
function streamNoise(random: () => number) {
  const table = Float32Array.from({ length: 256 }, () => random() * tau);
  const gx = table.map(t => Math.cos(t)), gy = table.map(t => Math.sin(t));
  const smooth = (s: number) => s*s*s*(s*(s*6-15)+10);
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), a = x-i, b = y-j;
    const dot = (dx: number, dy: number) => {
      const k = (Math.imul(i+dx, 73) ^ Math.imul(j+dy, 151)) & 255;
      return gx[k]*(a-dx) + gy[k]*(b-dy);
    };
    const u = smooth(a), v = smooth(b);
    return (1-v)*((1-u)*dot(0,0)+u*dot(1,0)) + v*((1-u)*dot(0,1)+u*dot(1,1));
  };
}

type Inlet = {
  x: number; y: number; ax: number; ay: number; phase: number;
  delay: number; reach: number; width: number; absorb: number[];
};

export function createInkFlow(w: number, h: number, random = Math.random) {
  const short = Math.min(w,h);
  const cw = Math.ceil((w-1)/stride)+2, ch = Math.ceil((h-1)/stride)+2;
  const psi = new Float32Array(cw*ch), vx = new Float32Array(cw*ch), vy = vx.slice();
  const wakeX = vx.slice(), wakeY = vy.slice();
  let age = 0, time = 0, inlets: Inlet[] = [];

  function nextPour() {
    const colors = pigments(6,random), start = random()*tau;
    inlets = [0,3,1,4,2,5].map((index,i) => {
      // A pair on opposite sides starts first; the other pairs arrive later.
      const angle = start + (Math.floor(i/2)/6+(i%2)/2)*tau + (random()-.5)*.18;
      const ux = Math.cos(angle), uy = Math.sin(angle), edge = .49/Math.max(Math.abs(ux),Math.abs(uy));
      const x = (.5+ux*edge)*(w-1), y = (.5+uy*edge)*(h-1);
      const a = Math.atan2(h*.5-y,w*.5-x)+(random()-.5)*.97;
      return { x,y,ax:Math.cos(a),ay:Math.sin(a),phase:random()*tau,
        delay:Math.floor(i/2)*1.15, reach:Math.min(short*.50, Math.hypot(w*.5-x,h*.5-y)*(.62+.13*random())),
        width:short*(.028+.009*random()), absorb:colors[index].map(c => -Math.log((c+22)/277)) };
    });
  }

  function currents(dt: number) {
    const length = short*.235, drift = time*.10;
    for (let j=0,k=0;j<ch;j++) for (let i=0;i<cw;i++,k++) {
      const x=i*stride/length,y=j*stride/length;
      psi[k] = short*short*(.0058*noise(x+drift,y-drift*.43)+.0019*noise(x*2.6-drift*.6,y*2.6+drift*.45)
        +.00044*noise(x*6.7+drift*.35,y*6.7-drift*.8));
    }
    const decay = Math.exp(-1.65*dt);
    for (let y=0,k=0;y<ch;y++) for (let x=0;x<cw;x++,k++) {
      const l=x>0?1:0,r=x<cw-1?1:0,t=y>0?cw:0,b=y<ch-1?cw:0;
      vx[k]=(psi[k+b]-psi[k-t])/((b&&t?2:1)*stride)+wakeX[k];
      vy[k]=(psi[k-l]-psi[k+r])/((l&&r?2:1)*stride)+wakeY[k];
      wakeX[k]*=decay; wakeY[k]*=decay;
    }
    for (const inlet of inlets) {
      const s=age-inlet.delay;
      if (s<=0 || s>15) continue;
      const {x,y,ax,ay,phase,reach,width} = inlet;
      const front=reach*(1-Math.exp(-s*.34));
      const speed=short*.25*Math.exp(-Math.max(0,s-5)*.48);
      // A narrow feeding jet, with counter-rotating rolls shed by its lips.
      // The front slows and unfolds; rolls already released keep travelling.
      const curls: {x:number;y:number;r:number;omega:number}[]=[];
      for(let i=0;i<5;i++) {
        const t=s-i*.97;
        if(t<=0||t>10) continue;
        const run=reach*(1-Math.exp(-t*.36));
        const r=width*(.85+.24*t), sway=.043*short*Math.sin(phase+run/short*11+i*.74);
        for(const side of [-1,1]) {
          const cross=sway+side*r*(1.07+.28*Math.sin(i+phase+side));
          const displacement=run+r*.55*Math.cos(phase+i*1.9+side);
          const cx=x+ax*displacement-ay*cross, cy=y+ay*displacement+ax*cross;
          const omega=side*short*.108/r*Math.min(1,t*2)*Math.exp(-t*.22-i*.08);
          curls.push({x:cx,y:cy,r,omega});
          // A smaller, offset roll breaks the perfect symmetry of the head.
          const slip=.76+.23*Math.sin(phase+i+side+t*.36);
          curls.push({x:cx-ay*side*r*slip-ax*r*.68,y:cy+ax*side*r*slip-ay*r*.68,r:r*.47,omega:-omega*1.34});
        }
      }
      const bound=front+short*.20;
      for(let j=Math.max(0,Math.floor((y-bound)/stride));j<Math.min(ch,(y+bound)/stride+1);j++)
        for(let i=Math.max(0,Math.floor((x-bound)/stride));i<Math.min(cw,(x+bound)/stride+1);i++) {
          const px=i*stride-x,py=j*stride-y,u=px*ax+py*ay;
          if(u < -3*width || u>front+width*3) continue;
          const wave=phase+u/short*11+s*.28, steer=.26*Math.cos(wave);
          const v=py*ax-px*ay-.024*short*(Math.sin(wave)-Math.sin(phase+s*.28));
          const aperture=width*(1.35+Math.max(0,u)/short*4.3);
          if(Math.abs(v)>3*aperture) continue;
          const q=v/aperture, beat=.87+.13*Math.sin(s*2.8-u/short*24+phase);
          const jet=speed*beat*Math.exp(-.85*q*q)*clamp((front+3*width-u)/(4*width),0,1);
          const k=j*cw+i;vx[k]+=(ax-ay*steer)*jet;vy[k]+=(ay+ax*steer)*jet;
        }
      for(const curl of curls) {
        const {x,y,r,omega}=curl,span=r*3;
        for(let j=Math.max(0,Math.floor((y-span)/stride));j<Math.min(ch,(y+span)/stride+1);j++)
          for(let i=Math.max(0,Math.floor((x-span)/stride));i<Math.min(cw,(x+span)/stride+1);i++) {
            const a=i*stride-x,b=j*stride-y,spin=omega*Math.exp(-(a*a+b*b)/(2*r*r));
            const k=j*cw+i;vx[k]-=b*spin;vy[k]+=a*spin;
          }
      }
    }
  }

  function stir(nx: number,ny: number,deltaX: number,deltaY: number) {
    if(![nx,ny,deltaX,deltaY].every(Number.isFinite)) return;
    const endX=nx*w,endY=ny*h,dx=deltaX*w,dy=deltaY*h,dist=Math.hypot(dx,dy);
    if(dist<.01 || dist>short*.65) return;
    const radius=short*.065,steps=Math.min(12,Math.max(1,Math.ceil(dist/(.6*radius))));
    // Deposit along the entire stroke. Splitting one pointer event into many
    // small events injects approximately the same impulse at the same places.
    for(let s=0;s<steps;s++) {
      const frac=(s+.5)/steps,px=endX-dx*frac,py=endY-dy*frac,span=radius*2.8;
      for(let j=Math.max(0,Math.floor((py-span)/stride));j<Math.min(ch,(py+span)/stride+1);j++)
        for(let i=Math.max(0,Math.floor((px-span)/stride));i<Math.min(cw,(px+span)/stride+1);i++) {
          const a=(i*stride-px)/radius,b=(j*stride-py)/radius;
          const g=3.2*Math.exp(-.5*(a*a+b*b))/steps,k=j*cw+i,limit=short*.9;
          wakeX[k]=clamp(wakeX[k]+g*((1-b*b)*dx+a*b*dy),-limit,limit);
          wakeY[k]=clamp(wakeY[k]+g*((1-a*a)*dy+a*b*dx),-limit,limit);
        }
    }
  }
  nextPour();
  const noise=streamNoise(random);
  time=age=3.7;
  return { vx,vy,cw,ch,w,h,noise,stir, get age(){return age;}, get inlets(){return inlets;},
    step(dt:number){
      time+=dt;age+=dt;
      if(age>=cycle){age-=cycle;nextPour();}
      currents(dt);
    },
  };
}
