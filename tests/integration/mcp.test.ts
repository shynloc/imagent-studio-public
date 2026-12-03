// @vitest-environment node
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, realpath } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Queue } from "bullmq";
import { auth } from "@/lib/auth/server";
import { GET, POST, DELETE } from "@/app/api/v1/settings/mcp/route";
import { POST as rpc } from "@/app/mcp/route";
import { POST as approve } from "@/app/mcp/approve/route";
import { POST as exchange } from "@/app/mcp/token/route";
import { POST as configure } from "@/app/api/v1/ai/configurations/route";
import { PATCH as prefer } from "@/app/api/v1/ai/preferences/route";
import { GenerationWorkerProcessor } from "@/modules/generation/generation-worker";
import {
  GENERATION_QUEUE_NAME,
  redisConnection,
} from "@/modules/generation/generation-queue";
import { AiProviderRegistry } from "@/modules/ai/provider-registry";
import { PicbedGenerationMediaStore } from "@/modules/generation/generation-media-store";
import type { AiImageGenerationInput } from "@/modules/ai/types";

const base = process.env.APP_URL ?? "http://localhost:3000",
  endpoint = base + "/mcp";
beforeAll(async () => {
  await mkdir("outputs", { recursive: true });
  vi.stubEnv(
    "LOCAL_MEDIA_ROOT",
    join(await realpath("outputs"), "imagent-mcp-test-" + randomUUID()),
  );
  vi.stubEnv(
    "AI_CREDENTIAL_ENCRYPTION_KEYS",
    "test:" + randomBytes(32).toString("base64url"),
  );
  vi.stubEnv("AI_CREDENTIAL_ACTIVE_KEY_ID", "test");
});
function web(
  path: string,
  cookie = "",
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  return new Request(base + path, {
    method,
    headers: { cookie, origin: base, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function account() {
  const email = randomUUID() + "@example.com",
    password = "correct-horse-battery";
  await auth.handler(
    web("/api/auth/sign-up/email", "", { name: "Studio QA", email, password }),
  );
  const r = await auth.handler(
    web("/api/auth/sign-in/email", "", { email, password }),
  );
  const cookie = r.headers
    .get("set-cookie")
    ?.match(/better-auth\.session_token=[^;,]+/)?.[0];
  expect(cookie).toBeTruthy();
  return cookie!;
}
async function connect(cookie: string, scopes: string[]) {
  const response = await POST(
    web("/api/v1/settings/mcp", cookie, {
      name: "test agent",
      scopes,
      dailyJobs: 1,
    }),
  );
  const c = (await response.json()).data;
  const client = new Client({ name: "studio-regression", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(endpoint), {
      requestInit: { headers: { authorization: "Bearer " + c.token } },
      fetch: async (input, init) => {
        const req = new Request(input, init);
        return req.method === "GET"
          ? new Response(null, { status: 405 })
          : rpc(req);
      },
    }),
  );
  return { client, c };
}
async function call(
  client: Client,
  name: string,
  args: Record<string, unknown>,
) {
  const r = await client.callTool({ name, arguments: args });
  if (r.isError) throw new Error(JSON.stringify(r.content));
  const content = r.content as { type: string; text: string }[];
  return JSON.parse(content[0].text);
}
describe("Studio MCP (official SDK + PostgreSQL + owned storage)", () => {
  it("imports and previews an attachment, saves and searches both libraries; isolates users and revokes immediately", async () => {
    const cookie = await account(),
      { client, c } = await connect(cookie, ["read", "write"]);
    const bytes = await sharp({
      create: { width: 32, height: 32, channels: 3, background: "#1761a5" },
    })
      .png()
      .toBuffer();
    const { asset } = await call(client, "import_image", {
      base64: bytes.toString("base64"),
    });
    expect(
      (await call(client, "import_image", { base64: bytes.toString("base64") }))
        .asset,
    ).toBe(asset);
    const fields = {
      title: "蓝晒手稿",
      images: [asset],
      requestId: randomUUID(),
      tags: ["版画"],
    };
    const note = await call(client, "save_note", {
      ...fields,
      prompt: "手工压印",
    });
    expect(
      await call(client, "save_note", { ...fields, prompt: "手工压印" }),
    ).toMatchObject({ id: note.id, replayed: true });
    await expect(
      call(client, "save_note", { ...fields, prompt: "另一个请求" }),
    ).rejects.toThrow(/CONFLICT/);
    const bento = await call(client, "save_bento", {
      ...fields,
      interpretation: "手工压印",
      stylePrompt: "保留蓝晒肌理",
    });
    expect(
      await call(client, "save_bento", {
        ...fields,
        interpretation: "手工压印",
        stylePrompt: "保留蓝晒肌理",
      }),
    ).toMatchObject({ id: bento.id, replayed: true });
    const found = await call(client, "search_library", {
      query: "手工压印",
      tag: "版画",
    });
    expect(found.notes[0].id).toBe(note.id);
    expect(found.bento[0].id).toBe(bento.id);
    const detail = await call(client, "get_entry", {
      library: "bento",
      id: bento.id,
    });
    expect(detail.stylePrompt).toBe("保留蓝晒肌理");
    expect(detail.images).toHaveLength(1);
    expect(
      (
        await client.callTool({
          name: "preview_image",
          arguments: { asset: detail.images[0].asset },
        })
      ).content,
    ).toMatchObject([{ type: "image", mimeType: "image/webp" }]);
    const other = await connect(await account(), ["read", "write"]);
    expect(
      (await call(other.client, "search_library", { tag: "版画" })).notes,
    ).toHaveLength(0);
    await expect(
      call(other.client, "save_note", { ...fields, prompt: "不同账号" }),
    ).rejects.toThrow();
    expect((await call(other.client, "search_library", {})).notes).toHaveLength(
      0,
    );
    const ro = await connect(cookie, ["read"]);
    expect(
      (await ro.client.listTools()).tools.map((t) => t.name),
    ).not.toContain("save_note");
    expect((await client.listTools()).tools.map((t) => t.name)).not.toContain(
      "generate_image",
    );
    expect(
      await (await GET(web("/api/v1/settings/mcp", cookie))).text(),
    ).not.toContain(c.token);
    expect(
      (
        await DELETE(
          web("/api/v1/settings/mcp", cookie, { id: c.id }, "DELETE"),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await rpc(
          new Request(endpoint, {
            method: "POST",
            headers: { authorization: "Bearer " + c.token },
          }),
        )
      ).status,
    ).toBe(401);
    await Promise.all([
      client.close(),
      ro.client.close(),
      other.client.close(),
    ]);
  }, 30000);
  it("queues one reference job, processes the provider fixture, saves the actual result, enforces limits", async () => {
    const cookie = await account(),
      { client } = await connect(cookie, ["read", "write", "generate"]);
    const m = (
      await (
        await configure(
          web("/api/v1/ai/configurations", cookie, {
            name: "QA fixture",
            baseUrl: "https://api.example.com/v1",
            apiKey: "non-production-fixture",
            modelId: "gpt-image-2",
            displayName: "QA",
            capabilities: ["image_generation"],
          }),
        )
      ).json()
    ).data;
    await prefer(
      web(
        "/api/v1/ai/preferences",
        cookie,
        { purpose: "image_generation", modelProfileId: m.modelProfileId },
        "PATCH",
      ),
    );
    expect(await call(client, "workshop_options", {})).toMatchObject({
      model: "gpt-image-2",
      maxImages: 1,
    });
    const bytes = await sharp({
      create: { width: 64, height: 64, channels: 3, background: "#1250b0" },
    })
      .png()
      .toBuffer();
    const { asset } = await call(client, "import_image", {
      base64: bytes.toString("base64"),
    });
    const fields = {
      requestId: randomUUID(),
      prompt: "cyanotype",
      width: 1024,
      height: 1024,
      references: [asset],
    };
    const job = await call(client, "generate_image", fields);
    expect(await call(client, "generate_image", fields)).toMatchObject({
      id: job.id,
      replayed: true,
    });
    await expect(
      call(client, "generate_image", { ...fields, requestId: randomUUID() }),
    ).rejects.toThrow(/MCP_DAILY_LIMIT/);
    const queue = new Queue(GENERATION_QUEUE_NAME, {
      connection: redisConnection(),
    });
    try {
      expect((await queue.getJob(job.id))?.data.jobId).toBe(job.id);
      const gen = vi.fn<
        (
          input: AiImageGenerationInput,
        ) => Promise<{ images: { data: Buffer }[] }>
      >(async () => ({ images: [{ data: bytes }] }));
      const worker = new GenerationWorkerProcessor({
        media: new PicbedGenerationMediaStore(),
        providers: new AiProviderRegistry([
          {
            type: "openai_compatible",
            testConnection: vi.fn(),
            generateImages: gen,
          },
        ]),
      });
      expect(
        await worker.process(job.id, { attempt: 1, maxAttempts: 3 }),
      ).toMatchObject({ status: "succeeded" });
      expect(gen.mock.calls[0][0].referenceImages).toHaveLength(1);
      const result = await call(client, "get_generation", { id: job.id });
      expect(result.status).toBe("succeeded");
      expect(
        await call(client, "save_note", {
          requestId: randomUUID(),
          title: "画室结果",
          prompt: result.prompt,
          images: [result.images[0].asset],
        }),
      ).toMatchObject({ images: 1 });
      await (await queue.getJob(job.id))?.remove();
    } finally {
      await queue.close();
      await client.close();
    }
  }, 30000);
  it("binds OAuth approval to the owner, exact callback, resource and PKCE; rotates once", async () => {
    const cookie = await account(),
      redirect = "http://127.0.0.1:4819/callback";
    const c = (
      await (
        await POST(
          web("/api/v1/settings/mcp", cookie, {
            name: "PKCE",
            scopes: ["read"],
            redirectUri: redirect,
          }),
        )
      ).json()
    ).data;
    const verifier = randomBytes(32).toString("base64url");
    const params = {
      client_id: c.id,
      state: "expected",
      redirect_uri: redirect,
      scope: "read",
      response_type: "code",
      resource: endpoint,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    };
    const req = (
      path: string,
      body: Record<string, string>,
      session = cookie,
    ) =>
      new Request(base + path, {
        method: "POST",
        headers: { origin: base, cookie: session },
        body: new URLSearchParams(body),
      });
    expect(
      (await approve(req("/mcp/approve", params, await account()))).status,
    ).toBe(403);
    expect(
      (
        await approve(
          req("/mcp/approve", { ...params, redirect_uri: redirect + "/other" }),
        )
      ).status,
    ).toBe(403);
    const u = new URL(
      (await (await approve(req("/mcp/approve", params))).json()).location,
    );
    expect(u.searchParams.get("state")).toBe("expected");
    const grant = {
      client_id: c.id,
      grant_type: "authorization_code",
      code: u.searchParams.get("code")!,
      redirect_uri: redirect,
      resource: endpoint,
      code_verifier: verifier,
    };
    expect(
      (
        await exchange(
          req("/mcp/token", { ...grant, resource: "https://example.org/mcp" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await exchange(
          req("/mcp/token", { ...grant, code_verifier: "A".repeat(43) }),
        )
      ).status,
    ).toBe(400);
    const valid = await (await exchange(req("/mcp/token", grant))).json();
    expect(valid.scope).toBe("read");
    expect((await exchange(req("/mcp/token", grant))).status).toBe(400);
    const refresh = {
      client_id: c.id,
      grant_type: "refresh_token",
      refresh_token: valid.refresh_token,
    };
    expect((await exchange(req("/mcp/token", refresh))).status).toBe(200);
    expect((await exchange(req("/mcp/token", refresh))).status).toBe(400);
  });
});
