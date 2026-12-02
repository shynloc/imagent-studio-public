import { z } from "zod";
import { dataResponse,errorResponse } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { beginDossier,discardDossierRun,dossierState,processDossier,saveDossierAuthor } from "@/modules/bento/dossier";
import {authorSchema} from "@/modules/bento/taste";
import {bounded} from "@/lib/api/bounded-body";
const command=z.discriminatedUnion("action",[
  z.object({action:z.literal("start"),mode:z.enum(["visual","text"]),consent:z.literal(true)}),
  z.object({action:z.literal("next"),id:z.uuid(),offset:z.number().int().nonnegative()}),
  z.object({action:z.literal("discard"),id:z.uuid()}),
  z.object({action:z.literal("author"),author:authorSchema}),
]);
export async function GET(req:Request){try{const {user}=await requireSession(req);return dataResponse(await dossierState(user.id));}catch(err){return errorResponse(err);}}
export async function POST(req:Request){try{
  const {user}=await requireSession(req),v=command.parse(JSON.parse((await bounded(req,144000)).toString()));
  if(v.action==="author")return dataResponse(await saveDossierAuthor(user.id,v.author));
  if(v.action==="start")return dataResponse(await beginDossier(user.id,v.mode));
  if(v.action==="next")return dataResponse(await processDossier(user.id,v.id,v.offset,req.signal));
  await discardDossierRun(user.id,v.id);return dataResponse(null);
}catch(err){return errorResponse(err);}}
