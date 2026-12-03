import { z } from "zod";
import { exchange } from "@/modules/mcp/connections";
import { origin } from "@/modules/mcp/config";
import { noStore, smallBody } from "@/modules/mcp/http";
import { ApiError } from "@/lib/api/errors";
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("content-type")?.split(";")[0] !==
      "application/x-www-form-urlencoded"
    )
      throw new Error();
    const p = new URLSearchParams(await smallBody(req));
    if (
      p.has("resource") &&
      (p.getAll("resource").length !== 1 ||
        p.get("resource") !== origin() + "/mcp")
    )
      throw new ApiError(400, "invalid_target", "Invalid resource");
    const id = z.uuid().parse(p.get("client_id"));
    const grant = p.get("grant_type");
    if (grant !== "authorization_code" && grant !== "refresh_token")
      throw new ApiError(400, "unsupported_grant_type", "Unsupported grant");
    const tokens = await exchange(
      id,
      grant === "refresh_token"
        ? { refresh: z.string().max(100).parse(p.get("refresh_token")) }
        : {
            code: z.string().max(100).parse(p.get("code")),
            verifier: z
              .string()
              .regex(/^[\w.~-]{43,128}$/)
              .parse(p.get("code_verifier")),
            redirect: z.url().max(2048).parse(p.get("redirect_uri")),
          },
    );
    return Response.json(tokens, { headers: noStore });
  } catch (e) {
    return Response.json(
      { error: e instanceof ApiError ? e.code : "invalid_request" },
      { status: e instanceof ApiError ? e.status : 400, headers: noStore },
    );
  }
}
