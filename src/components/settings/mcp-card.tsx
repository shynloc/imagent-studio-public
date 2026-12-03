"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Row = {
  id: string;
  name: string;
  scopes: string[];
  redirectUri: string | null;
  lastUsedAt: string | null;
  expiresAt: string | null;
  dailyJobs: number;
  maxImages: number;
};
type Settings = { endpoint: string; connections: Row[] };
const path = "/api/v1/settings/mcp";
const scopeLabel: Record<string, string> = {
  read: "搜索和阅读",
  write: "保存图文",
  generate: "使用画室额度",
};
async function api<T>(method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(path, {
    method,
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const b = await r.json();
  if (!r.ok)
    throw new Error(
      r.status === 401
        ? "请先登录 Imagent Studio。"
        : (b.error?.message ?? "操作失败，请重试。"),
    );
  return b.data;
}
export function McpCard() {
  const [data, setData] = useState<Settings | null>(null),
    [message, msg] = useState(""),
    [busy, setBusy] = useState(false);
  const [oauth, setOauth] = useState(false),
    [write, setWrite] = useState(false),
    [generate, setGenerate] = useState(false);
  const [issued, setIssued] = useState<(Row & { token: string | null }) | null>(
    null,
  );
  const load = useCallback(async () => setData(await api<Settings>()), []);
  useEffect(() => {
    let active = true;
    void api<Settings>().then(
      (result) => {
        if (active) setData(result);
      },
      (e) => {
        if (active) msg(e.message);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  const config =
    data &&
    issued &&
    (issued.token
      ? JSON.stringify(
          {
            mcpServers: {
              imagent: {
                type: "http",
                url: data.endpoint,
                headers: { Authorization: "Bearer " + issued.token },
              },
            },
          },
          null,
          2,
        )
      : "URL: " +
        data.endpoint +
        "\nClient ID: " +
        issued.id +
        "\nScopes: " +
        issued.scopes.join(" "));
  return (
    <div className="mcp-stack">
      <section className="mcp-card">
        <h4>连接你的工作室</h4>
        <p>
          传输：Streamable HTTP。只在本机部署时，请使用能访问这台电脑的
          Agent；云端助手无法访问你电脑的 localhost。
        </p>
        {data ? (
          <code>{data.endpoint}</code>
        ) : (
          <Link href="/sign-in?returnTo=/settings/mcp">登录后查看连接地址</Link>
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !data) return;
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setIssued(null);
            msg("");
            try {
              const row = await api<Row & { token: string | null }>("POST", {
                name: f.get("name"),
                scopes: [
                  "read",
                  ...(write ? ["write"] : []),
                  ...(generate ? ["generate"] : []),
                ],
                ...(oauth ? { redirectUri: f.get("callback") } : {}),
                ...(generate
                  ? {
                      dailyJobs: Number(f.get("daily")),
                      maxImages: Number(f.get("count")),
                    }
                  : {}),
              });
              setIssued(row);
              msg("连接已创建。");
              await load();
            } catch (e) {
              msg((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Agent 名称
            <input
              name="name"
              required
              maxLength={80}
              placeholder="例如：我的桌面助手"
            />
          </label>
          <label>
            连接方式
            <select
              value={oauth ? "oauth" : "token"}
              onChange={(e) => setOauth(e.target.value === "oauth")}
            >
              <option value="token">独立令牌（请求头）</option>
              <option value="oauth">浏览器授权（OAuth + PKCE）</option>
            </select>
          </label>
          {oauth ? (
            <label>
              客户端提供的完整回调地址
              <input
                name="callback"
                type="url"
                required
                placeholder="粘贴 Agent 设置里的回调地址"
              />
            </label>
          ) : null}
          <fieldset>
            <legend>授予权限</legend>
            <label>
              <input type="checkbox" checked disabled />
              搜索和阅读（基础权限）
            </label>
            <label>
              <input
                type="checkbox"
                checked={write}
                onChange={(e) => setWrite(e.target.checked)}
              />
              导入图片并保存笔记
            </label>
            <label>
              <input
                type="checkbox"
                checked={generate}
                onChange={(e) => setGenerate(e.target.checked)}
              />
              使用画室额度（可能付费）
            </label>
          </fieldset>
          {generate ? (
            <div className="mcp-limits">
              <label>
                每 24 小时任务数
                <input
                  name="daily"
                  type="number"
                  min="1"
                  max="100"
                  defaultValue="5"
                  required
                />
              </label>
              <label>
                每次最多张数
                <input
                  name="count"
                  type="number"
                  min="1"
                  max="4"
                  defaultValue="1"
                  required
                />
              </label>
            </div>
          ) : null}
          <button disabled={busy || !data} type="submit">
            {busy ? "处理中…" : "创建 Agent 连接"}
          </button>
        </form>
        {config && (
          <div className="mcp-issued">
            <strong>
              {issued?.token
                ? "令牌仅显示这一次，有效期 90 天。不要发给他人。"
                : "将以下信息填入支持自定义 OAuth 客户端 ID 的 Agent，然后在浏览器中批准。"}
            </strong>
            <textarea aria-label="MCP 配置" readOnly rows={6} value={config} />
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(config);
                  msg("连接配置已复制。");
                } catch {
                  msg("请在文本框中选择并复制配置。");
                }
              }}
            >
              复制配置
            </button>{" "}
            <button onClick={() => setIssued(null)}>收起配置</button>
          </div>
        )}
        <p role="status">{message}</p>
      </section>
      <section className="mcp-card">
        <h4>已登记的 Agent</h4>
        {data && !data.connections.length && (
          <p>还没有连接。默认不会与任何 Agent 共享你的内容。</p>
        )}
        {data?.connections.map((c) => (
          <article key={c.id}>
            <strong>{c.name}</strong>
            <p>
              {c.scopes.map((s) => scopeLabel[s]).join(" · ")}
              {c.scopes.includes("generate")
                ? ` · 每 24 小时 ${c.dailyJobs} 个任务，每次最多 ${c.maxImages} 张`
                : ""}
            </p>
            <small>
              {c.redirectUri ? "OAuth 客户端 ID：" + c.id : "独立令牌"} ·
              最近使用：
              {c.lastUsedAt
                ? new Date(c.lastUsedAt).toLocaleString()
                : "尚未使用"}
            </small>
            <button
              disabled={busy}
              onClick={async () => {
                if (
                  !window.confirm("立即断开 " + c.name + "？之后需要重新授权。")
                )
                  return;
                setBusy(true);
                try {
                  await api("DELETE", { id: c.id });
                  if (issued?.id === c.id) setIssued(null);
                  await load();
                  msg("已断开连接。");
                } catch (e) {
                  msg((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              断开连接
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}
