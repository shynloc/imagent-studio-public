import sharp from "sharp";
import { MAX_IMAGE_PIXELS } from "@/modules/media/image-policy";

/** Fixed sRGB bins, weighted by alpha; never invent a color for empty space. */
export function paletteFromRgba(data: Uint8Array): string[] {
  const bins = new Map<number, [number, number, number, number]>();
  for (let i = 0; i + 3 < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4);
    if (!a) continue;
    const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0] += a; bin[1] += r * a; bin[2] += g * a; bin[3] += b * a;
    bins.set(key, bin);
  }
  const chosen: number[][] = [];
  for (const [, [weight, r, g, b]] of [...bins].sort((a,b) => b[1][0]-a[1][0] || a[0]-b[0])) {
    const rgb = [r,g,b].map(c => Math.round(c / weight));
    if (chosen.every(other => Math.hypot(...rgb.map((c,i) => c-other[i])) > 35)) chosen.push(rgb);
    if (chosen.length === 6) break;
  }
  return chosen.map(rgb => "#" + rgb.map(c => c.toString(16).padStart(2,"0")).join("").toUpperCase());
}

export async function extractPalette(bytes: Buffer) {
  const rgba = await sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS }).rotate()
    .resize({ width: 96, height: 96, fit: "inside", withoutEnlargement: true })
    .toColorspace("srgb").ensureAlpha().raw().toBuffer();
  return paletteFromRgba(rgba);
}
