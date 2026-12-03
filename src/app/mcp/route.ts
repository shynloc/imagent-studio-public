import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticate } from "@/modules/mcp/connections";
import { origin } from "@/modules/mcp/config";
import { checkOrigin, noStore } from "@/modules/mcp/http";
import { studioServer } from "@/modules/mcp/tools";
import { FixedWindowRateLimiter } from "@/modules/ai/fixed-window-rate-limiter";

export const dynamic = "force-dynamic";
const requests = new FixedWindowRateLimiter(120, 60000);
export async function POST(req: Request) {
  const base = origin();
  try {
    checkOrigin(req);
    const expected = new URL(base);
    if (expected.protocol === "http:" && (req.headers.get("host") ?? new URL(req.url).host) !== expected.host) {
      return new Response(null, { status:403, headers:noStore });
    }
  } catch {
    return new Response(null, { status: 403, headers: noStore });
  }
  const conn = await authenticate(req.headers.get("authorization"));
  if (!conn)
    return new Response(null, {
      status: 401,
      headers: {
        ...noStore,
        "WWW-Authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"`,
      },
    });
  if (!requests.consume(conn.id)) return new Response(null,{status:429,headers:{...noStore,"Retry-After":"60"}});
  const server = studioServer(conn);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 14 * 1024 * 1024,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(req);
    response.headers.set("cache-control", "no-store");
    return response;
  } finally {
    await server.close();
  }
}
// Stateless, JSON response mode: no unsolicited events or sessions to close.
export function GET() {
  return new Response(null, {
    status: 405,
    headers: { ...noStore, Allow: "POST" },
  });
}
