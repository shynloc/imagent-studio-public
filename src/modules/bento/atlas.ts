import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { bentoCollections as c, bentoEntries as e, promptNotes as n } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { listBento, noteJoin, visible } from "./service";
import type { AtlasWork } from "./types";

export async function collectionIndex(owner:string) {
  const [shelves,used]=await Promise.all([
    db.select({name:c.name}).from(c).where(eq(c.userId,owner)),
    db.select({name:e.collection,count:sql<number>`count(*)::int`}).from(e).leftJoin(n,noteJoin).where(visible(owner)).groupBy(e.collection),
  ]);
  const counts=new Map(shelves.map(row=>[row.name,0]));
  for(const row of used) if(row.name) counts.set(row.name,row.count);
  return [...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"zh"));
}

export async function changeCollection(owner:string,action:"create"|"rename"|"remove",name:string,next?:string) {
  if(name==="原收藏"||next==="原收藏") throw new ApiError(422,"RESERVED_COLLECTION","原收藏是系统收藏集。");
  await db.transaction(async tx=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${owner}),1742)`);
    const target=action==="create"?name:next;
    if(action!=="remove" && target){
      const [old]=await tx.select({id:e.id}).from(e).where(and(eq(e.userId,owner),eq(e.collection,target))).limit(1);
      if(old)throw new ApiError(409,"DUPLICATE_COLLECTION","已存在同名收藏集。");
      const inserted=await tx.insert(c).values({userId:owner,name:target}).onConflictDoNothing().returning({id:c.id});
      if(!inserted.length) throw new ApiError(409,"DUPLICATE_COLLECTION","已存在同名收藏集。");
    }
    if(action!=="create"){
      const rows=await tx.update(e).set({collection:next??"",version:sql`${e.version}+1`}).where(and(eq(e.userId,owner),eq(e.collection,name))).returning({id:e.id});
      const removed=await tx.delete(c).where(and(eq(c.userId,owner),eq(c.name,name))).returning({id:c.id});
      if(!rows.length&&!removed.length) throw new ApiError(404,"COLLECTION_NOT_FOUND","收藏集不存在。");
    }
  });
}

export async function mapIndex(owner:string) {
  // UNION deduplicates a tag present on both the source note and the Bento entry.
  return Array.from(await db.execute<{name:string; count:number}>(sql`
    with items as (
      select ${e.id} as id, ${e.aestheticTags} as labels, ${e.noteId} as note_id
      from ${e} left join ${n} on ${noteJoin} where ${visible(owner)}
    ), membership as (
      select id, jsonb_array_elements_text(labels) as name from items
      union select i.id,t.name from items i join note_tags nt on nt.note_id=i.note_id
      join tags t on t.id=nt.tag_id and t.user_id=nt.user_id where nt.user_id=${owner}
    ) select name,count(*)::int as count from membership group by name order by count(*) desc,name
  `));
}

/** Reuse the gallery's visibility, cover resolution and keyset cursor. Bulk
 * hydrate only the six works on this plate; do not fetch six private notebooks. */
export async function mapThread(owner: string, tag: string, cursor: string | null) {
  const { items, nextCursor } = await listBento(owner, "", cursor, null, tag, 6);
  if (!items.length) return { items: [], nextCursor };
  const rows = await db.select({
    id: e.id, own: e.aestheticTags, palette: e.customPalette,
    inherited: sql<string[]>`array(select t.name from note_tags nt
      join tags t on t.id=nt.tag_id and t.user_id=nt.user_id
      where nt.note_id=${e.noteId} and nt.user_id=${owner} order by t.name)`,
  }).from(e).leftJoin(n, noteJoin).where(and(visible(owner), inArray(e.id, items.map(w => w.id))));
  const byId = new Map(rows.map(row => [row.id, row]));
  return { items: items.flatMap((w): AtlasWork[] => {
    const row = byId.get(w.id);
    if (!row) return [];
    const labels = [...new Set([...row.own, ...row.inherited])];
    if (!labels.includes(tag)) return []; // May have been edited between reads.
    return [{ id: w.id, title: w.title, thumbnail: w.cover?.thumbnailUrl || null, labels,
      palette: (row.palette.length ? row.palette : w.cover?.palette ?? []).filter(c => /^#[\da-f]{6}$/i.test(c)).slice(0, 6) }];
  }), nextCursor };
}
