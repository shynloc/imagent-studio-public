// @vitest-environment node
import { expect,it,vi } from "vitest";
import { ReversePromptService } from "./reverse-prompt-service";
import { AiProviderRegistry } from "./provider-registry";
import type { AiReversePromptInput } from "./types";
vi.mock("./model-selection",()=>({selectPreferredModel:vi.fn(async()=>({
  capabilities:["reverse_prompt"],baseUrl:"https://example.test/v1",modelId:"test-vision",modelEnabled:true,
  connectionEnabled:true,providerType:"openai_compatible",defaultParameters:{},
}))}));
vi.mock("@/modules/credentials/credential-crypto",()=>({decryptCredential:()=>"test-credential-not-in-response"}));
it("passes the selected image and Bento-specific instructions to the configured vision adapter",async()=>{
  const result={style:"铜版",interpretation:"远近对比",creativePrompt:"画面的马位于右下",stylePrompt:"用交叉排线塑造体积",negativePrompt:"无光泽塑料"};
  const reversePrompt=vi.fn(async(input:AiReversePromptInput)=>{
    expect(input.modelId).toBe("test-vision");expect(input.image).toEqual(Buffer.from("test-image"));
    expect(input.systemInstruction).toContain("stylePrompt");expect(input.systemInstruction).toContain("creativePrompt");
    return {prompt:JSON.stringify(result)};
  });
  const service=new ReversePromptService(new AiProviderRegistry([{type:"openai_compatible",testConnection:vi.fn(),reversePrompt}]));
  await expect(service.analyzeBento("qa",Buffer.from("test-image"),"image/webp")).resolves.toEqual(result);
  expect(reversePrompt).toHaveBeenCalledTimes(1);
});
