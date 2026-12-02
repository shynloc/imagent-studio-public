// @vitest-environment node
import sharp from "sharp";
import { expect, it } from "vitest";
import { extractPalette, paletteFromRgba } from "./palette";

it("counts opaque pixels by coverage, excludes transparent pixels and merges similar colors", () => {
  expect(paletteFromRgba(Uint8Array.from([0,0,0,0, 255,0,0,255, 253,0,0,255, 0,0,255,64])))
    .toEqual(["#FE0000", "#0000FF"]);
  expect(paletteFromRgba(Uint8Array.from([53,88,129,0]))).toEqual([]);
});
it("samples image pixels deterministically without inventing extra swatches", async () => {
  const png=await sharp({create:{width:30,height:10,channels:3,background:"#243f69"}}).png().toBuffer();
  expect(await extractPalette(png)).toEqual(["#243F69"]);
  await expect(extractPalette(Buffer.from("not an image"))).rejects.toThrow();
});
