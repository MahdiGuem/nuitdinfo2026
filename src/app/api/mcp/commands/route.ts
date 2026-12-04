/**
 * Browser side of the bridge. A museum tab polls this with its visitor id,
 * publishes a tiny presence snapshot and drains any commands an AI queued.
 * The id is a capability: no auth header, strict validation, no secrets returned.
 */
import { z } from "zod";
import { VisitorIdSchema, VisitorSnapshotSchema } from "@/mcp/commands";
import { drain, publishVisitor } from "@/mcp/queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  visitor: VisitorIdSchema,
  snapshot: VisitorSnapshotSchema.optional(),
}).strict();

export async function POST(req: Request): Promise<Response> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "invalid-json" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return Response.json({ error: "invalid-body" }, { status: 400 });

  const { visitor, snapshot } = parsed.data;
  publishVisitor(visitor, snapshot ?? VisitorSnapshotSchema.parse({}));
  return Response.json(
    { commands: drain(visitor) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
