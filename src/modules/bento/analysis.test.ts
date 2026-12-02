import { expect,it } from "vitest";
import { parseBentoAnalysis } from "./analysis";
const good={style:"木刻",interpretation:"留白形成层次",creativePrompt:"中央的梨，左侧透光。",stylePrompt:"粗木纹与反白的轮廓，保留刀刻痕。",negativePrompt:"塑料高光"};
it("requires both distinct fields, and never accepts a private memory field",()=>{
  expect(parseBentoAnalysis("\x60\x60\x60json\n"+JSON.stringify(good)+"\n\x60\x60\x60")).toEqual(good);
  expect(()=>parseBentoAnalysis(JSON.stringify({...good,stylePrompt:""}))).toThrow();
  expect(()=>parseBentoAnalysis(JSON.stringify({...good,memory:"not a model field"}))).toThrow();
});
