import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { and,asc,eq,isNull,or,sql } from "drizzle-orm";
import { db } from "@/db/client";
import { bentoDossiers as d,bentoEntries as e,promptNotes as n } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { MAX_IMAGE_PIXELS } from "@/modules/media/image-policy";
import { bentoImage,countBento,getBento,noteJoin,visible } from "./service";
import { aestheticEvidence,synthesizeBatch,tasteTarget } from "./taste-model";
import type { Dossier,DossierAuthor,StudioState,TasteRun } from "./taste";
import { addPalettes } from "./palette-facts";
import { extractPalette } from "./palette";
import { FixedWindowRateLimiter } from "@/modules/ai/fixed-window-rate-limiter";

const limiter=new FixedWindowRateLimiter(30,60_000);
const changed=()=>new ApiError(409,"BENTO_RUN_CHANGED","分析状态已改变或另一窗口正在处理。请刷新后继续。");
const status=(run:TasteRun|null|undefined)=>run?{id:run.id,total:run.ids.length,offset:run.offset,mode:run.mode}:null;
export async function dossierState(owner:string):Promise<StudioState>{
  const [record]=await db.select().from(d).where(eq(d.userId,owner));
  return {total:await countBento(owner),profile:record?.profile??null,run:status(record?.run)};
}
export async function beginDossier(owner:string,mode:Dossier["mode"]){
  const rows=await db.select({id:e.id}).from(e).leftJoin(n,noteJoin).where(visible(owner)).orderBy(asc(e.createdAt),asc(e.id));
  if(!rows.length)throw new ApiError(422,"EMPTY_COLLECTION","先收录一件作品，再建立美学档案。");
  const run:TasteRun={id:randomUUID(),ids:rows.map(r=>r.id),mode,offset:0,examined:0,pictures:0,taste:null,model:"",target:await tasteTarget(owner,mode)};
  const [newRun]=await db.insert(d).values({userId:owner,run}).onConflictDoUpdate({target:d.userId,set:{run,lease:null,leaseAt:null},setWhere:isNull(d.run)}).returning({id:d.userId});
  if(!newRun)throw changed();
  return status(run);
}
export async function saveDossierAuthor(owner:string,author:DossierAuthor){
  let avatar=author.avatar;
  if(avatar){
    try{
      const bytes=Buffer.from(avatar.slice(avatar.indexOf(",")+1),"base64");
      const img=sharp(bytes,{limitInputPixels:1024*1024});
      if((await img.metadata()).format!=="jpeg")throw Error();
      avatar="data:image/jpeg;base64,"+(await img.rotate().resize(192,192,{fit:"cover"}).jpeg({quality:84}).toBuffer()).toString("base64");
    }catch{throw new ApiError(422,"BENTO_AVATAR","头像无法读取，请重新选择图片。");}
  }
  const byline={...author,avatar};
  const [row]=await db.update(d).set({profile:sql`jsonb_set(${d.profile},'{author}',${JSON.stringify(byline)}::jsonb)`})
    .where(and(eq(d.userId,owner),sql`${d.profile} is not null`)).returning({author:sql<DossierAuthor>`${d.profile}->'author'`});
  if(!row)throw new ApiError(409,"BENTO_NO_REPORT","请先建立一份美学档案。");
  return row.author;
}
export async function discardDossierRun(owner:string,id:string){
  const rows=await db.update(d).set({run:null,lease:null,leaseAt:null}).where(and(eq(d.userId,owner),sql`${d.run}->>'id'=${id}`)).returning({id:d.userId});
  if(!rows.length)throw changed();
}
export async function processDossier(owner:string,id:string,offset:number,signal?:AbortSignal){
  if(!limiter.consume(owner))throw new ApiError(429,"BENTO_RATE","调用过于频繁，请稍后继续。");
  const lease=randomUUID(),key=and(eq(d.userId,owner),sql`${d.run}->>'id'=${id} and (${d.run}->>'offset')::int=${offset}`);
  const [claimed]=await db.update(d).set({lease,leaseAt:new Date()}).where(and(key,or(isNull(d.lease),sql`${d.leaseAt}<now()-interval '15 minutes'`))).returning({run:d.run});
  if(!claimed?.run)throw changed();
  const run=claimed.run,owned=and(key,eq(d.lease,lease));
  try {
    const ids=run.ids.slice(offset,offset+(run.mode==="visual"?6:24));
    const evidence:ReturnType<typeof aestheticEvidence>[]=[],tiles:(Buffer|null)[]=[];
    for(const entryId of ids){
      signal?.throwIfAborted();
      const entry=await getBento(owner,entryId).catch(err=>{if(err instanceof ApiError&&err.status===404)return null;throw err;});
      if(!entry)continue;
      const work=aestheticEvidence(entry);evidence.push(work);
      let tile:Buffer|null=null;
      if(run.mode==="visual"&&entry.cover){
        try{
          const {bytes}=await bentoImage(owner,entryId,0);
          tile=await sharp(bytes,{limitInputPixels:MAX_IMAGE_PIXELS}).rotate().resize(320,320,{fit:"contain",background:"#777777"}).flatten({background:"#777777"}).png().toBuffer();
          if(!work.colors.length)work.colors=await extractPalette(bytes);
        }catch{ /* A missing or unreadable cover is counted as text-only. */ }
      }
      tiles.push(tile);
    }
    signal?.throwIfAborted();
    const result=evidence.length?await synthesizeBatch(owner,run.mode,run.taste,run.examined,evidence,tiles,signal,run.target):null;
    const next={...run,offset:offset+ids.length,examined:run.examined+evidence.length,pictures:run.pictures+tiles.filter(Boolean).length,taste:result?.taste??run.taste,model:result?.model??run.model};
    next.paletteFacts=addPalettes(run.paletteFacts,evidence.map(w=>w.colors));
    const done=next.offset>=run.ids.length;
    const profile:Dossier|null=done&&next.taste?{version:1,completedAt:new Date().toISOString(),mode:run.mode,model:next.model,total:run.ids.length,examined:next.examined,pictures:next.pictures,taste:next.taste,paletteFacts:next.paletteFacts}:null;
    // Merge the latest byline in the same UPDATE, including edits made while
    // this batch was analysing. Never feed a byline to the model.
    const saved=await db.update(d).set({run:done?null:next,lease:null,leaseAt:null,...(profile?{profile:sql`${JSON.stringify(profile)}::jsonb || (case when ${d.profile}->'author' is not null then jsonb_build_object('author', ${d.profile}->'author') else '{}'::jsonb end)`}:{})}).where(owned).returning({author:sql<DossierAuthor|null>`${d.profile}->'author'`});
    if(!saved.length)throw changed();
    return {run:status(done?null:next),profile:profile&&saved[0].author?{...profile,author:saved[0].author}:profile};
  }catch(err){
    await db.update(d).set({lease:null,leaseAt:null}).where(owned);
    throw err;
  }
}
