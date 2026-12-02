import { z } from "zod";
import { dataResponse, errorResponse } from "@/lib/api/response";
import { ApiError } from "@/lib/api/errors";
import { requireSession } from "@/lib/auth/session";
import { collectResult, collectUpload, listBento } from "@/modules/bento/service";
import { MAX_IMAGE_BYTES } from "@/modules/media/image-limits";

import {bounded} from "@/lib/api/bounded-body";
export async function GET(request:Request) {
  try {
    const { user } = await requireSession(request);
    const p=new URL(request.url).searchParams;
    const result=await listBento(user.id,z.string().max(200).parse(p.get("q") ?? "").trim(),
      z.string().max(400).nullable().parse(p.get("cursor")),z.string().max(80).nullable().parse(p.get("collection")),z.string().max(100).nullable().parse(p.get("tag")));
    return dataResponse(result.items,undefined,{nextCursor:result.nextCursor});
  } catch(error){return errorResponse(error);}
}
export async function POST(request:Request) {
  try {
    const { user } = await requireSession(request);
    const type=request.headers.get("content-type")?.split(";")[0];
    if(type==="application/json") {
      const {assetId}=z.object({assetId:z.uuid()}).parse(JSON.parse((await bounded(request,2048)).toString()));
      return dataResponse(await collectResult(user.id,assetId));
    }
    if(!type || !["image/jpeg","image/png","image/webp","application/octet-stream"].includes(type))
      throw new ApiError(415,"BENTO_FORMAT","仅支持 JPEG、PNG 和 WebP 图片。");
    const title=z.string().trim().min(1).max(200).parse(new URL(request.url).searchParams.get("title") || "未命名灵感");
    const collection=z.string().trim().max(80).parse(new URL(request.url).searchParams.get("collection")??"");
    return dataResponse(await collectUpload(user.id,await bounded(request,MAX_IMAGE_BYTES),title,collection));
  } catch(error){return errorResponse(error);}
}
