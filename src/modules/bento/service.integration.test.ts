// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";

// Opt in explicitly; never write fixtures to the normal development or production DB.
const run = process.env.BENTO_QA_DB === "1";
describe.skipIf(!run)("Bento PostgreSQL integration", () => {
  const owner=randomUUID(), other=randomUUID();
  let db:typeof import("@/db/client").db;
  let s:typeof import("@/db/schema");
  let api:typeof import("./service");
  beforeAll(async()=>{
    const url=new URL(process.env.DATABASE_URL!);
    if(!["127.0.0.1","localhost"].includes(url.hostname)||!["/pn_bento_test","/prompt_notebook_test","/pn_bento_suite_test"].includes(url.pathname)) throw new Error("Refusing to seed a non-test database");
    ({db}=await import("@/db/client")); s=await import("@/db/schema"); api=await import("./service");
    await db.insert(s.user).values([owner,other].map(id=>({id,email:id+"@example.test",name:"Bento QA"})));
  });
  it("tracks old-client stars, live edits and trash; preserves annotations when unstarred",async()=>{
    const [n]=await db.insert(s.promptNotes).values({userId:owner,title:"Original",prompt:"Original content",favorite:true}).returning();
    const entry=await api.getBento(owner,n.id,true);
    expect(entry.images).toEqual([]);
    await expect(api.getBento(other,entry.id)).rejects.toMatchObject({status:404});
    await db.update(s.promptNotes).set({title:"Renamed", prompt:"Latest text", archivedAt:new Date()}).where(eq(s.promptNotes.id,n.id));
    await expect(api.getBento(owner,entry.id)).rejects.toMatchObject({status:404});
    await db.update(s.promptNotes).set({archivedAt:null,deletedAt:new Date()}).where(eq(s.promptNotes.id,n.id));
    expect((await api.listBento(owner,"Renamed",null,null)).items).toEqual([]);
    await db.update(s.promptNotes).set({deletedAt:null}).where(eq(s.promptNotes.id,n.id));
    expect((await api.getBento(owner,entry.id)).originalPrompt).toBe("Latest text");
    const edit=api.editBentoSchema.parse({...entry,title:"Inspiration",memory:"private text",customPalette:["#112233"]});
    await api.editBento(owner,entry.id,edit);
    await expect(api.editBento(owner,entry.id,edit)).rejects.toMatchObject({status:409});
    await db.update(s.promptNotes).set({favorite:false}).where(eq(s.promptNotes.id,n.id));
    expect(await api.getBento(owner,entry.id)).toMatchObject({source:"detached",noteId:null,memory:"private text",creativePrompt:"Latest text",customPalette:["#112233"]});
    expect((await api.listBento(other,"",null,null)).items).toEqual([]);
    expect((await api.listBento(owner,"Inspiration",null,null)).items[0]).not.toHaveProperty("memory");
  });
  it("pristine stars disappear on unstar; bulk favorite writes cannot duplicate a bookmark",async()=>{
    const [note]=await db.insert(s.promptNotes).values({userId:owner,title:"Bulk",prompt:"A"}).returning();
    for(let i=0;i<2;i++) await db.update(s.promptNotes).set({favorite:true}).where(eq(s.promptNotes.id,note.id));
    expect((await api.listBento(owner,"Bulk",null,null)).items).toHaveLength(1);
    await db.update(s.promptNotes).set({favorite:false}).where(eq(s.promptNotes.id,note.id));
    expect((await api.listBento(owner,"Bulk",null,null)).items).toHaveLength(0);
  });
  it("backs up and restores local pictures, private annotations and both prompts into a different account",async()=>{
    const {default:sharp}=await import("sharp");
    const {NotebookTransferService,notebookExportSchema}=await import("@/modules/transfer/notebook-transfer");
    const [from,to]=[randomUUID(),randomUUID()];
    await db.insert(s.user).values([from,to].map(id=>({id,email:id+"@example.test",name:"Transfer QA"})));
    const png=await sharp({create:{width:4,height:3,channels:3,background:"#754527"}}).png().toBuffer();
    const entry=await api.collectUpload(from,png,"Portable picture");
    const original=await api.getBento(from,entry.id);
    const [note]=await db.insert(s.promptNotes).values({userId:from,title:"Linked",prompt:"Base",favorite:true,archivedAt:new Date()}).returning();
    await db.update(s.bentoEntries).set({stylePrompt:"Ink wash",memory:"Linked private memory",version:2}).where(eq(s.bentoEntries.noteId,note.id));
    await api.editBento(from,entry.id,api.editBentoSchema.parse({...original,memory:"personal",stylePrompt:"Loose brushwork",creativePrompt:"A single pear",aestheticTags:["纸纹","暖色"]}));
    const profile={version:1 as const,mode:"text" as const,completedAt:new Date().toISOString(),model:"fixture",total:1,examined:1,pictures:0,
      taste:{colors:["暖色"],aesthetics:["留白"],design:[],visual:[],cautions:[],brief:"用纸纹画新主体。"}};
    await db.insert(s.bentoCollections).values({userId:from,name:"空收藏集"});
    await db.insert(s.bentoDossiers).values({userId:from,profile});
    const tx=new NotebookTransferService();
    const doc=notebookExportSchema.parse(await tx.export(from));
    if(doc.version!==3)throw new Error("Expected portable Bento backup");
    expect(doc.files).toHaveLength(1);expect(doc.bento).toHaveLength(2);
    expect(doc.bentoCollections).toEqual(["空收藏集"]);expect(doc.bentoDossier).toEqual(profile);
    await expect(tx.import(to,{...doc,files:doc.files.map(f=>({...f,sha256:"0".repeat(64)}))})).rejects.toMatchObject({status:422});
    await tx.import(to,doc);
    const [restored]=(await api.listBento(to,"",null,null)).items;
    const detail=await api.getBento(to,restored.id);
    expect(detail).toMatchObject({memory:"personal",stylePrompt:"Loose brushwork",creativePrompt:"A single pear",aestheticTags:["纸纹","暖色"]});
    const profiles=()=>db.select().from(s.bentoDossiers).where(eq(s.bentoDossiers.userId,to));
    expect((await profiles())[0].profile).toEqual(profile);
    const newer={...profile,taste:{...profile.taste,brief:"接收方的新创作指令"}};
    await db.update(s.bentoDossiers).set({profile:newer}).where(eq(s.bentoDossiers.userId,to));
    expect((await api.bentoImage(to,restored.id,0)).bytes.equals(png)).toBe(true);
    expect(detail.images[0].objectKey).not.toBe(original.images[0].objectKey);
    await expect(api.bentoImage(from,restored.id,0)).rejects.toMatchObject({status:404});
    await api.editBento(to,restored.id,api.editBentoSchema.parse({...detail,memory:"Newer recipient edit"}));
    await tx.import(to,doc);
    expect((await api.getBento(to,restored.id)).memory).toBe("Newer recipient edit");
    expect((await profiles())[0].profile).toEqual(newer);
    expect((await db.select().from(s.bentoCollections).where(eq(s.bentoCollections.userId,to))).map(c=>c.name)).toEqual(["空收藏集"]);
    expect(await db.select().from(s.localMediaObjects).where(eq(s.localMediaObjects.userId,to))).toHaveLength(1);
    const bookmarks=await db.select().from(s.bentoEntries).where(eq(s.bentoEntries.userId,to));
    expect(bookmarks).toHaveLength(2);
    expect(bookmarks.find(b=>b.source==="note")).toMatchObject({stylePrompt:"Ink wash",memory:"Linked private memory"});
  });
  it("collects only the selected result, rejects references and other owners, survives history deletion",async()=>{
    const [job]=await db.insert(s.aiGenerationJobs).values({userId:owner,idempotencyKey:randomUUID(),requestFingerprint:"qa",status:"succeeded",prompt:"Study of blue",modelId:"synthetic",modelName:"Fixture",providerType:"openai-compatible",width:1024,height:1024,imageCount:2,quality:"auto"}).returning();
    const assets=await db.insert(s.aiGenerationAssets).values(["result","result","reference"].map((role,ordinal)=>({
      userId:owner,jobId:job.id,role,ordinal,storageProvider:"external",objectKey:"qa-"+ordinal,displayUrl:"https://example.test/"+ordinal,thumbnailUrl:"https://example.test/"+ordinal,
      mimeType:"image/png",width:1024,height:1024,sizeBytes:4500,
    }))).returning();
    const chosen=assets[1];
    await expect(api.collectResult(other,chosen.id)).rejects.toMatchObject({status:404});
    await expect(api.collectResult(owner,assets[2].id)).rejects.toMatchObject({status:404});
    const [a,b]=await Promise.all([api.collectResult(owner,chosen.id),api.collectResult(owner,chosen.id)]);
    expect(a.id).toBe(b.id);
    await db.delete(s.aiGenerationJobs).where(eq(s.aiGenerationJobs.id,job.id));
    const saved=await api.getBento(owner,a.id);
    expect(saved.images.map(i=>i.objectKey)).toEqual([chosen.objectKey]);
    expect(saved.provenance).toMatchObject({jobId:job.id,assetId:chosen.id,model:"synthetic"});
  });
});
