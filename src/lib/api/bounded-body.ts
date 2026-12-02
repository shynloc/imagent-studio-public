import {ApiError} from "./errors";
export async function bounded(request:Request,limit:number) {
  if (Number(request.headers.get("content-length")) > limit) throw new ApiError(413,"BENTO_SIZE","文件或请求太大。");
  const reader=request.body?.getReader(), chunks: Uint8Array[]=[];
  let length=0;
  try {
    while(reader) {
      const part=await reader.read(); if(part.done) break;
      length+=part.value.length;
      if(length>limit){await reader.cancel(); throw new ApiError(413,"BENTO_SIZE","文件或请求太大。");}
      chunks.push(part.value);
    }
  } finally { reader?.releaseLock(); }
  return Buffer.concat(chunks);
}
