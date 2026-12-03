import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { aiGenerationAssets, mcpImages } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { extractPalette } from "@/modules/bento/palette";
import { getBento } from "@/modules/bento/service";
import { NoteService } from "@/modules/notes/note-service";
import { imageInputSchema } from "@/modules/notes/note-schema";
import { MediaService } from "@/modules/media/media-service";
import {
  downloadRemoteImage,
  inspectImage,
  MAX_IMAGE_BYTES,
} from "@/modules/media/image-policy";
import { digest } from "./connections";

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const assetRef = z
  .string()
  .regex(
    new RegExp(
      `^(?:(?:upload|result):${uuid}|(?:note|bento):${uuid}:[0-7])$`,
      "i",
    ),
  );
export const importInput = z
  .strictObject({
    url: z
      .url()
      .max(4000)
      .regex(/^https:\/\//i)
      .optional(),
    base64: z
      .string()
      .min(4)
      .max(Math.ceil(MAX_IMAGE_BYTES / 3) * 4)
      .optional(),
  })
  .refine(
    (x) => Number(!!x.url) + Number(!!x.base64) === 1,
    "Choose exactly one image source",
  );

export async function importImage(
  userId: string,
  input: z.infer<typeof importInput>,
) {
  let bytes: Buffer;
  try {
    if (input.base64) {
      bytes = Buffer.from(input.base64, "base64");
      if (bytes.toString("base64") !== input.base64) throw new Error();
    } else bytes = await downloadRemoteImage(input.url!);
    await inspectImage(bytes);
  } catch {
    throw new ApiError(
      422,
      "MCP_IMAGE_INVALID",
      "图片无法读取，请提供可访问的 HTTPS 图片或有效的 PNG、JPEG、WebP 附件（最多 10 MiB）。",
    );
  }
  const hash = digest(bytes);
  const find = () =>
    db
      .select({ id: mcpImages.id })
      .from(mcpImages)
      .where(and(eq(mcpImages.userId, userId), eq(mcpImages.digest, hash)));
  const [prior] = await find();
  if (prior) return { asset: "upload:" + prior.id };
  const palette = await extractPalette(bytes);
  const image = imageInputSchema.parse(
    await new MediaService().upload(userId, bytes, ["mcp"]),
  );
  const [row] = await db
    .insert(mcpImages)
    .values({ userId, image, palette, digest: hash })
    .onConflictDoNothing()
    .returning({ id: mcpImages.id });
  return { asset: "upload:" + (row ?? (await find())[0]).id };
}
export async function resolveImage(owner: string, ref: string) {
  const [kind, id, number] = assetRef.parse(ref).split(":");
  const notFound = () =>
    new ApiError(404, "MCP_IMAGE_MISSING", "图片不存在或不属于当前账号。");
  if (kind === "upload") {
    const [row] = await db
      .select({ image: mcpImages.image, palette: mcpImages.palette })
      .from(mcpImages)
      .where(and(eq(mcpImages.userId, owner), eq(mcpImages.id, id)));
    if (!row) throw notFound();
    return { ...row.image, palette: row.palette };
  }
  const image =
    kind === "bento"
      ? (await getBento(owner, id)).images[Number(number)]
      : kind === "note"
        ? (await new NoteService().get(owner, id)).images[Number(number)]
        : (
            await db
              .select()
              .from(aiGenerationAssets)
              .where(
                and(
                  eq(aiGenerationAssets.id, id),
                  eq(aiGenerationAssets.userId, owner),
                  eq(aiGenerationAssets.role, "result"),
                ),
              )
          )[0];
  if (!image) throw notFound();
  return {
    ...imageInputSchema.parse(image),
    ...("palette" in image ? { palette: image.palette as string[] } : {}),
  };
}
