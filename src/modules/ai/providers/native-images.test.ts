// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { getImageModelCapabilities, validateImageGenerationSettings } from "../image-capabilities";
import { OpenAiCompatibleAdapter } from "./openai-compatible";
import { geminiImageData } from "./native-image-request";

const xai = "https://api.x.ai/v1";
const google = "https://generativelanguage.googleapis.com/v1beta";
const common = { apiKey: "fixture-key", prompt: "A blue ceramic cup", quality: "auto" as const, imageCount: 1,
  width: 1024, height: 1024, parameters: {}, referenceImages: [] };
const reference = { data: Buffer.from("ref"), mimeType: "image/png", filename: "private-name.png" };
const img = "cGl4ZWxz";
const reply = { status: "completed", steps: [
  { type: "user_input", content: [{ type: "image", data: "ignore" }] },
  { type: "model_output", content: [{ type: "image", mime_type: "image/jpeg", data: img }] },
] };
function transport(payload: unknown) {
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => Response.json(payload));
  const adapter = new OpenAiCompatibleAdapter({ fetcher, resolver: async () => [{ address: "93.184.216.34", family: 4 }] });
  return { fetcher, adapter };
}

describe("native image wire contracts", () => {
  it.each([0, 1, 2])("dispatches xAI 2K with %i inline references", async count => {
    const { fetcher, adapter } = transport({ data: [{ b64_json: img }] });
    const result = await adapter.generateImages({ ...common, modelId: "grok-imagine-image-2.0", baseUrl: xai,
      width: 2048, height: 1152, quality: "medium", referenceImages: Array(count).fill(reference) });
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe(xai + (count ? "/images/edits" : "/images/generations"));
    const image = { type: "image_url", url: "data:image/png;base64,cmVm" };
    expect(JSON.parse(String(init?.body))).toEqual({ model: "grok-imagine-image-2.0", prompt: common.prompt, n: 1,
      aspect_ratio: "16:9", resolution: "2k", quality: "medium", response_format: "b64_json",
      ...(count === 1 ? { image } : count === 2 ? { images: [image, image] } : {}) });
    expect(result.images[0].data).toEqual(Buffer.from("pixels"));
  });
  it.each([false, true])("dispatches native Gemini 4K with reference=%s and reads final outputs only", async edit => {
    const { fetcher, adapter } = transport(reply);
    const result = await adapter.generateImages({ ...common, baseUrl: google, modelId: "gemini-nano-banana-2.1",
      width: 5504, height: 3072, outputFormat: "jpeg", referenceImages: edit ? [reference] : [] });
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe(google + "/interactions");
    const headers = new Headers(init?.headers);
    expect(headers.get("x-goog-api-key")).toBe(common.apiKey);
    expect(headers.has("authorization")).toBe(false);
    expect(headers.get("api-revision")).toBe("2026-05-20");
    expect(JSON.parse(String(init?.body))).toEqual({ model: "gemini-nano-banana-2.1", store: false,
      input: [{ type: "text", text: common.prompt }, ...(edit ? [{ type: "image", mime_type: "image/png", data: "cmVm" }] : [])],
      response_format: { type: "image", delivery: "inline", aspect_ratio: "16:9", mime_type: "image/jpeg", image_size: "4K" } });
    expect(result.images.map(i => Buffer.from(i.data).toString())).toEqual(["pixels"]);
  });
  it("tests Google connections with native authentication and response shape", async () => {
    const { adapter, fetcher } = transport({ models: [{ name: "models/gemini-3-pro-image" }] });
    expect((await adapter.testConnection({ baseUrl: google, apiKey: common.apiKey })).availableModelIds).toEqual(["gemini-3-pro-image"]);
    expect(String(fetcher.mock.calls[0][0])).toBe(google + "/models");
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("x-goog-api-key")).toBe(common.apiKey);
  });
  it("blocks unsupported native requests before dispatch and keeps compatibility gateways unchanged", async () => {
    const { adapter, fetcher } = transport({});
    for (const args of [
      { baseUrl: xai, modelId: "grok-imagine-image-2.0", width: 4096, height: 4096 },
      { baseUrl: google, modelId: "gemini-2.5-flash-image", width: 2048, height: 2048 },
      { baseUrl: google, modelId: "gemini-3.1-flash-lite-image", referenceImages: [reference, reference] },
      { baseUrl: google, modelId: "gemini-3-pro-image", quality: "high" as const },
      { baseUrl: xai, modelId: "grok-imagine-image", quality: "medium" as const },
      { baseUrl: google, modelId: "not-an-image-model" },
    ]) await expect(adapter.generateImages({ ...common, ...args })).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    for (const base of [google + "/openai", "https://some-gateway.example/v1"]) {
      expect(getImageModelCapabilities("gemini-3-pro-image", {}, base).nativeModel).toBeUndefined();
    }
    expect(geminiImageData({ ...reply, status: "failed" })).toEqual([]);
  });
  it.each(["sunburst", "flare"])("applies 2.6 limits for %s without changing the 2.5 contract", suffix => {
    const settings = { ...common, modelId: "gpt-image-2.6-" + suffix, width: 3840, height: 2160, quality: "max" as const };
    expect(validateImageGenerationSettings(settings).capabilities.profileId).toBe("gpt-image-2.6");
    expect(() => validateImageGenerationSettings({ ...settings, width: 4096 })).toThrow();
    expect(getImageModelCapabilities("gpt-image-2.5-" + suffix).profileId).toBe("gpt-image-2.5");
  });
});
