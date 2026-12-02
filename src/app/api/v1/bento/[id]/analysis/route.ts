import sharp from "sharp";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { dataResponse, errorResponse } from "@/lib/api/response";
import { ApiError } from "@/lib/api/errors";
import { bentoImage } from "@/modules/bento/service";
import { ReversePromptService } from "@/modules/ai/reverse-prompt-service";
import { MAX_IMAGE_PIXELS } from "@/modules/media/image-policy";

const vision=new ReversePromptService();
export async function POST(request:Request,ctx:{params:Promise<{id:string}>}) {
  try {
    const {user}=await requireSession(request);
    const index=z.coerce.number().int().min(0).max(7).parse(new URL(request.url).searchParams.get("index")??0);
    const {bytes}=await bentoImage(user.id,z.uuid().parse((await ctx.params).id),index);
    // Re-encode to strip EXIF/location and bound the payload, even for large generated works.
    const image=await sharp(bytes,{limitInputPixels:MAX_IMAGE_PIXELS}).rotate().resize({
      width:2048,height:2048,fit:"inside",withoutEnlargement:true,
    }).webp({quality:90}).toBuffer();
    if(request.signal.aborted) throw new ApiError(499,"REQUEST_CANCELLED","分析已取消。");
    return dataResponse(await vision.analyzeBento(user.id,image,"image/webp",request.signal));
  } catch(error){return errorResponse(error);}
}
