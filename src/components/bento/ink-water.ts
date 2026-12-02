import { createInkBath, inkDimensions } from "./ink-bath";
import { createHDInk, pigmentResolution } from "./ink-hd";

export { hueDistance, pigments } from "./ink-palette";

export function makeInk(canvas: HTMLCanvasElement, aspect: number, random = Math.random) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const hdSize=pigmentResolution(canvas.clientWidth||600,canvas.clientHeight||600/aspect,window.devicePixelRatio);
  let hd=createHDInk(hdSize.width,hdSize.height,aspect,random);
  let cpu:ReturnType<typeof createInkBath>|undefined, frame:ImageData|undefined;
  function software(){
    const {width,height}=inkDimensions(aspect,canvas.clientWidth>0&&canvas.clientWidth<540);
    canvas.width=width;canvas.height=height;canvas.dataset.inkRenderer="canvas";
    cpu=createInkBath(width,height,random);frame=ctx!.createImageData(width,height);
    cpu.render(frame.data);ctx!.putImageData(frame,0,0);
  }
  if(hd){
    canvas.width=hdSize.width;canvas.height=hdSize.height;canvas.dataset.inkRenderer="hd";
    ctx.drawImage(hd.surface,0,0);
  }else{
    software();
  }
  return {
    step(dt:number){
      if(!Number.isFinite(dt)||dt<=0)return;
      if(hd && hd.lost()){hd.dispose();hd=null;software();}
      if(hd){hd.step(dt);ctx.drawImage(hd.surface,0,0);}
      else if(cpu&&frame){cpu.step(dt);cpu.render(frame.data);ctx.putImageData(frame,0,0);}
    },
    stir(x:number,y:number,dx:number,dy:number){(hd??cpu)?.stir(x,y,dx,dy);},
    dispose(){hd?.dispose();hd=null;},
  };
}
