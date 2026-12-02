import { z } from "zod";
import { dataResponse,errorResponse } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { editBento,editBentoSchema,getBento,removeBento } from "@/modules/bento/service";

type Context={params:Promise<{id:string}>};
export async function DELETE(request:Request,ctx:Context) {
  try {const {user}=await requireSession(request);
    return dataResponse(await removeBento(user.id,z.uuid().parse((await ctx.params).id),z.coerce.number().int().positive().parse(new URL(request.url).searchParams.get("version"))));
  }catch(error){return errorResponse(error);}
}
export async function GET(request:Request,ctx:Context) {
  try { const {user}=await requireSession(request);
    return dataResponse(await getBento(user.id,z.uuid().parse((await ctx.params).id),new URL(request.url).searchParams.get("from")==="note"));
  } catch(error){return errorResponse(error);}
}
export async function PATCH(request:Request,ctx:Context) {
  try { const {user}=await requireSession(request);
    return dataResponse(await editBento(user.id,z.uuid().parse((await ctx.params).id),editBentoSchema.parse(await request.json())));
  } catch(error){return errorResponse(error);}
}
