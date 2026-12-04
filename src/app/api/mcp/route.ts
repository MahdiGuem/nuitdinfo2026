/**
 * Public MCP endpoint for the museum: Streamable HTTP, stateless per request.
 * Auth/Host/Origin checks run in front of the SDK handler (the SDK does none).
 * Next.js 16 route handler: https://nextjs.org/docs/app/api-reference/file-conventions/route
 */
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { authenticate, checkHost } from "@/mcp/guard";
import { registerMuseumTools } from "@/mcp/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const handler = createMcpHandler(
  () => {
    const server = new McpServer({ name: "museum-2046-mcp-server", version: "1.0.0" });
    registerMuseumTools(server);
    return server;
  },
  { responseMode: "json" },
);

async function serve(req: Request): Promise<Response> {
  const hostError = checkHost(req);
  if (hostError) return hostError;
  const auth = authenticate(req);
  if (auth instanceof Response) return auth;
  return handler.fetch(req, { authInfo: auth.authInfo });
}

export const GET = serve;
export const POST = serve;
export const DELETE = serve;
