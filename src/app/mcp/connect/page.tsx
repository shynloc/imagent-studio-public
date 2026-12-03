import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { listConnections } from "@/modules/mcp/connections";
import { authRequest } from "@/modules/mcp/oauth";
import { ConsentButton } from "@/components/settings/mcp-consent";
export default async function Consent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const p = authRequest.safeParse(raw);
  if (!p.success)
    return (
      <main>
        <h1>无法批准连接</h1>
        <p>请检查客户端 ID、回调地址、资源地址以及 PKCE 设置。</p>
      </main>
    );
  const params = new URLSearchParams(
    Object.entries(raw).filter(
      (p): p is [string, string] => typeof p[1] === "string",
    ),
  );
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s)
    redirect(
      "/sign-in?returnTo=" +
        encodeURIComponent("/mcp/connect?" + params.toString()),
    );
  const c = (await listConnections(s.user.id)).find(
    (c) => c.id === p.data.client_id && c.redirectUri === p.data.redirect_uri,
  );
  if (!c)
    return (
      <main>
        <h1>未找到此连接</h1>
        <p>请用创建该连接的账号登录，并核对登记的回调地址。</p>
      </main>
    );
  return (
    <main className="mcp-card">
      <h1>授权 {c.name} 使用 Imagent Studio？</h1>
      <p>
        当前账号：{s.user.email}。返回地址：{c.redirectUri}
      </p>
      <p>
        权限：读取笔记{c.scopes.includes("write") ? "、导入图片并新增笔记" : ""}
        {c.scopes.includes("generate")
          ? `、付费生图（最多 ${c.dailyJobs} 个任务 / 24 小时）`
          : ""}
        。
      </p>
      <ConsentButton query={params.toString()} />
      <Link href="/settings/mcp">取消，返回设置</Link>
    </main>
  );
}
