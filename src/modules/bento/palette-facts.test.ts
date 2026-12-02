import { describe,it,expect } from "vitest";
import { addPalettes,colorFamily } from "./palette-facts";
describe("palette facts",()=>{
  it("counts a family at most once per work, skips missing palettes and does not mutate prior batches",()=>{
    const first=addPalettes(undefined,[["#FF0000","#FC1D12","#FEFEFE"],[],["bad"]]);
    expect(first).toEqual({works:1,counts:{"红":1,"白":1},samples:{"红":"#FF0000","白":"#FEFEFE"}});
    expect(addPalettes(first,[["#FF0000","#000000"]])).toEqual({works:2,counts:{"红":2,"白":1,"黑":1},samples:{"红":"#FF0000","白":"#FEFEFE","黑":"#000000"}});
    expect(first.works).toBe(1);
  });
  it("handles neutral swatches before hue classification",()=>{
    expect(["#151515","#888888","#fffbf5","#0000FF","#00bbbb"].map(colorFamily)).toEqual(["黑","灰","白","蓝","青"]);
  });
});
