/**
 * Commands the MCP server queues for a visitor's browser. Shared by server and client:
 * this module has no server-only imports and no React. Only ids that come from the real
 * layout/exhibit data are ever put into a command.
 */
import { z } from "zod";

export const VISITOR_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
export const VisitorIdSchema = z
  .string()
  .regex(VISITOR_ID_PATTERN, "Visitor id must be 8-64 letters, digits, _ or -")
  .describe("The visitor id shown by the museum's Connect your AI chip");

export const YearSchema = z.number().int().min(2006).max(2046);

export const MuseumCommandSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("navigate"), roomId: z.string().min(1).max(120) }).strict(),
  z.object({ kind: z.literal("focus"), objectId: z.string().min(1).max(120) }).strict(),
  z.object({
    kind: z.literal("tour"),
    yearMin: YearSchema.nullable().default(null),
    yearMax: YearSchema.nullable().default(null),
    maxStops: z.number().int().min(1).max(12).default(6),
  }).strict(),
  z.object({ kind: z.literal("stop") }).strict(),
  z.object({ kind: z.literal("unfocus") }).strict(),
  z.object({ kind: z.literal("break"), objectId: z.string().min(1).max(120) }).strict(),
  z.object({ kind: z.literal("repair") }).strict(),
  z.object({ kind: z.literal("break-mode"), active: z.boolean() }).strict(),
  z.object({ kind: z.literal("release-penguin"), objectId: z.string().min(1).max(120).optional() }).strict(),
  z.object({ kind: z.literal("catch-penguin") }).strict(),
  z.object({ kind: z.literal("stop-penguin") }).strict(),
]);
export type MuseumCommand = z.infer<typeof MuseumCommandSchema>;

/** Small, bounded snapshot the browser publishes so read tools can answer honestly. */
export const VisitorSnapshotSchema = z.object({
  nodeId: z.string().max(120).default(""),
  roomId: z.string().max(120).nullable().default(null),
  inspectedId: z.string().max(120).nullable().default(null),
  stickerCount: z.number().int().min(0).max(200).default(0),
  stickerTotal: z.number().int().min(0).max(200).default(0),
  touring: z.boolean().default(false),
  brokenCount: z.number().int().min(0).max(200).default(0),
  penguinPhase: z.enum(["off", "running", "hiding", "won"]).default("off"),
  penguinFound: z.number().int().min(0).max(10).default(0),
}).strict();
export type VisitorSnapshot = z.infer<typeof VisitorSnapshotSchema>;

/** ASCII-only JSON, so btoa/atob work the same in the browser and on the server. */
export function encodeCommands(commands: MuseumCommand[]): string {
  return btoa(JSON.stringify(commands));
}

export function decodeCommands(raw: string): MuseumCommand[] | null {
  try {
    const parsed = z.array(MuseumCommandSchema).safeParse(JSON.parse(atob(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Fallback for acting tools when a live command queue cannot reach the tab. */
export function commandLink(baseUrl: string, visitorId: string, commands: MuseumCommand[]): string {
  const query = new URLSearchParams({ mcp: encodeCommands(commands), visitor: visitorId }).toString();
  return `${baseUrl.replace(/\/$/, "")}/?${query}`;
}
