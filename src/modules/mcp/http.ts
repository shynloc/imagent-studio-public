import { ApiError } from "@/lib/api/errors";
import { origin } from "./config";

export const noStore = {
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
};
export async function smallBody(req: Request) {
  if (Number(req.headers.get("content-length")) > 12000)
    throw new ApiError(413, "too_large", "请求过大");
  const reader = req.body?.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 12000) {
        await reader.cancel();
        throw new ApiError(413, "too_large", "请求过大");
      }
      chunks.push(value);
    }
  } finally {
    reader?.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}
export function checkOrigin(req: Request, required = false) {
  const sent = req.headers.get("origin");
  if ((required || sent !== null) && sent !== origin())
    throw new ApiError(403, "origin_denied", "不允许的来源");
}
