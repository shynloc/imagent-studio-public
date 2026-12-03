import { expect, test } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

test("settings issues a scoped connection that a real HTTP MCP client can use and revoke", async ({
  page,
  baseURL,
}) => {
  await page.goto("/sign-up");
  await page.getByLabel("昵称").fill("Studio Agent QA");
  await page
    .getByLabel("邮箱")
    .fill("studio-mcp-" + crypto.randomUUID() + "@example.com");
  await page.getByLabel("密码").fill("correct-horse-battery");
  await page.getByRole("button", { name: "创建账号" }).click();
  await expect(page).toHaveURL("/", { timeout: 15000 });
  await page.goto("/settings/mcp");
  await page.getByLabel("Agent 名称").fill("桌面助手");
  await page.getByLabel("导入图片并保存笔记").check();
  await page.getByRole("button", { name: "创建 Agent 连接" }).click();
  const config = page.getByRole("textbox", { name: "MCP 配置" });
  await expect(config).toBeVisible();
  const { imagent } = JSON.parse(await config.inputValue()).mcpServers;
  expect(imagent.url).toBe(baseURL + "/mcp");
  const client = new Client({ name: "studio-live-test", version: "1" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(imagent.url), {
        requestInit: { headers: imagent.headers },
      }),
    );
    expect((await client.listTools()).tools.map((t) => t.name)).toContain(
      "save_bento",
    );
    expect(
      (
        await client.callTool({
          name: "save_note",
          arguments: {
            title: "桌面归档",
            prompt: "paper landscape",
            requestId: crypto.randomUUID(),
          },
        })
      ).isError,
    ).not.toBe(true);
    await page.getByRole("button", { name: "收起配置" }).click();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "断开连接" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "已断开连接" }),
    ).toBeVisible();
    const r = await page.request.post("/mcp", {
      headers: imagent.headers,
      data: {},
    });
    expect(r.status()).toBe(401);
  } finally {
    await client.close();
  }
});
