import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";

const profile={version:1,completedAt:"2026-12-02T00:00:00Z",model:"排版校样 · 示例模型",total:18,examined:16,pictures:11,mode:"visual",
  paletteFacts:{works:14,counts:{"青":10,"橙":8,"黄":5,"蓝":3}},
  taste:{colors:["低饱和的青绿铺底，朱橙色留给画面中最小的一处。"],aesthetics:["纸张的毛边、细小的错版与套色叠印。"],design:["主体偏离中线，为右侧留出整片空白。"],
    visual:["漫射的侧光，克制的局部反差。"],cautions:["此为排版测试数据，并非真实用户的分析。"],brief:"保留暖纸底和矿物色块。\n为新主体留出呼吸的空间。"}};
const groups=["植物观察手记","海岸色彩研究","几何与秩序","夜航星图","手工织物","古版画","自然图鉴","微观世界","山野来信","原收藏"].map((name,i)=>({name,count:i*3}));
for(const width of [1440,390])test("edition, private offline exports and clothbound shelf at "+width,async({page},info)=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.route("**/api/v1/bento/dossier",r=>r.fulfill({json:{data:{total:18,profile,run:null}}}));
  await page.goto("/bento?view=profile");
  const article=page.getByRole("article",{name:"我的美学档案"});
  await expect(article.getByRole("heading",{name:"色卡事实"})).toBeVisible();
  await article.screenshot({path:info.outputPath("edition-"+width+".png"),style:".topbar,.mobile-navigation,nextjs-portal{visibility:hidden!important}"});
  if(width===1440)for(const f of ["html","png","pdf"]){
    const done=page.waitForEvent("download");await page.getByRole("button",{name:"导出 "+f.toUpperCase(),exact:true}).click();
    const file=await done,where=info.outputPath("edition."+f);await file.saveAs(where);const bytes=await readFile(where);
    expect(file.suggestedFilename()).toBe("我的美学档案-2026-12-02."+f);
    if(f==="html"){expect(bytes.toString()).toContain(profile.taste.brief);expect(bytes.toString()).toContain("data:image/svg+xml");expect(bytes.toString()).not.toMatch(/<script|\/api\/v1/);}
    if(f==="png"){expect(bytes.subarray(1,4).toString()).toBe("PNG");expect(bytes.readUInt32BE(20)).toBeGreaterThan(1100);}
    if(f==="pdf"){expect(bytes.subarray(0,8).toString()).toBe("%PDF-1.4");expect(bytes.subarray(-6).toString()).toBe("%%EOF\n");}
  }
  await page.route("**/api/v1/bento/atlas?view=collections",r=>r.fulfill({json:{data:groups}}));
  await page.goto("/bento?view=collections");const shelf=page.getByLabel("收藏集书架");
  await expect(shelf.getByRole("link")).toHaveCount(10);const density=page.getByLabel("每行集数");
  await density.selectOption(width===390?"2":"4");
  await expect.poll(()=>shelf.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(width===390?2:4);
  await shelf.screenshot({path:info.outputPath("books-"+width+".png")});
  await page.reload();await expect(density).toHaveValue(width===390?"2":"4");
  await shelf.getByLabel("管理收藏集：植物观察手记").click();await expect(shelf.getByRole("button",{name:"改名"})).toBeVisible();
  const manage=shelf.getByRole("button",{name:"改名"});await expect(manage).toHaveCSS("color","rgb(40, 39, 33)");await expect(manage).toHaveCSS("background-color","rgb(255, 250, 240)");
  await expect(shelf.getByRole("link",{name:/植物观察手记/})).toHaveAttribute("href",/collection=/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("edits an optional report byline, embeds its avatar offline and retains the real RGB samples",async({page},info)=>{
  const keywords={colors:["青绿","暖橙","纸白"],aesthetics:["套色","印刷","旧纸"],design:["留白","非对称","层次"],visual:["侧光","细纹","近景"],cautions:["样本","例外","范围"]};
  const editorial={summary:"用暖色固定视线，让纸白隔开相邻色块。".repeat(13),keywords,terms:[{name:"套色",meaning:"逐版叠印不同的颜色。"}]};
  let author={name:"",avatar:null as string|null,links:[] as {label:string;url:string}[]};
  await page.route("**/api/v1/bento/dossier",r=>{
    if(r.request().method()==="POST"){const v=r.request().postDataJSON();expect(v.action).toBe("author");author=v.author;return r.fulfill({json:{data:author}});}
    return r.fulfill({json:{data:{total:18,run:null,profile:{...profile,author,taste:{...profile.taste,editorial},paletteFacts:{...profile.paletteFacts,samples:{青:"#34A699"}}}}}});
  });
  await page.goto("/bento?view=profile");const report=page.getByRole("article",{name:"我的美学档案"});
  await expect(report.locator(".ed-overview")).toContainText(editorial.summary);await expect(report.locator(".ed-chapter .ed-keys span")).toHaveCount(15);
  await expect(report.locator(".ed-preferred-colors")).toContainText("RGB(52, 166, 153)");
  await page.getByText("编辑报告署名、头像和社媒").click();await page.getByLabel("报告用户名").fill("测试藏家");
  const photo=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=c.height=24;const ctx=c.getContext("2d")!;ctx.fillStyle="#619475";ctx.fillRect(0,0,24,24);return c.toDataURL().split(",")[1];});
  await page.getByLabel("上传头像").setInputFiles({name:"portrait.png",mimeType:"image/png",buffer:Buffer.from(photo,"base64")});
  await page.getByRole("button",{name:"添加社媒链接"}).click();await page.getByLabel("平台名称 1").fill("作品集");await page.getByLabel("社媒地址 1").fill("https://example.test/portfolio");
  await page.getByRole("button",{name:"保存报告署名"}).click();await expect(report.getByRole("img",{name:"作者头像"})).toBeVisible();await page.reload();
  await expect(report.getByRole("link",{name:"作品集 ↗"})).toHaveAttribute("href","https://example.test/portfolio");
  for(const format of ["HTML","PNG","PDF"]){const pending=page.waitForEvent("download");await page.getByRole("button",{name:"导出 "+format}).click();const file=await pending;const path=info.outputPath("personal."+format.toLowerCase());await file.saveAs(path);
    if(format==="HTML"){const html=await readFile(path,"utf8");expect(html).toContain("data:image/jpeg;base64,");expect(html).toContain("测试藏家");expect(html).toContain("https://example.test/portfolio");expect(html).not.toContain("编辑报告署名");}}
});

test("retains the final lines of long reports in offline HTML, escapes literal markup and paginates PDF",async({page},info)=>{
  const literal="<script>example</script>",tail="最后一行：藏青与朱砂。",brief=("紙上の色彩 · 书页观察\n").repeat(100)+literal+tail;
  await page.route("**/api/v1/bento/dossier",r=>r.fulfill({json:{data:{profile:{...profile,taste:{...profile.taste,brief}},run:null,total:18}}}));
  await page.goto("/bento?view=profile");
  for(const format of ["HTML","PDF"]){
    const pending=page.waitForEvent("download");await page.getByRole("button",{name:"导出 "+format}).click();
    const path=info.outputPath("long."+format.toLowerCase());await(await pending).saveAs(path);const data=await readFile(path);
    if(format==="HTML"){expect(data.toString()).toContain(tail);expect(data.toString()).toContain("&lt;script&gt;example");}
    else expect(Number(data.toString("latin1").match(/\/Type \/Pages \/Count (\d+)/)?.[1])).toBeGreaterThan(3);
  }
});
