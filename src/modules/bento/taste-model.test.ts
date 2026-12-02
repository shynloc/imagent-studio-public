// @vitest-environment node
import {expect,it,vi} from "vitest";
import sharp from "sharp";
import { synthesizeBatch,tasteTarget } from "./taste-model";
import type { AiReversePromptInput } from "@/modules/ai/types";
const mocks=vi.hoisted(()=>({reverse:vi.fn(),text:vi.fn()}));
vi.mock("@/modules/ai/model-selection",()=>({selectPreferredModel:async()=>({connectionEnabled:true,modelEnabled:true,capabilities:["reverse_prompt","prompt_optimization"],modelId:"fixture",providerType:"openai_compatible",baseUrl:"https://example.test/v1"})}));
vi.mock("@/modules/credentials/credential-crypto",()=>({decryptCredential:()=>"test-only-not-a-live-key"}));
vi.mock("@/modules/ai/provider-registry",()=>({AiProviderRegistry:class {get(){return {reversePrompt:mocks.reverse,optimizePrompt:mocks.text};}}}));
const evidence={tags:["线条"],colors:["#220011"],style:"纸张",reading:"疏密",recipe:"换主体，保留线条"};
const keys=["留白","印刷","纸纹"];
const taste={colors:["暗红"],aesthetics:["版画"],design:["留白"],visual:["侧光"],cautions:["小样本"],brief:"主体可变，保留手工印刷质感。",editorial:{
  summary:"色块之间留下纸白，让主体更容易辨认。".repeat(13),keywords:{colors:keys,aesthetics:keys,design:keys,visual:keys,cautions:keys},
  terms:keys.map(name=>({name,meaning:"用于示例中的画面安排。"}))}};
it("sends a single visual contact sheet with no metadata, explicit blank slots and validated structured output",async()=>{
  const tile=await sharp({create:{width:320,height:320,channels:3,background:"#116633"}}).png().toBuffer();
  mocks.reverse.mockImplementationOnce(async(i:AiReversePromptInput)=>{
    const meta=await sharp(i.image).metadata();expect(meta).toMatchObject({width:960,height:320,format:"webp"});expect(meta.exif).toBeUndefined();
    expect(JSON.parse(i.userInstruction!).works.map((w:{cover:boolean})=>w.cover)).toEqual([true,false]);return {prompt:JSON.stringify(taste)};
  });
  const id=await tasteTarget("owner","visual");
  expect(await synthesizeBatch("owner","visual",null,0,[evidence,evidence],[tile,null],undefined,id)).toEqual({model:"fixture",taste});
  await expect(synthesizeBatch("owner","visual",null,0,[evidence],[null],undefined,"other-target")).rejects.toMatchObject({status:409});
  expect(mocks.reverse).toHaveBeenCalledTimes(1);
});
it("does not call vision for text-only analysis or store a credential echoed by a model",async()=>{
  const id=await tasteTarget("owner","text");
  mocks.text.mockResolvedValueOnce({optimizedPrompt:JSON.stringify({...taste,brief:"test-only-not-a-live-key"})});
  await expect(synthesizeBatch("owner","text",taste,24,[evidence],[null],undefined,id)).rejects.toMatchObject({status:502});
  expect(mocks.text.mock.calls[0][0]).not.toHaveProperty("image");
});
