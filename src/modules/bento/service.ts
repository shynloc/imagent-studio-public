import { createHash } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { aiGenerationAssets, aiGenerationJobs, bentoEntries as e, promptImages, promptNotes as n } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { localImageView } from "@/modules/media/local-media-store";
import { MediaService } from "@/modules/media/media-service";
import { inspectImage } from "@/modules/media/image-policy";
import { PicbedGenerationMediaStore } from "@/modules/generation/generation-media-store";
import { NoteService } from "@/modules/notes/note-service";
import { extractPalette } from "./palette";
import type { BentoCard, BentoDetail, BentoImage } from "./types";

const missing = () => new ApiError(404, "BENTO_NOT_FOUND", "灵感不存在或已移出。");
export const visible = (owner: string) => and(eq(e.userId, owner), or(isNull(e.noteId),
  and(eq(n.favorite,true), isNull(n.archivedAt), isNull(n.deletedAt))));
export const noteJoin = and(eq(e.noteId,n.id), eq(e.userId,n.userId));
export async function countBento(owner:string){
  const [row]=await db.select({total:sql<number>`count(*)::int`}).from(e).leftJoin(n,noteJoin).where(visible(owner));
  return Number(row.total);
}
const titleExpr = sql<string>`coalesce(nullif(${e.title},''),${n.title},'未命名灵感')`;
function imageOf(i: BentoImage, owner: string): BentoImage {
  const { storageProvider, objectKey, displayUrl, thumbnailUrl, mimeType, width, height, sizeBytes, palette } = localImageView(owner,i);
  return { storageProvider, objectKey, displayUrl, thumbnailUrl, mimeType, width, height, sizeBytes, ...(palette ? { palette } : {}) };
}
const cursorShape = z.tuple([z.iso.datetime(), z.uuid()]);
export async function listBento(owner: string, query: string, cursor: string | null, collection: string | null, tag?:string|null, pageSize: 6 | 36 = 36) {
  let after;
  if (cursor) {
    try { after = cursorShape.parse(JSON.parse(Buffer.from(cursor, "base64url").toString())); }
    catch { throw new ApiError(422,"BENTO_CURSOR","分页位置无效。"); }
  }
  const rows = await db.select({ id:e.id, noteId:e.noteId, source:e.source, title:titleExpr, collection:e.collection,
    image:sql<BentoImage | null>`${e.images}->0`, createdAt:e.createdAt })
    .from(e).leftJoin(n,noteJoin).where(and(visible(owner),
      query ? sql`strpos(lower(concat_ws(' ', ${titleExpr}, ${e.collection}, ${e.style}, ${e.interpretation}, ${e.creativePrompt}, ${e.stylePrompt}, ${e.memory}, ${n.prompt}, ${e.provenance}->>'prompt')),lower(${query})) > 0` : undefined,
      collection ? eq(e.collection,collection) : undefined,
      tag ? sql`(${e.aestheticTags} ? ${tag} or exists (select 1 from note_tags nt join tags t on t.id=nt.tag_id and t.user_id=nt.user_id where nt.note_id=${e.noteId} and nt.user_id=${owner} and t.name=${tag}))` : undefined,
      after ? sql`(${e.createdAt},${e.id}) < (${after[0]}::timestamptz,${after[1]}::uuid)` : undefined))
    .orderBy(desc(e.createdAt),desc(e.id)).limit(pageSize + 1);
  const more = rows.length > pageSize;
  const page = rows.slice(0,pageSize);
  const ids = page.flatMap(r => r.noteId ? [r.noteId] : []);
  const covers = ids.length ? await db.selectDistinctOn([promptImages.noteId]).from(promptImages)
    .where(and(eq(promptImages.userId,owner),inArray(promptImages.noteId,ids)))
    .orderBy(asc(promptImages.noteId),desc(promptImages.isCover),asc(promptImages.sortOrder)) : [];
  const byNote = new Map(covers.map(i => [i.noteId,i]));
  const last = page.at(-1);
  return { items: page.map(r => {
    const cover = r.noteId ? byNote.get(r.noteId) : r.image;
    return { id:r.id,title:r.title,source:r.source,collection:r.collection,cover:cover ? imageOf(cover,owner) : null,createdAt:r.createdAt.toISOString() } satisfies BentoCard;
  }), nextCursor: more && last ? Buffer.from(JSON.stringify([last.createdAt.toISOString(),last.id])).toString("base64url") : null };
}

export async function getBento(owner:string,id:string,fromNote=false): Promise<BentoDetail> {
  const [row] = await db.select({ entry:e, title:titleExpr }).from(e).leftJoin(n,noteJoin)
    .where(and(visible(owner),eq(fromNote?e.noteId:e.id,id))).limit(1);
  if (!row) throw missing();
  const entry = row.entry;
  const note = entry.noteId ? await new NoteService().get(owner,entry.noteId) : null;
  if (note && (!note.favorite || note.archivedAt || note.deletedAt)) throw missing();
  const images = (note ? [...note.images].sort((a,b) => Number(b.isCover)-Number(a.isCover)) : entry.images).map(i => imageOf(i,owner));
  return { id:entry.id, source:entry.source, noteId:entry.noteId, title:row.title, collection:entry.collection,
    createdAt:entry.createdAt.toISOString(), images,cover:images[0] ?? null, tags:note?.tags.map(t=>t.name) ?? [],
    provenance:note ? { sourceUrl:note.sourceUrl,sourceTitle:note.sourceTitle,model:note.model } : entry.provenance,
    originalPrompt:note?.prompt ?? String(entry.provenance.prompt ?? ""),negativePrompt:entry.negativePrompt || note?.negativePrompt || "",
    style:entry.style,interpretation:entry.interpretation,memory:entry.memory,creativePrompt:entry.creativePrompt,
    stylePrompt:entry.stylePrompt,customPalette:entry.customPalette,aestheticTags:entry.aestheticTags,version:entry.version };
}

async function saveOnce(owner:string, record: Omit<typeof e.$inferInsert,"userId">) {
  const [created] = await db.insert(e).values({...record,userId:owner}).onConflictDoNothing().returning({id:e.id});
  if (created) return created;
  const [existing] = await db.select({id:e.id}).from(e).where(and(eq(e.userId,owner),eq(e.source,record.source),eq(e.sourceKey,record.sourceKey)));
  if (!existing) throw new ApiError(409,"BENTO_RETRY","记录刚被更改，请再试一次。");
  return existing;
}
export async function collectUpload(owner:string,bytes:Buffer,title:string,collection="") {
  const key = createHash("sha256").update(bytes).digest("hex");
  const [existing] = await db.select({id:e.id}).from(e).where(and(eq(e.userId,owner),eq(e.source,"upload"),eq(e.sourceKey,key)));
  if (existing) return existing;
  let palette:string[];
  try { await inspectImage(bytes); palette=await extractPalette(bytes); }
  catch { throw new ApiError(422,"BENTO_IMAGE","图片无效或尺寸过大，请使用 JPEG、PNG 或 WebP 原图。"); }
  const image = await new MediaService().upload(owner,bytes,["bento"]);
  return saveOnce(owner,{source:"upload",sourceKey:key,title,collection,images:[{...image,palette}]});
}
export async function collectResult(owner:string,assetId:string) {
  const [result] = await db.select({image:aiGenerationAssets, job:aiGenerationJobs}).from(aiGenerationAssets)
    .innerJoin(aiGenerationJobs,and(eq(aiGenerationJobs.id,aiGenerationAssets.jobId),eq(aiGenerationJobs.userId,owner)))
    .where(and(eq(aiGenerationAssets.userId,owner),eq(aiGenerationAssets.id,assetId),eq(aiGenerationAssets.role,"result"),eq(aiGenerationJobs.status,"succeeded")));
  if (!result) throw missing();
  const {image,job} = result;
  return saveOnce(owner,{source:"generation",sourceKey:assetId,title:job.prompt.slice(0,80),images:[imageOf(image,owner)],
    negativePrompt:job.negativePrompt ?? "",provenance:{jobId:job.id,assetId,model:job.modelId,quality:job.quality,
      width:job.width,height:job.height,parameters:job.parameters,prompt:job.prompt}});
}
export const editBentoSchema = z.object({version:z.number().int().positive(),title:z.string().trim().min(1).max(200),
  collection:z.string().trim().max(80),aestheticTags:z.array(z.string().trim().min(1).max(60)).max(20).transform(v=>[...new Set(v)]).optional(),style:z.string().max(4000),interpretation:z.string().max(20000),
  memory:z.string().max(20000),creativePrompt:z.string().max(50000),negativePrompt:z.string().max(8000),
  stylePrompt:z.string().max(20000).optional(),customPalette:z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(8)});
export async function editBento(owner:string,id:string,{version,...values}:z.infer<typeof editBentoSchema>) {
  const visibleEntry = db.select({id:e.id}).from(e).leftJoin(n,noteJoin).where(and(visible(owner),eq(e.id,id)));
  const [edited] = await db.update(e).set({...values,version:version+1}).where(and(eq(e.userId,owner),eq(e.id,id),eq(e.version,version),inArray(e.id,visibleEntry))).returning({id:e.id});
  if (!edited) throw new ApiError(409,"BENTO_CHANGED","记录已更改或不再可见。请保留你的输入，重新打开后再保存。");
  return edited;
}
export async function bentoImage(owner:string,id:string,index:number) {
  const entry = await getBento(owner,id);
  const image = entry.images[index];
  if (!image || !["local","external","picbed"].includes(image.storageProvider)) throw missing();
  const bytes = await new PicbedGenerationMediaStore().read({...image,storageProvider:image.storageProvider as "local"|"picbed"|"external"},owner);
  return { image, bytes };
}

export async function removeBento(owner:string,id:string,version:number) {
  return db.transaction(async tx=>{
    const [entry]=await tx.select({noteId:e.noteId}).from(e).leftJoin(n,noteJoin)
      .where(and(visible(owner),eq(e.id,id))).limit(1);
    if(!entry)throw missing();
    if(entry.noteId)await tx.select({id:n.id}).from(n).where(and(eq(n.id,entry.noteId),eq(n.userId,owner))).for("update");
    const [removed]=await tx.delete(e).where(and(eq(e.userId,owner),eq(e.id,id),eq(e.version,version))).returning({id:e.id});
    if(!removed)throw new ApiError(409,"BENTO_CHANGED","笔记已更改，请刷新后确认移除。");
    if(entry.noteId)await tx.update(n).set({favorite:false,version:sql`${n.version}+1`}).where(and(eq(n.id,entry.noteId),eq(n.userId,owner),eq(n.favorite,true)));
    return removed;
  });
}
