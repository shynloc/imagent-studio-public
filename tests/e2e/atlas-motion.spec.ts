import { expect,test,type Locator } from "@playwright/test";

const path="/bento?view=map&demo=1";
test("pours real pixels, freezes on pause and enlarges specimens in a sparse group",async({page},info)=>{
  await page.emulateMedia({reducedMotion:"no-preference"});await page.goto(path);
  const field=page.getByRole("group",{name:/套色版画 · 作品星图/});
  await field.scrollIntoViewIfNeeded();const paper=field.locator("canvas");
  const pixels=()=>paper.evaluate(c=>(c as HTMLCanvasElement).toDataURL());
  const width=await field.locator("button").first().evaluate(el=>el.clientWidth);
  const start=await pixels();await expect.poll(pixels).not.toBe(start);
  await page.getByRole("button",{name:/暂停悬浮/}).click();const still=await pixels();
  await page.waitForTimeout(180);expect(await pixels()).toBe(still);
  await field.screenshot({path:info.outputPath("ink.png")});
  await field.getByRole("button",{name:"聚焦：潮汐观测"}).click();
  await page.getByRole("button",{name:"#海岸 ↗"}).click();
  const sparse=page.getByRole("group",{name:"海岸 · 作品星图"});
  await expect.poll(()=>sparse.locator("button").first().evaluate(el=>el.clientWidth)).toBeGreaterThan(width);
});
const firstPos=(node:Locator)=>node.evaluate(el=>[parseFloat((el as HTMLElement).style.left),parseFloat((el as HTMLElement).style.top)]);
const motionSample=(node:Locator)=>node.evaluate(async el=>{
  // Measure in field coordinates. A font swap or mobile toolbar layout shift
  // moves the whole viewport without moving a paused body within the graph.
  const stage=el.parentElement!.getBoundingClientRect();
  const position=()=>[parseFloat(el.style.left)*stage.width/100,parseFloat(el.style.top)*stage.height/100];
  const a=position();await new Promise(r=>setTimeout(r,480));const b=position();
  return Math.hypot(a[0]-b[0],a[1]-b[1]);
});

test("drifts without input, stops to inspect, and keeps the thread endpoints attached during a drag",async({page})=>{
  await page.emulateMedia({reducedMotion:"no-preference"});await page.goto(path);
  const sky=page.getByRole("group",{name:"套色版画 · 作品星图"});
  await sky.scrollIntoViewIfNeeded();
  const nodes=sky.getByRole("button"),first=nodes.first(),second=nodes.nth(1);
  await expect(sky).toHaveAttribute("data-playing","true");
  await expect.poll(()=>motionSample(first)).toBeGreaterThan(1);
  const box=(await second.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await expect.poll(()=>motionSample(second)).toBeLessThan(.06);
  await page.mouse.down();await page.mouse.move(box.x+box.width/2-65,box.y+box.height/2+45,{steps:8});
  await expect(sky).toHaveAttribute("data-dragging","true");
  const aligned=await sky.evaluate(el=>Array.from(el.querySelectorAll<SVGPathElement>("path[data-a]")).every(line=>{
    const numbers=line.getAttribute("d")!.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    const body=(i:string)=>el.querySelector<HTMLElement>(`[data-body="${i}"]`)??el.querySelector<HTMLElement>("[data-core]")!;
    const a=body(line.dataset.a!),b=body(line.dataset.b!);
    return Math.abs(numbers[0]-parseFloat(a.style.left))<.002 && Math.abs(numbers[1]-parseFloat(a.style.top))<.002
      && Math.abs(numbers[4]-parseFloat(b.style.left))<.002 && Math.abs(numbers[5]-parseFloat(b.style.top))<.002;
  }));
  expect(aligned).toBe(true);
  await page.mouse.up();await expect(first).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:/暂停悬浮/}).click();
  await expect(sky).toHaveAttribute("data-playing","false");
  expect(await motionSample(first)).toBeLessThan(.06);
  await second.focus();await page.keyboard.press("Enter");await expect(second).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:/开启悬浮/}).click();
  await expect.poll(()=>motionSample(first)).toBeGreaterThan(1);
});

test.describe("touch and motion preferences",()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}});
  test("starts still, supports direct touch placement without accidental selection, then plays on request",async({page,context})=>{
    await page.emulateMedia({reducedMotion:"reduce"});await page.goto(path);
    expect(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    const sky=page.getByRole("group",{name:"套色版画 · 作品星图"});await sky.scrollIntoViewIfNeeded();
    const stars=sky.getByRole("button"),second=stars.nth(1);
    await expect(sky).toHaveAttribute("data-playing","false");expect(await motionSample(second)).toBeLessThan(.06);
    const start=await firstPos(second),box=(await second.boundingBox())!,x=box.x+box.width/2,y=box.y+box.height/2;
    const touch=await context.newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-36,y:y+38}]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await touch.detach();
    expect(Math.abs((await firstPos(second))[0]-start[0])).toBeGreaterThan(4);
    await expect(stars.first()).toHaveAttribute("aria-pressed","true");
    await second.tap();await expect(second).toHaveAttribute("aria-pressed","true");
    await page.getByRole("button",{name:/开启悬浮/}).tap();
    await expect.poll(()=>motionSample(second)).toBeGreaterThan(1);
  });
});

test("sleeps offscreen and resumes without jumping when the field returns",async({page})=>{
  await page.setViewportSize({width:900,height:360});await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto(path);
  const sky=page.getByRole("group",{name:"套色版画 · 作品星图"}),star=sky.getByRole("button").first();
  await sky.scrollIntoViewIfNeeded();await expect.poll(()=>motionSample(star)).toBeGreaterThan(.5);
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await expect.poll(()=>sky.evaluate(el=>el.getBoundingClientRect().top)).toBeGreaterThan(360);
  await expect.poll(()=>motionSample(star)).toBeLessThan(.06);
  const before=await firstPos(star);await sky.scrollIntoViewIfNeeded();
  const after=await firstPos(star);expect(Math.hypot(before[0]-after[0],before[1]-after[1])).toBeLessThan(4);
  await expect.poll(()=>motionSample(star)).toBeGreaterThan(.5);
});
