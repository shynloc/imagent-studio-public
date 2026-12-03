import { z } from "zod";

export const scopes = ["read", "write", "generate"] as const;
export type Scope = (typeof scopes)[number];
export function origin() {
  const url = new URL(
    process.env.APP_URL ||
      (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000"),
  );
  if (!safeUri(url.href))
    throw new Error("MCP requires HTTPS or loopback HTTP");
  return url.origin;
}
export function safeUri(value: string) {
  try {
    const u = new URL(value);
    return (
      !u.username &&
      !u.password &&
      !u.hash &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)))
    );
  } catch {
    return false;
  }
}
export const connectionInput = z.strictObject({
  name: z.string().trim().min(1).max(80),
  scopes: z
    .array(z.enum(scopes))
    .min(1)
    .max(3)
    .refine((s) => s.includes("read") && new Set(s).size === s.length),
  redirectUri: z.string().max(2048).refine(safeUri).optional(),
  maxImages: z.number().int().min(1).max(4).default(1),
  dailyJobs: z.number().int().min(1).max(100).default(5),
});
