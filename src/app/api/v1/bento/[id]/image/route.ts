import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { dataResponse,errorResponse } from "@/lib/api/response";
import { bentoImage } from "@/modules/bento/service";
import { extractPalette } from "@/modules/bento/palette";
import { inspectImage, MAX_GENERATED_IMAGE_BYTES } from "@/modules/media/image-policy";

export async function GET(request:Request,ctx:{params:Promise<{id:string}>}) {
  try {
    const {user}=await requireSession(request);
    const p=new URL(request.url).searchParams;
    const {bytes}=await bentoImage(user.id,z.uuid().parse((await ctx.params).id),z.coerce.number().int().min(0).max(7).parse(p.get("index") ?? 0));
    if(p.get("palette")==="1") return dataResponse(await extractPalette(bytes));
    const meta=await inspectImage(bytes,MAX_GENERATED_IMAGE_BYTES);
    return new Response(new Uint8Array(bytes),{headers:{"content-type":meta.mimeType,"cache-control":"private, no-store","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'"}});
  } catch(error){return errorResponse(error);}
}
