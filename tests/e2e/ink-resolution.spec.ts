import { expect, test } from "@playwright/test";

test.use({deviceScaleFactor:2,viewport:{width:1280,height:850}});
const url="/bento?view=map&demo=1#dna-field";

test("uses display-density pigment when supported and keeps the graph after losing the GPU",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,...args:Parameters<typeof get>){
      const ctx=Reflect.apply(get,this,args);
      if(args[0]==="webgl2" && ctx && "getExtension" in ctx && ctx.getExtension("EXT_color_buffer_float")){
        Object.assign(window,{inkTestGL:ctx});
      }
      return ctx;
    } as typeof get;
  });
  await page.goto(url);
  const field=page.getByRole("group",{name:"套色版画 · 作品星图"}),c=field.locator("canvas");
  await field.scrollIntoViewIfNeeded();await expect(c).toHaveAttribute("data-ink-renderer",/hd|canvas/);
  const supported=await page.evaluate(()=>Boolean(Reflect.get(window,"inkTestGL")));
  if(supported){
    await expect(c).toHaveAttribute("data-ink-renderer","hd");
    expect(await c.evaluate(c=>(c as HTMLCanvasElement).width/c.clientWidth)).toBeGreaterThan(1.7);
    await page.evaluate(()=>Reflect.get(window,"inkTestGL").getExtension("WEBGL_lose_context").loseContext());
    await page.getByRole("button",{name:/开启悬浮/}).click();
  }
  await expect(c).toHaveAttribute("data-ink-renderer","canvas");
  await expect(field.getByRole("button")).toHaveCount(6);
});
