import { z } from "zod";
import { dataResponse, errorResponse } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import {
  createConnection,
  listConnections,
  revokeConnection,
} from "@/modules/mcp/connections";
import { origin } from "@/modules/mcp/config";
import { smallBody } from "@/modules/mcp/http";
export async function GET(req: Request) {
  try {
    const { user } = await requireSession(req);
    return dataResponse({
      endpoint: origin() + "/mcp",
      connections: await listConnections(user.id),
    });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(req: Request) {
  try {
    const { user } = await requireSession(req);
    return dataResponse(
      await createConnection(user.id, JSON.parse(await smallBody(req))),
      { status: 201 },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
export async function DELETE(req: Request) {
  try {
    const { user } = await requireSession(req);
    const { id } = z
      .object({ id: z.uuid() })
      .parse(JSON.parse(await smallBody(req)));
    await revokeConnection(user.id, id);
    return dataResponse({ revoked: true });
  } catch (e) {
    return errorResponse(e);
  }
}
