import { ApiError } from "@/lib/api/errors";
import { notebookExportSchema } from "./notebook-transfer";

import { TRANSFER_MAX_BYTES as MAX_IMPORT_BYTES } from "./limits";

export async function parseNotebookImport(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? 0);
  const tooLarge=()=>new ApiError(413,"IMPORT_TOO_LARGE","导入文件不能超过 44 MiB");
  if (declared > MAX_IMPORT_BYTES) throw tooLarge();
  const parts:Uint8Array[]=[];let size=0;
  const reader=request.body?.getReader();
  try {while(reader){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;
    if(size>MAX_IMPORT_BYTES){await reader.cancel();throw tooLarge();}parts.push(part.value);}}
  finally{reader?.releaseLock();}
  const text=Buffer.concat(parts).toString("utf8");
  try { return notebookExportSchema.parse(JSON.parse(text)); }
  catch { throw new ApiError(422, "INVALID_IMPORT", "这不是有效的 Prompt Notebook 导出文件"); }
}
