import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { mcpConnections as c } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { connectionInput } from "./config";

export const digest = (v: string | Buffer) =>
  createHash("sha256").update(v).digest("hex");
const secret = (prefix: string) =>
  prefix + randomBytes(32).toString("base64url");
const until = (seconds: number) => new Date(Date.now() + seconds * 1000);
const view = {
  id: c.id,
  name: c.name,
  scopes: c.scopes,
  redirectUri: c.redirectUri,
  maxImages: c.maxImages,
  dailyJobs: c.dailyJobs,
  lastUsedAt: c.lastUsedAt,
  createdAt: c.createdAt,
  expiresAt: c.tokenUntil,
};
export type Connection = Pick<
  typeof c.$inferSelect,
  "id" | "userId" | "scopes" | "maxImages" | "dailyJobs"
>;
export const listConnections = (owner: string) =>
  db.select(view).from(c).where(eq(c.userId, owner)).orderBy(desc(c.createdAt));
export async function createConnection(userId: string, raw: unknown) {
  const input = connectionInput.parse(raw);
  const token = input.redirectUri ? null : secret("ims_");
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${"mcp:" + userId},0))`,
    );
    const [count] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(c)
      .where(eq(c.userId, userId));
    if (count.n >= 30)
      throw new ApiError(
        409,
        "MCP_LIMIT",
        "最多 30 个连接，请先断开不用的连接。",
      );
    const [row] = await tx
      .insert(c)
      .values({
        ...input,
        userId,
        tokenHash: token && digest(token),
        tokenUntil: token ? until(90 * 86400) : null,
      })
      .returning(view);
    return { ...row, token };
  });
}
export async function revokeConnection(owner: string, id: string) {
  await db.delete(c).where(and(eq(c.id, id), eq(c.userId, owner)));
}
export async function authenticate(
  header: string | null,
): Promise<Connection | null> {
  if (!header || !/^Bearer ims_[A-Za-z0-9_-]{43}$/i.test(header)) return null;
  const [row] = await db
    .update(c)
    .set({ lastUsedAt: new Date() })
    .where(
      and(
        eq(c.tokenHash, digest(header.slice(7))),
        gt(c.tokenUntil, new Date()),
      ),
    )
    .returning({
      id: c.id,
      userId: c.userId,
      scopes: c.scopes,
      maxImages: c.maxImages,
      dailyJobs: c.dailyJobs,
    });
  return row ?? null;
}
export async function authorize(
  owner: string,
  id: string,
  redirect: string,
  challenge: string,
  requested: string[],
) {
  const code = secret("imc_");
  // Registration belongs to the resource owner. A client may not expand the approved
  // scopes; require the exact grant rather than silently widening a narrower request.
  const [row] = await db
    .update(c)
    .set({ codeHash: digest(code), codeUntil: until(120), challenge })
    .where(
      and(
        eq(c.id, id),
        eq(c.userId, owner),
        eq(c.redirectUri, redirect),
        requested.length
          ? sql`${c.scopes} @> string_to_array(${requested.join(" ")}, ' ') and ${c.scopes} <@ string_to_array(${requested.join(" ")}, ' ')`
          : undefined,
      ),
    )
    .returning({ scopes: c.scopes });
  if (!row)
    throw new ApiError(403, "MCP_DENIED", "连接、回调地址或权限不匹配。");
  return code;
}
export async function exchange(
  id: string,
  grant:
    | { code: string; verifier: string; redirect: string }
    | { refresh: string },
) {
  const token = secret("ims_"),
    refresh = secret("imr_");
  const match =
    "code" in grant
      ? and(
          eq(c.codeHash, digest(grant.code)),
          gt(c.codeUntil, new Date()),
          eq(c.redirectUri, grant.redirect),
          eq(
            c.challenge,
            createHash("sha256").update(grant.verifier).digest("base64url"),
          ),
        )
      : and(
          eq(c.refreshHash, digest(grant.refresh)),
          gt(c.refreshUntil, new Date()),
        );
  const [row] = await db
    .update(c)
    .set({
      tokenHash: digest(token),
      tokenUntil: until(3600),
      refreshHash: digest(refresh),
      refreshUntil: until(30 * 86400),
      codeHash: null,
      challenge: null,
      codeUntil: null,
    })
    .where(and(eq(c.id, id), match))
    .returning({ scopes: c.scopes });
  if (!row)
    throw new ApiError(400, "invalid_grant", "授权无效、已使用或已过期。");
  return {
    access_token: token,
    token_type: "Bearer",
    expires_in: 3600,
    refresh_token: refresh,
    scope: row.scopes.join(" "),
  };
}
