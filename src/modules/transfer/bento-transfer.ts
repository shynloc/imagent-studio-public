import { createHash } from "node:crypto";
import { and,eq,sql } from "drizzle-orm";
import { db } from "@/db/client";
import { bentoEntries,bentoCollections,bentoDossiers } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { LocalMediaStore,localMediaIdFromObjectKey,localMediaUrl } from "@/modules/media/local-media-store";
import { inspectImage, MAX_GENERATED_IMAGE_BYTES } from "@/modules/media/image-policy";
import type { NotebookExportV2,NotebookExportV3 } from "./transfer-schema";
import { notebookExportV3Schema } from "./transfer-schema";
import { TRANSFER_MAX_BYTES } from "./limits";

const digest=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const tooLarge=()=>new ApiError(413,"BACKUP_TOO_LARGE","备份超过 44 MiB；请使用服务器数据库与媒体卷的完整备份。没有生成不完整的文件。");
export async function includeBento(owner:string,base:NotebookExportV2){
  const [rows,collections,[dossier]]=await Promise.all([
    db.select().from(bentoEntries).where(eq(bentoEntries.userId,owner)),
    db.select({name:bentoCollections.name}).from(bentoCollections).where(eq(bentoCollections.userId,owner)),
    db.select({profile:bentoDossiers.profile}).from(bentoDossiers).where(eq(bentoDossiers.userId,owner))]);
  const refs=[...base.notes,...base.characterProfiles,...rows].flatMap(r=>r.images.filter(i=>i.storageProvider==="local"));
  const keys=new Set(refs.map(i=>i.objectKey));
  if(!rows.length&&!keys.size&&!collections.length&&!dossier?.profile){
    if(Buffer.byteLength(JSON.stringify(base))>TRANSFER_MAX_BYTES)throw tooLarge();
    return base;
  }
  const files:NotebookExportV3["files"]=[];
  const store=new LocalMediaStore(owner);
  let size=0;
  for(const key of keys){
    const id=localMediaIdFromObjectKey(owner,key);
    if(!id)throw new ApiError(422,"BACKUP_IMAGE","私有图片引用无效，无法生成完整备份。");
    const length=(await store.metadata(id)).sizeBytes;
    size+=4*Math.ceil(length/3);
    if(size>TRANSFER_MAX_BYTES)throw tooLarge();
    const {data}=await store.read(id);
    files.push({key,bytes:data.toString("base64"),sha256:digest(data)});
  }
  const portable=notebookExportV3Schema.parse({...base,version:3,files,bentoCollections:collections.map(c=>c.name),bentoDossier:dossier?.profile??undefined,bento:rows.map(r=>({...r,annotated:r.version>1,createdAt:r.createdAt.toISOString()}))});
  if(Buffer.byteLength(JSON.stringify(portable))>TRANSFER_MAX_BYTES)throw tooLarge();
  return portable;
}

export async function restoreFiles(owner:string,doc:NotebookExportV3){
  const store=new LocalMediaStore(owner);
  const replacements=new Map<string,Awaited<ReturnType<typeof store.upload>> & Awaited<ReturnType<typeof inspectImage>>>();
  // Validate the entire set before provisioning any file in the destination.
  const validated=[];
  for(const f of doc.files){
    const data=Buffer.from(f.bytes,"base64");
    if(data.toString("base64")!==f.bytes || digest(data)!==f.sha256)throw new ApiError(422,"BACKUP_CHECKSUM","备份图片校验失败。");
    try{validated.push({key:f.key,data,meta:await inspectImage(data,MAX_GENERATED_IMAGE_BYTES)});}
    catch{throw new ApiError(422,"BACKUP_IMAGE","备份包含无效图片。");}
  }
  for(const {key,data,meta} of validated){
    const old=localMediaIdFromObjectKey(owner,key);
    if(old){
      const existing=await store.read(old).catch(()=>null);
      if(existing&&existing.data.equals(data)){
        replacements.set(key,{...meta,storageProvider:"local",objectKey:key,displayUrl:localMediaUrl(old),thumbnailUrl:localMediaUrl(old)});
        continue;
      }
    }
    const stored=await store.upload({data,mimeType:meta.mimeType,filename:"restore",path:""},true);
    replacements.set(key,{...stored,...meta});
  }
  const rewrite=<T extends {storageProvider:string;objectKey:string}>(image:T):T=>image.storageProvider==="local"?{...image,...replacements.get(image.objectKey)!}:image;
  return {...doc,notes:doc.notes.map(n=>({...n,images:n.images.map(rewrite)})),characterProfiles:doc.characterProfiles.map(p=>({...p,images:p.images.map(rewrite)})),
    bento:doc.bento.map(b=>({...b,images:b.images.map(rewrite)}))};
}

export async function restoreBento(owner:string,rows:NotebookExportV3["bento"],noteMap:Map<string,string>){
  let restored=0;
  for(const {annotated,createdAt,...source} of rows){
    const values={...source,userId:owner,createdAt:new Date(createdAt),version:annotated?2:1};
    if(source.noteId){
      const noteId=noteMap.get(source.noteId);
      if(!noteId)throw new ApiError(422,"BENTO_IMPORT_NOTE","找不到对应的原笔记。");
      // Note insertion already made the bookmark, including hidden archived/trash ones.
      // Never re-star a note the recipient subsequently unstarred or overwrite annotations.
      const changed=await db.update(bentoEntries).set({...values,noteId,sourceKey:noteId})
        .where(and(eq(bentoEntries.userId,owner),eq(bentoEntries.noteId,noteId),eq(bentoEntries.version,1))).returning({id:bentoEntries.id});
      if(changed.length)restored++;
    }else{
      const added=await db.insert(bentoEntries).values(values).onConflictDoNothing().returning({id:bentoEntries.id});
      if(added.length)restored++;
    }
  }
  return restored;
}

export async function restoreCatalog(owner:string,doc:NotebookExportV3){
  const names=[...new Set(doc.bentoCollections)].filter(n=>n!=="原收藏");
  if(names.length)await db.insert(bentoCollections).values(names.map(name=>({userId:owner,name}))).onConflictDoNothing();
  if(doc.bentoDossier)await db.insert(bentoDossiers).values({userId:owner,profile:doc.bentoDossier}).onConflictDoUpdate({
    target:bentoDossiers.userId,set:{profile:doc.bentoDossier},setWhere:sql`${bentoDossiers.profile} is null`});
}
