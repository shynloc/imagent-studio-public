// Native routing is opt-in via the official Base URL. An identically named
// model behind an OpenAI-compatible gateway retains the gateway's contract.
export function nativeImageEndpoint(baseUrl?: string) {
  if (!baseUrl) return null;
  try {
    const url = new URL(baseUrl);
    const path = url.pathname.replace(/\/$/, "");
    if (url.origin === "https://api.x.ai" && path === "/v1") return "xai";
    if (url.origin === "https://generativelanguage.googleapis.com" && path === "/v1beta") return "gemini";
  } catch { /* Settings can be incomplete while editing. */ }
  return null;
}

export interface NativeCanvas {
  ratio: string;
  tier: string;
  width: number;
  height: number;
}

// Google documents the actual canvas for each ratio, not a long-edge limit.
const google1K = {
  "1:1": [1024, 1024], "3:2": [1264, 848], "2:3": [848, 1264],
  "4:3": [1200, 896], "3:4": [896, 1200], "5:4": [1152, 928], "4:5": [928, 1152],
  "16:9": [1376, 768], "9:16": [768, 1376], "21:9": [1584, 672],
};
const googleWide = { "1:4": [512, 2048], "4:1": [2048, 512], "1:8": [384, 3072], "8:1": [3072, 384] };
const googleLegacy = {
  "1:1": [1024, 1024], "3:2": [1248, 832], "2:3": [832, 1248],
  "4:3": [1184, 864], "3:4": [864, 1184], "5:4": [1152, 896], "4:5": [896, 1152],
  "16:9": [1344, 768], "9:16": [768, 1344], "21:9": [1536, 672],
};
// xAI requests use ratio + tier, not exact pixels. These unique nominal
// canvases identify a selection in the existing queue; the asset stores
// measured output dimensions. Never send these pixel dimensions to xAI.
const xaiRatios = ["1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16",
  "2:1", "1:2", "19.5:9", "9:19.5", "20:9", "9:20", "21:9", "5:2"];
const xai1K = Object.fromEntries(xaiRatios.map((ratio) => {
  const [w, h] = ratio.split(":").map(Number);
  const edge = 1024 / Math.max(w, h);
  return [ratio, [Math.round(w * edge), Math.round(h * edge)]];
}));

function canvases(base: Record<string, number[]>, scales: number[]): NativeCanvas[] {
  return Object.entries(base).flatMap(([ratio, [w, h]]) => scales.map(scale => ({
    ratio, tier: scale === 0.5 ? "512" : `${scale}K`, width: w * scale, height: h * scale,
  })));
}

export function nativeImageModel(modelId: string, baseUrl?: string): {
  endpoint: "xai" | "gemini"; label: string; canvases: NativeCanvas[]; grokQuality: boolean; referenceLimit: number;
} | null {
  const endpoint = nativeImageEndpoint(baseUrl);
  if (endpoint === "xai") {
    const v2 = modelId === "grok-imagine-image-2.0";
    if (!v2 && !["grok-imagine-image", "grok-imagine-image-2026-03-02", "grok-imagine-image-quality", "grok-imagine-image-pro"].includes(modelId)) return null;
    return { endpoint, label: v2 ? "Grok Imagine Image 2.0" : "Grok Imagine Image",
      canvases: canvases(xai1K, [1, 2]), grokQuality: v2, referenceLimit: 4 };
  }
  if (endpoint !== "gemini") return null;
  const lite = modelId === "gemini-3.1-flash-lite-image";
  const legacy = modelId === "gemini-2.5-flash-image";
  const flash = modelId === "gemini-3.1-flash-image";
  const wide = flash || modelId === "gemini-nano-banana-2.1";
  if (!wide && !lite && !legacy && modelId !== "gemini-3-pro-image") return null;
  return { endpoint, label: `Gemini · ${modelId}`,
    canvases: canvases(legacy ? googleLegacy : wide ? { ...google1K, ...googleWide } : google1K,
      legacy || lite ? [1] : flash ? [0.5, 1, 2, 4] : [1, 2, 4]),
    grokQuality: false, referenceLimit: lite ? 1 : legacy ? 3 : 4 };
}
