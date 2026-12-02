import { expect,test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";

async function register(request:APIRequestContext){
  const r=await request.post("/api/auth/sign-up/email",{data:{email:"transfer-"+crypto.randomUUID()+"@example.test",name:"QA",password:"synthetic-test-account-only"}});
  expect(r.ok(),await r.text()).toBe(true);
}
test("restores the local file in another account and reconciles the gallery with the dashboard",async({page,playwright,baseURL})=>{
  await register(page.request);
  const dest=await playwright.request.newContext({baseURL});
  try{
    await register(dest);
    const file=await sharp({create:{width:32,height:48,channels:3,background:"#571860"}}).png().toBuffer();
    const upload=await page.request.post("/api/v1/bento?title=Archive",{headers:{"content-type":"image/png"},data:file});
    const original=(await upload.json()).data.id;
    expect((await dest.get("/api/v1/bento/"+original)).status()).toBe(404);
    expect((await dest.post("/api/v1/bento/"+original+"/analysis?index=0")).status()).toBe(404);
    const doc=await (await page.request.get("/api/v1/account/export")).json();
    expect(doc.version).toBe(3);
    const preview=await dest.post("/api/v1/account/import/preview",{data:doc});
    expect((await preview.json()).data.bento).toBe(1);
    for(let i=0;i<2;i++){
      const result=await dest.post("/api/v1/account/import/commit",{data:doc});
      expect(result.ok(),await result.text()).toBe(true);
    }
    const entries=(await (await dest.get("/api/v1/bento")).json()).data;
    expect(entries).toHaveLength(1);
    const image=await dest.get("/api/v1/bento/"+entries[0].id+"/image?index=0");
    expect((await image.body()).equals(file)).toBe(true);
    const dashboard=await dest.get("/api/v1/dashboard");
    expect((await dashboard.json()).data.summary).toMatchObject({totalBento:1,totalFavorites:0});
  }finally{await dest.dispose();}
});
