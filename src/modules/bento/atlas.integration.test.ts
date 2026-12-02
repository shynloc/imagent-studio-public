// @vitest-environment node
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeAll,describe,expect,it,vi } from "vitest";
import { dossierSchema,exportDossier,type Taste } from "./taste";

const taste:Taste={colors:["琥珀暖灰"],aesthetics:["印刷质感"],design:["留白"],visual:["侧光"],cautions:["证据有限"],brief:"保持哑光材质，让主体自由变化。"};
const batch=vi.hoisted(()=>vi.fn());
vi.mock("./taste-model",async orig=>({...await orig<typeof import("./taste-model")>(),synthesizeBatch:batch,tasteTarget:async()=>"qa-only"}));
describe.skipIf(process.env.BENTO_QA_DB!=="1")("私人美学工作区 · PostgreSQL",()=>{
  let schema:typeof import("@/db/schema"),db:typeof import("@/db/client").db;
  const owner=randomUUID(),other=randomUUID();
  beforeAll(async()=>{
    const url=new URL(process.env.DATABASE_URL??"");
    if(!["localhost","127.0.0.1"].includes(url.hostname)||!["/pn_bento_test","/prompt_notebook_test"].includes(url.pathname))throw new Error("Expected isolated Bento QA database");
    schema=await import("@/db/schema");({db}=await import("@/db/client"));
    await db.insert(schema.user).values([owner,other].map(id=>({id,name:"Atlas QA",email:id+"@example.test"})));
    await db.insert(schema.bentoEntries).values(Array.from({length:26},(_,i)=>({userId:i===25?other:owner,source:"upload" as const,sourceKey:randomUUID(),title:"Study "+i,style:"纸纹",
      memory:"DO_NOT_SEND_MEMORY",creativePrompt:"DO_NOT_SEND_PROMPT",customPalette:["#AB1234"],aestheticTags:i<2?["留白"]:[],collection:i<2?"Shelf":""})));
  });
  it("counts owned exact-tag edges; renaming and dissolving shelves cannot delete works",async()=>{
    const a=await import("./atlas"),s=await import("./service");
    expect(await a.mapIndex(owner)).toEqual([{name:"留白",count:2}]);
    expect(await a.mapIndex(other)).toEqual([]);
    expect((await s.listBento(owner,"",null,null,"留白")).items.length).toBe(2);
    expect((await s.listBento(owner,"",null,null,"留")).items.length).toBe(0);
    await a.changeCollection(owner,"create","Empty");
    await expect(a.changeCollection(owner,"create","Empty")).rejects.toMatchObject({status:409});
    await a.changeCollection(owner,"rename","Shelf","Studio");
    expect(await a.collectionIndex(owner)).toEqual([{name:"Studio",count:2},{name:"Empty",count:0}]);
    await a.changeCollection(owner,"remove","Studio");expect(await s.countBento(owner)).toBe(25);
  });
  it("pages visible specimens only and merges entry and source tags without exposing private fields",async()=>{
    const {mapThread}=await import("./atlas");
    const user=randomUUID(),label="特别版";
    await db.insert(schema.user).values({id:user,name:"Thread QA",email:user+"@example.test"});
    const [note]=await db.insert(schema.promptNotes).values({userId:user,title:"Included",prompt:"Never send",favorite:true}).returning();
    const tags=await db.insert(schema.tags).values([label,"来自笔记"].map(name=>({name,userId:user}))).returning();
    await db.insert(schema.noteTags).values(tags.map(t=>({userId:user,noteId:note.id,tagId:t.id})));
    await db.update(schema.bentoEntries).set({aestheticTags:[label,"来自灵感"],memory:"Private memory",customPalette:["#ABCDEF"]}).where(eq(schema.bentoEntries.noteId,note.id));
    await db.insert(schema.bentoEntries).values(Array.from({length:7},(_,i)=>({
      userId:user,title:"Print "+i,source:"upload" as const,sourceKey:randomUUID(),aestheticTags:[label],
    })));
    const one=await mapThread(user,label,null);
    expect(one.items).toHaveLength(6);expect(one.nextCursor).toBeTruthy();
    const two=await mapThread(user,label,one.nextCursor);
    expect(two.items).toHaveLength(2);expect(two.nextCursor).toBeNull();
    const works=[...one.items,...two.items];expect(new Set(works.map(w=>w.id)).size).toBe(8);
    const src=works.find(w=>w.title==="Included")!;
    expect(src.labels.sort()).toEqual([label,"来自笔记","来自灵感"].sort());
    expect(src.palette).toEqual(["#ABCDEF"]);
    expect(Object.keys(src).sort()).toEqual(["id","title","thumbnail","labels","palette"].sort());
    expect((await mapThread(other,label,null)).items).toEqual([]);
    await db.update(schema.promptNotes).set({archivedAt:new Date()}).where(eq(schema.promptNotes.id,note.id));
    expect((await mapThread(user,"来自笔记",null)).items).toEqual([]);
  });
  it("freezes all 25 works, rejects stale/concurrent and foreign steps, preserves the previous dossier on failure",async()=>{
    const d=await import("./dossier");
    const run=(await d.beginDossier(owner,"text"))!;
    expect(run.total).toBe(25);await expect(d.beginDossier(owner,"text")).rejects.toMatchObject({status:409});
    await expect(d.processDossier(other,run.id,0)).rejects.toMatchObject({status:409});
    batch.mockResolvedValue({taste,model:"test-only"});
    const results=await Promise.allSettled([d.processDossier(owner,run.id,0),d.processDossier(owner,run.id,0)]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    expect(batch).toHaveBeenCalledTimes(1);
    const sent=batch.mock.calls[0][4];expect(sent).toHaveLength(24);expect(JSON.stringify(sent)).not.toContain("DO_NOT_SEND");
    expect(sent[0].colors).toEqual(["#AB1234"]);
    await db.insert(schema.bentoEntries).values({userId:owner,source:"upload",sourceKey:randomUUID(),title:"Late addition"});
    batch.mockRejectedValueOnce(new Error("model offline"));
    await expect(d.processDossier(owner,run.id,24)).rejects.toThrow("offline");
    expect((await d.dossierState(owner)).run?.offset).toBe(24);
    const final=await d.processDossier(owner,run.id,24);
    expect(final.profile).toMatchObject({total:25,examined:25,pictures:0,mode:"text",taste,paletteFacts:{works:25}});expect(final.run).toBeNull();
    expect(dossierSchema.parse(JSON.parse(exportDossier(final.profile!,"json")))).toEqual(final.profile);
    expect(exportDossier(final.profile!,"md")).toContain(taste.brief);
    const next=(await d.beginDossier(owner,"visual"))!;
    expect(next.total).toBe(26);
    await d.discardDossierRun(owner,next.id);
    expect((await d.dossierState(owner)).profile).toEqual(final.profile);
    expect((await d.dossierState(other)).profile).toBeNull();
    const author={name:"书衣测试",avatar:null,links:[{label:"作品集",url:"https://example.test/portfolio"}]};
    await expect(d.saveDossierAuthor(other,author)).rejects.toMatchObject({status:409});
    await d.saveDossierAuthor(owner,author);
    const rebuild=(await d.beginDossier(owner,"text"))!;batch.mockResolvedValue({taste,model:"fixture"});
    await d.processDossier(owner,rebuild.id,0);const rebuilt=await d.processDossier(owner,rebuild.id,24);
    expect(dossierSchema.parse(rebuilt.profile).author).toEqual(author);
    expect(JSON.stringify(batch.mock.calls.at(-1))).not.toContain("书衣测试");
    expect((await db.select().from(schema.bentoDossiers).where(eq(schema.bentoDossiers.userId,owner)))[0].lease).toBeNull();
  });
});
