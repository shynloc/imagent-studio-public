// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as issuer } from "@/app/.well-known/oauth-authorization-server/route";
import { GET as resource } from "@/app/.well-known/oauth-protected-resource/mcp/route";
import { connectionInput } from "./config";
import { checkOrigin } from "./http";

afterEach(() => vi.unstubAllEnvs());
describe("MCP deployment discovery", () => {
  it.each(["http://127.0.0.1:5488", "https://studio.example.org"])("advertises the actual origin for %s", async (base) => {
    vi.stubEnv("APP_URL", base);
    expect(await resource().json()).toMatchObject({resource:base+"/mcp",authorization_servers:[base]});
    expect(await issuer().json()).toMatchObject({issuer:base,token_endpoint:base+"/mcp/token",code_challenge_methods_supported:["S256"]});
    expect(()=>checkOrigin(new Request(base+"/mcp",{headers:{origin:"https://untrusted.example"}}))).toThrow();
  });
  it("never accepts plaintext public OAuth redirects or JavaScript URLs",()=>{
    for(const redirectUri of ["http://example.org/callback","javascript:alert(1)","https://user:pass@example.org/cb"]){
      expect(connectionInput.safeParse({name:"Agent",scopes:["read"],redirectUri}).success).toBe(false);
    }
  });
});
