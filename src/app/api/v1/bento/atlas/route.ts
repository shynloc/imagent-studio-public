import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { dataResponse,errorResponse } from "@/lib/api/response";
import { collectionIndex,changeCollection,mapIndex,mapThread } from "@/modules/bento/atlas";
const name=z.string().trim().min(1).max(80);
const command=z.discriminatedUnion("action",[
  z.object({action:z.literal("create"),name}),z.object({action:z.literal("remove"),name}),
  z.object({action:z.literal("rename"),name,next:name}),
]);
export async function GET(req:Request){try{
  const {user}=await requireSession(req);
  const params=new URL(req.url).searchParams;
  if(params.get("view")==="thread"){
    const tag=z.string().min(1).max(100).parse(params.get("tag"));
    const cursor=z.string().max(400).nullable().parse(params.get("cursor"));
    const page=await mapThread(user.id,tag,cursor);
    return dataResponse(page.items,undefined,{nextCursor:page.nextCursor});
  }
  return dataResponse(await (params.get("view")==="map"?mapIndex:collectionIndex)(user.id));
}catch(err){return errorResponse(err);}}
export async function POST(req:Request){try{
  const {user}=await requireSession(req),v=command.parse(await req.json());
  await changeCollection(user.id,v.action,v.name,v.action==="rename"?v.next:undefined);
  return dataResponse(await collectionIndex(user.id));
}catch(err){return errorResponse(err);}}
