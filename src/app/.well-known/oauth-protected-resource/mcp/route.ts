import { origin, scopes } from "@/modules/mcp/config";
export const dynamic = "force-dynamic";
export function GET() {
  const base = origin();
  return Response.json({
    resource: base + "/mcp",
    authorization_servers: [base],
    scopes_supported: scopes,
    bearer_methods_supported: ["header"],
    resource_name: "Imagent Studio",
  });
}
