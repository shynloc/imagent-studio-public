import type { validateImageGenerationSettings } from "../image-capabilities";
import { AiProviderError, type AiImageGenerationInput } from "../types";

type Settings = ReturnType<typeof validateImageGenerationSettings>;

export function nativeImageRequest(input: AiImageGenerationInput, settings: Settings, prompt: string) {
  const model = settings.capabilities.nativeModel;
  if (!model) return null;
  const canvas = model.canvases.find(c => c.width === input.width && c.height === input.height);
  if (!canvas) throw new AiProviderError("AI_PROVIDER_RESPONSE_INVALID", "所选比例与分辨率不适用于该模型", false);

  if (model.endpoint === "xai") {
    const images = input.referenceImages.map(i => ({
      type: "image_url", url: `data:${i.mimeType};base64,${Buffer.from(i.data).toString("base64")}`,
    }));
    return { path: images.length ? "images/edits" : "images/generations",
      headers: { authorization: `Bearer ${input.apiKey}` } as Record<string, string>,
      body: { model: input.modelId, prompt, n: input.imageCount,
        aspect_ratio: canvas.ratio, resolution: canvas.tier.toLowerCase(), response_format: "b64_json",
        ...(model.grokQuality ? { quality: input.quality } : {}),
        ...(images.length === 1 ? { image: images[0] } : images.length ? { images } : {}) } };
  }
  // Stateless, synchronous interactions; no server-side conversation history or follow-up charges.
  return { path: "interactions", headers: { "x-goog-api-key": input.apiKey, "Api-Revision": "2026-05-20" },
    body: { model: input.modelId, store: false,
      input: [{ type: "text", text: prompt }, ...input.referenceImages.map(i => ({
        type: "image", mime_type: i.mimeType, data: Buffer.from(i.data).toString("base64"),
      }))],
      response_format: { type: "image", delivery: "inline", aspect_ratio: canvas.ratio, mime_type: `image/${settings.outputFormat}`,
        ...(model.canvases.some(c => c.tier !== "1K") ? { image_size: canvas.tier } : {}) } } };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

// Only final model outputs are assets. Never return echoed input or reasoning images.
export function geminiImageData(payload: unknown) {
  const { steps, status } = record(payload);
  if (status !== "completed" || !Array.isArray(steps)) return [];
  return steps.flatMap((step: unknown) => {
    const { type, content } = record(step);
    if (type !== "model_output" || !Array.isArray(content)) return [];
    return content.flatMap((part: unknown) => {
      const block = record(part);
      return block.type === "image" && typeof block.data === "string" ? [{ b64_json: block.data }] : [];
    });
  });
}
