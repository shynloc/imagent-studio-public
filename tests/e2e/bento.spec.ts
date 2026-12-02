import { expect, test, type Page, type BrowserContext } from "@playwright/test";
import sharp from "sharp";
import path from "node:path";
import { reverseResultFixture } from "../../src/test/reverse-fixture";
import type { BentoImage } from "../../src/modules/bento/types";

// Per-worker synthetic account: exercise real authentication without creating
// a burst of new accounts (the release image enforces production throttling).
let testCookies:Awaited<ReturnType<BrowserContext["cookies"]>>|undefined;
async function register(page:Page) {
  if(testCookies){await page.context().addCookies(testCookies);return;}
  const r=await page.request.post("/api/auth/sign-up/email",{ data:{
    email:"bento-"+crypto.randomUUID()+"@example.test", name:"Bento QA", password:"synthetic-test-account-only",
  }});
  expect(r.ok(),await r.text()).toBe(true);
  testCookies=await page.context().cookies();
}
const swatch=async(background:string)=>sharp({create:{width:48,height:64,channels:3,background}}).png().toBuffer();
test("downloads the completed private taste dossier in both formats without requesting another analysis",async({page})=>{
  await register(page);let writes=0;
  const profile={version:1,mode:"visual",model:"fixture-vision",total:4,examined:3,pictures:2,completedAt:"2026-12-02T00:00:00Z",
    paletteFacts:{works:2,counts:{"橙":2}},taste:{colors:["低饱和暖色"],aesthetics:["复古"],design:["不对称"],visual:["漫射光"],cautions:["样本有限"],brief:"保留漫射光，为新主体留白。"}};
  await page.route("**/api/v1/bento/dossier",r=>{if(r.request().method()!=="GET")writes++;return r.fulfill({json:{data:{total:6,profile,run:null}}});});
  await page.goto("/bento?view=profile");await expect(page.getByRole("heading",{name:"色卡事实"})).toBeVisible();
  for(const [button,format] of [["导出 JSON","json"],["导出 Markdown","md"]]){
    const dl=page.waitForEvent("download");await page.getByRole("button",{name:button}).click();const file=await dl;
    expect(file.suggestedFilename()).toBe("我的美学档案-2026-12-02."+format);
    const stream=await file.createReadStream();if(!stream)throw new Error("Missing download");const chunks=[];
    for await(const chunk of stream)chunks.push(Buffer.from(chunk));const text=Buffer.concat(chunks).toString();
    if(format==="json")expect(JSON.parse(text)).toEqual(profile);else expect(text).toContain(profile.taste.brief);
  }
  expect(writes).toBe(0);
});
test("organizes a work, follows an aesthetic thread and browses the Cover Flow on mobile",async({page})=>{
  test.setTimeout(100_000);
  await register(page);await page.setViewportSize({width:390,height:844});
  const name="纸上展 "+crypto.randomUUID().slice(0,6);
  await page.goto("/bento?view=collections");
  const nav=page.getByRole("navigation",{name:"灵感工作区"});
  await expect(nav.getByRole("link")).toHaveCount(5);
  await page.getByLabel("新收藏集名称").fill(name);
  await page.getByRole("button",{name:"创建收藏集"}).click();
  await page.getByRole("link",{name:new RegExp(name)}).click();
  await expect(page).toHaveURL(new RegExp("collection="));await expect(nav.getByRole("link",{name:"灵感收藏"})).toHaveAttribute("aria-current","page");
  await page.locator("input[type=file]").setInputFiles({name:name+".png",mimeType:"image/png",buffer:await swatch("#9d7144")});
  await expect(page.getByRole("heading",{level:1,name,exact:true})).toBeVisible({timeout:20_000});
  const heads=await page.locator(".bento-page h3").allTextContents();
  expect(heads.findIndex(x=>x.includes("个人记忆"))).toBeLessThan(heads.findIndex(x=>x.includes("艺术风格")));
  await expect(page.getByRole("link",{name:"返回灵感 Bento"})).toBeVisible();
  await page.getByRole("button",{name:"编辑笔记"}).click();
  await expect(page.getByLabel("灵感集",{exact:true})).toHaveValue(name);
  await page.getByLabel("美学标签",{exact:true}).fill("平面构成，暖纸");
  await page.getByRole("button",{name:"保存笔记"}).click();
  await expect(page.getByText("灵感笔记已保存。")).toBeVisible();
  await page.getByRole("link",{name:"#暖纸"}).click();
  await expect(page.getByRole("heading",{name:"由「暖纸」相连"})).toBeVisible();
  await expect(page.getByRole("complementary",{name:"作品关系"}).getByRole("link",{name:new RegExp(name)})).toBeVisible();
  await nav.getByRole("link",{name:"美学档案"}).click();
  await expect(page.getByRole("button",{name:"AI 建立美学档案"})).toBeDisabled();
  await page.getByRole("combobox",{name:"分析方式"}).selectOption("text");await page.getByRole("checkbox",{name:/同意向我的模型/}).check();
  await expect(page.getByRole("button",{name:"AI 建立美学档案"})).toBeEnabled();
  const second=await page.request.post("/api/v1/bento?title=Amber",{headers:{"content-type":"image/png"},data:await swatch("#c68834")});expect(second.ok()).toBe(true);
  await nav.getByRole("link",{name:"灵感影院"}).click();const cinema=page.getByRole("region",{name:"Cover Flow 放映台"});
  await expect(cinema.getByRole("link")).toBeVisible();
  const before=await cinema.getByRole("link").getAttribute("href");
  await cinema.getByRole("button",{name:"随机灵感"}).click();await expect(cinema.getByRole("link")).not.toHaveAttribute("href",before!);
  await cinema.getByRole("button",{name:"全屏播放"}).click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
  await page.keyboard.press("Escape");await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test("reviews AI suggestions privately, saves two prompts and hands off only the style",async({page})=>{
  await register(page);
  const r=await page.request.post("/api/v1/bento",{headers:{"content-type":"image/png"},data:await swatch("#b36041")});
  expect(r.ok()).toBe(true);
  const id=(await r.json()).data.id,url="/bento/"+id;
  const noModel=await page.request.post("/api/v1/bento/"+id+"/analysis?index=0");
  expect(noModel.status()).toBe(422);
  expect((await noModel.json()).error.code).toBe("AI_REVERSE_PROMPT_NOT_CONFIGURED");
  const suggestions={style:"平面版画",interpretation:"冷暖对照",creativePrompt:"近岸山峦与落日",stylePrompt:"以大色块、纸纹和留白描绘新的主体",negativePrompt:"厚重反光"};
  await page.route("**/bento/*/analysis?index=0",route=>{
    expect(route.request().postData()).toBeNull();
    return route.fulfill({json:{data:suggestions}});
  });
  await page.goto(url);
  await page.getByRole("button",{name:"编辑笔记"}).click();
  await page.getByLabel("艺术风格",{exact:true}).fill("手写风格");
  await page.getByLabel("个人记忆",{exact:true}).fill("private memory");
  await page.getByRole("button",{name:"AI 分析当前图片"}).click();
  await expect(page.getByLabel("采用艺术风格")).not.toBeChecked();
  if(process.env.BENTO_PREVIEW_DIR) await page.locator(".bento-analysis").screenshot({path:path.join(process.env.BENTO_PREVIEW_DIR,"bento-ai-review.png")});
  await page.getByRole("button",{name:/采用所选建议/}).click();
  await expect(page.getByLabel("艺术风格",{exact:true})).toHaveValue("手写风格");
  await expect(page.getByLabel("个人记忆",{exact:true})).toHaveValue("private memory");
  await expect(page.getByLabel("风格提示词",{exact:true})).toHaveValue(suggestions.stylePrompt);
  await page.getByRole("button",{name:"保存笔记"}).click();
  await expect(page.getByText("灵感笔记已保存。")).toBeVisible();
  await page.reload();
  await expect(page.getByText(suggestions.creativePrompt,{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"沿用风格创作"}).click();
  await expect(page.getByLabel("Prompt",{exact:true})).toHaveValue(suggestions.stylePrompt);
  await expect(page.getByLabel("负面提示词",{exact:true})).toHaveValue("");
  await expect(page.getByAltText("参考图 1",{exact:true})).toHaveCount(0);
  await page.goto(url);
  page.once("dialog",d=>d.accept());
  await page.getByRole("button",{name:"从灵感 Bento 移除"}).click();
  await expect(page).toHaveURL("/bento");
  expect((await page.request.get("/api/v1/bento/"+id)).status()).toBe(404);
});
test("uploads, saves private notes, reopens the palette and sends drafts to ImageHub",async({page})=>{
  await register(page);
  const pic=await swatch("#166e79");
  await page.goto("/favorites");
  await expect(page).toHaveURL("/bento");
  await page.locator("input[type=file]").setInputFiles({name:"青釉.png",mimeType:"image/png",buffer:pic});
  await expect(page.getByRole("heading",{name:"青釉",exact:true})).toBeVisible();
  const detail=page.url();
  await expect(page.getByRole("button",{name:"#166E79",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"编辑笔记"}).click();
  await page.getByLabel("个人记忆",{exact:true}).fill("private QA reflection");
  await page.getByLabel("原图复现提示词",{exact:true}).fill("A quiet glazed vase");
  await page.getByRole("button",{name:"复制原色到创作配色"}).click();
  await page.getByLabel("创作色 1",{exact:true}).fill("#8c402b");
  await page.getByRole("button",{name:"锁定创作色 1"}).click();
  await page.getByRole("button",{name:"用原图配色更新未锁定色"}).click();
  await expect(page.getByLabel("创作色 1",{exact:true})).toHaveValue("#8c402b");
  await page.getByRole("button",{name:"保存笔记"}).click();
  await expect(page.getByText("灵感笔记已保存。")).toBeVisible();
  await page.reload();
  await expect(page.getByText("private QA reflection")).toBeVisible();
  await expect(page.getByRole("button",{name:"#166E79",exact:true})).toBeVisible();
  let generated=0;
  page.on("request",req=>{if(req.method()==="POST" && new URL(req.url()).pathname==="/api/v1/generations")generated++;});
  await page.getByRole("button",{name:"只用配色创作"}).click();
  await expect(page.getByLabel("Prompt",{exact:true})).toHaveValue("使用以下配色创作：#8C402B");
  await expect(page.getByAltText("参考图 1",{exact:true})).toHaveCount(0);
  await page.goto(detail);
  await page.getByRole("button",{name:"用作参考图"}).click();
  await expect(page.getByLabel("Prompt",{exact:true})).toHaveValue("A quiet glazed vase");
  await expect(page.getByAltText("参考图 1",{exact:true})).toBeVisible();
  expect(generated).toBe(0);
});

test("rediscovers filtered cards in the theater and follows same-collection links",async({page})=>{
  await register(page);
  const collection="Cinema "+crypto.randomUUID();
  const ids:string[]=[];
  for(const [i,color] of ["#472540","#237054"].entries()) {
    const r=await page.request.post("/api/v1/bento",{headers:{"content-type":"image/png"},data:await swatch(color)});
    expect(r.ok()).toBe(true);
    const id=(await r.json()).data.id;
    const detail=(await (await page.request.get("/api/v1/bento/"+id)).json()).data;
    expect((await page.request.patch("/api/v1/bento/"+id,{data:{...detail,collection,title:"Cinema "+i}})).ok()).toBe(true);
    ids.push(id);
  }
  await page.goto("/bento?"+new URLSearchParams({collection}));
  const open=page.getByRole("button",{name:"灵感影院 · 随机重遇"}), cinema=page.getByRole("dialog",{name:"灵感影院"});
  await open.click();
  const first=await cinema.getByRole("link").getAttribute("href");
  await cinema.getByRole("button",{name:"下一条"}).click();
  await expect(cinema.getByRole("link")).not.toHaveAttribute("href",first!);
  await page.keyboard.press("ArrowLeft");
  await expect(cinema.getByRole("link")).toHaveAttribute("href",first!);
  await page.keyboard.press("Escape");
  await expect(cinema).not.toBeVisible();
  await expect(open).toBeFocused();
  await page.goto("/bento/"+ids[0]);
  const related=page.getByRole("navigation",{name:"相关灵感"});
  await expect(related.getByRole("link",{name:"Cinema 1",exact:true})).toHaveAttribute("href","/bento/"+ids[1]);
  await expect(related.getByRole("link",{name:"Cinema 0",exact:true})).toHaveCount(0);
});
test("switches image and palette together on mobile and sends only the selected image for reverse",async({page})=>{
  await register(page);
  const images: Array<BentoImage & {isCover:boolean;sortOrder:number}>=[];
  for(const [i,color] of ["#192557","#c35a24"].entries()){
    const r=await page.request.post("/api/v1/bento",{headers:{"content-type":"image/png"},data:await swatch(color)});
    expect(r.ok(),await r.text()).toBe(true);
    const d=await page.request.get("/api/v1/bento/"+(await r.json()).data.id);
    images.push({...((await d.json()).data.images[0]),isCover:i===0,sortOrder:i});
  }
  const note=await page.request.post("/api/v1/notes",{data:{title:"Two studies",prompt:"Private note prompt",images,favorite:true}});
  expect(note.ok(),await note.text()).toBe(true);
  const noteId=(await note.json()).data.id;
  await page.setViewportSize({width:390,height:844});
  await page.goto("/settings/appearance");
  await page.getByRole("radio",{name:/经典手札/}).check();
  await page.goto("/bento?note="+noteId);
  await expect(page.getByRole("button",{name:"#192557",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"查看第 2 张图"}).click();
  await expect(page.getByRole("button",{name:"#C35A24",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"#192557",exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  let calls=0;
  await page.route("**/api/v1/ai/reverse-prompt",async route=>{
    calls++;
    expect(route.request().postDataJSON()).toEqual({imageUrl:images[1].displayUrl,additionalRequirements:"",language:expect.any(String)});
    await route.fulfill({json:{data:reverseResultFixture()}});
  });
  await page.getByRole("button",{name:"从这张图反推提示词"}).click();
  expect(calls).toBe(0);
  await page.getByRole("button",{name:"AI 一键反推"}).click();
  await page.getByRole("button",{name:"使用这个 Prompt"}).click();
  await expect(page.getByLabel("原图复现提示词",{exact:true})).toHaveValue(reverseResultFixture().prompt);
  expect(calls).toBe(1);
});

test("renders a synthetic field note as a desktop spread and a single mobile column",async({page},info)=>{
  await register(page);
  // Original geometric test fixture. No personal pictures or real user notes.
  const artwork = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="660" height="760" viewBox="0 0 660 760"><rect width="660" height="760" fill="#ede4cd"/><circle cx="480" cy="178" r="77" fill="#ca704a"/><path d="M0 425 258 225 460 385 660 278V760H0Z" fill="#9ba29a"/><path d="m0 446 194-88 184 79 168-95 114 51v367H0Z" fill="#49646a"/><path d="M0 488q250-62 450-18t210-19v309H0Z" fill="#254b58"/><path d="M0 562q170-40 310-27t350-23v22q-130 17-328 13T0 577Z" fill="#aabbb0"/><path d="M0 638q260-65 407-25t253 4v143H0Z" fill="#213c43"/></svg>');
  const upload=await page.request.post("/api/v1/bento?title="+encodeURIComponent("潮汐观测站"),{
    headers:{"content-type":"image/png"},data:await sharp(artwork).png().toBuffer(),
  });
  expect(upload.ok(),await upload.text()).toBe(true);
  const id=(await upload.json()).data.id;
  const saved=await page.request.patch("/api/v1/bento/"+id,{data:{version:1,title:"潮汐观测站",collection:"沿海观察",
    style:"平面风景版画 · 以大片色面和少量弧线建立纵深。",interpretation:"暖色落日在冷色山脊上停住，远山到近岸逐层加深。最亮的留白给了天空，而不是海浪。",
    memory:"想留下的是傍晚最后一束光，与海面之间那一小段安静。",creativePrompt:"用六种低饱和色绘制海岸，保留纸的留白与版画的硬边。",negativePrompt:"",customPalette:[]}});
  expect(saved.ok(),await saved.text()).toBe(true);
  await page.setViewportSize({width:1440,height:1050});
  await page.goto("/bento/"+id);
  const spread=page.locator(".bento-spread"),plate=spread.locator(".bento-plate"),notes=spread.locator(".bento-page");
  await expect(notes.getByRole("heading",{name:"潮汐观测站"})).toBeVisible();
  await expect(spread.getByRole("button",{name:"复制原始色卡"})).toBeVisible();
  await expect(plate.locator(".bento-art img")).toHaveJSProperty("complete",true);
  expect((await notes.boundingBox())!.x).toBeGreaterThan((await plate.boundingBox())!.x);
  for(const size of ["desktop","mobile"]){
    if(size==="mobile"){
      await page.setViewportSize({width:390,height:844});
      expect((await notes.boundingBox())!.y).toBeGreaterThan((await plate.boundingBox())!.y);
    }
    const file="bento-"+size+".png";
    const target=process.env.BENTO_PREVIEW_DIR?path.join(process.env.BENTO_PREVIEW_DIR,file):info.outputPath(file);
    await page.screenshot({path:target,fullPage:true});
    await info.attach(file,{path:target,contentType:"image/png"});
  }
});
