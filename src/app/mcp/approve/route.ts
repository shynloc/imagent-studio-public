import { requireSession } from "@/lib/auth/session";
import { errorResponse } from "@/lib/api/response";
import { authorize } from "@/modules/mcp/connections";
import { authRequest } from "@/modules/mcp/oauth";
import { checkOrigin, noStore, smallBody } from "@/modules/mcp/http";
export async function POST(req: Request) {
  try {
    checkOrigin(req, true);
    const { user } = await requireSession(req);
    const params = new URLSearchParams(await smallBody(req)),
      p = authRequest.parse(Object.fromEntries(params));
    const code = await authorize(
      user.id,
      p.client_id,
      p.redirect_uri,
      p.code_challenge,
      p.scope,
    );
    const target = new URL(p.redirect_uri);
    target.searchParams.set("code", code);
    if (p.state !== undefined) target.searchParams.set("state", p.state);
    return Response.json({ location: target.href }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
