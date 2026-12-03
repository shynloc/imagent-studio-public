import { z } from "zod";
import { origin, safeUri, scopes } from "./config";
export const authRequest = z.object({
  client_id: z.uuid(),
  response_type: z.literal("code"),
  redirect_uri: z.string().max(2048).refine(safeUri),
  code_challenge_method: z.literal("S256"),
  code_challenge: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
  resource: z.string().refine((v) => v === origin() + "/mcp"),
  state: z.string().max(1024).optional(),
  scope: z
    .string()
    .max(100)
    .optional()
    .transform((v) => v?.split(/\s+/).filter(Boolean) ?? [])
    .pipe(z.array(z.enum(scopes)).max(3)),
});
