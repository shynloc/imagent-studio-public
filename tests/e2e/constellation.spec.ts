import { expect, test } from "@playwright/test";

test("keeps an empty private atlas empty until the visitor explicitly opens the sample",async({page})=>{
  await page.route("**/api/v1/bento/atlas?**",r=>r.fulfill({json:{data:[]}}));
  await page.goto("/bento?view=map");
  await expect(page.getByRole("heading",{name:"第一条星轨，始于一个标签"})).toBeVisible();
  await expect(page.getByRole("button",{name:/^聚焦：/})).toHaveCount(0);
  await page.getByRole("link",{name:"先探索示例星图"}).click();
  await expect(page.getByRole("button",{name:/^聚焦：/})).toHaveCount(6);
});

for (const width of [1440,390]) {
  test(`explores the public specimen atlas without reading private works at ${width}px`,async({page},info)=>{
    let reads=0;
    await page.route("**/api/v1/bento/atlas?**",async r=>{reads++;await r.abort();});
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto("/bento?view=map&demo=1");
    await expect(page.getByRole("navigation",{name:"灵感工作区"}).getByRole("link",{name:"美学DNA",exact:true})).toHaveAttribute("aria-current","page");
    const atlas=page.getByRole("region",{name:"美学DNA",exact:true});
    await expect(atlas.getByRole("heading",{name:"美学DNA Aesthetic DNA",exact:true})).toBeVisible();
    const stars=atlas.getByRole("button",{name:/^聚焦：/});
    await expect(stars).toHaveCount(6);
    await expect(stars.first()).toHaveAttribute("aria-pressed","true");
    await expect(atlas.locator("svg path[data-active]")).toHaveCount(6);
    await expect.poll(()=>atlas.locator("img").first().evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const inspector=atlas.getByRole("complementary",{name:"作品关系"});
    await expect(inspector.getByRole("button",{name:/海岬灯塔.*落日/})).toBeVisible();
    await atlas.scrollIntoViewIfNeeded();
    await atlas.screenshot({path:info.outputPath("atlas-"+width+".png"),style:".topbar, .mobile-navigation, nextjs-portal { visibility:hidden !important }"});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    if(width===1440){
      await atlas.getByRole("button",{name:"全屏观测"}).click();
      await expect(atlas.getByRole("button",{name:"退出全屏"})).toHaveAttribute("aria-pressed","true");
      await atlas.getByRole("button",{name:"退出全屏"}).click();
    }
    await stars.filter({hasText:"潮汐观测"}).focus();await page.keyboard.press("Enter");
    await expect(inspector.getByRole("heading",{name:"潮汐观测"})).toBeVisible();
    await inspector.getByRole("button",{name:/海岬灯塔.*海岸/}).click();
    await expect(atlas.getByRole("button",{name:"聚焦：海岬灯塔"})).toHaveAttribute("aria-pressed","true");
    await inspector.getByRole("button",{name:"#海岸 ↗"}).click();
    await expect(atlas.getByRole("heading",{name:"由「海岸」相连"})).toBeVisible();
    await expect(stars).toHaveCount(2);
    await page.reload();await expect(stars).toHaveCount(2);
    await atlas.getByRole("searchbox",{name:"筛选标签"}).fill("不存在");
    await expect(atlas.getByText(/没有匹配的标签/)).toBeVisible();
    expect(reads).toBe(0);
  });
}
test("retries a private plate, paginates both ways, and provides a usable cover fallback",async({page})=>{
  let offline=true;
  await page.route("**/api/v1/bento/atlas?**",r=>{
    const p=new URL(r.request().url()).searchParams;
    if(p.get("view")==="map")return r.fulfill({json:{data:[{name:"版画",count:7}]}});
    if(offline)return r.fulfill({status:503,json:{error:{message:"测试读取失败"}}});
    const last=p.has("cursor");
    return r.fulfill({json:{data:Array.from({length:last?1:6},(_,i)=>({
      id:"work-"+(last?7:i+1),title:"作品 "+(last?7:i+1),thumbnail:null,labels:["版画"],palette:[],
    })),meta:{nextCursor:last?null:"page2"}}});
  });
  await page.goto("/bento?view=map");
  await expect(page.getByRole("region",{name:"美学DNA"}).getByRole("alert")).toContainText("测试读取失败");
  offline=false;
  await page.getByRole("button",{name:"重试读取作品"}).click();
  const inspector=page.getByRole("complementary",{name:"作品关系"});
  await expect(inspector.getByRole("link",{name:/作品 1/})).toHaveAttribute("href","/bento/work-1");
  await page.getByRole("button",{name:"下一版 →"}).click();
  await expect(page.getByRole("button",{name:"聚焦：作品 7"})).toBeVisible();
  await expect(page.getByRole("button",{name:"下一版 →"})).toBeDisabled();
  await page.getByRole("button",{name:"← 上一版"}).click();
  await expect(page.getByRole("button",{name:/^聚焦：/})).toHaveCount(6);
});
