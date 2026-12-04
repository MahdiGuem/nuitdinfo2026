/**
 * The museum's real MCP tools. Names + descriptions come from src/ai/tools.ts,
 * the same catalogue the in-site assistant uses. Every result comes from the
 * real exhibit JSON / layout; no tool invents an id, a fact, or a URL to fetch.
 */
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import layoutJson from "@/data/museum.layout.json";
import { getExhibit } from "@/data/exhibits";
import { listExhibits } from "@/ai/museumCorpus";
import { buildTourPlan } from "@/ai/tourPlanner";
import { MuseumSearchInput, MUSEUM_TOOLS } from "@/ai/tools";
import { allSpaces } from "@/museum/geometry";
import type { Layout } from "@/museum/types";
import {
  VisitorIdSchema,
  YearSchema,
  commandLink,
  type MuseumCommand,
} from "./commands";
import { enqueue, getVisitor, isVisitorLive } from "./queue";

const layout = layoutJson as unknown as Layout;
const spaces = allSpaces(layout);
const DESCRIPTIONS = new Map(MUSEUM_TOOLS.map((tool) => [tool.name, tool.description]));

const READ = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const ACT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};
const DESTRUCTIVE = { ...ACT, destructiveHint: true };

const VisitorInput = z.object({
  visitor_id: VisitorIdSchema.describe("Copy this from the museum's Connect your AI chip"),
}).strict();

function text(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
}

/** Smash mode unlocks with a full sticker book. The visitor's browser enforces it too; this answers early with the reason. */
function smashLocked(visitorId: string): string | null {
  const s = getVisitor(visitorId);
  if (!s || s.stickerCount >= s.stickerTotal) return null;
  return `Smash mode is locked: the visitor has found ${s.stickerCount}/${s.stickerTotal} stickers. It unlocks once they find every sticker.`;
}

function fail(message: string) {
  return { isError: true as const, content: [{ type: "text" as const, text: message }] };
}

function description(name: string, extra = ""): string {
  return `${DESCRIPTIONS.get(name) ?? name}${extra}`;
}

function publicUrl(): string {
  return process.env.MCP_PUBLIC_URL?.replace(/\/$/, "") ?? "";
}

function roomFor(exhibitId: string) {
  return spaces.find((space) => space.objects.some((object) => object.exhibit === exhibitId));
}

function queue(command: MuseumCommand, visitorId: string) {
  if (!isVisitorLive(visitorId)) {
    return fail(
      `No live visitor with id ${visitorId}. Open the museum in a browser tab and copy the id from the Connect your AI chip, then try again.`,
    );
  }
  if (!enqueue(visitorId, command)) return fail("The visitor's command queue is full. Try again in a moment.");
  return text({
    ok: true,
    queued: command,
    delivered_to: "visitor-browser",
    link: commandLink(publicUrl(), visitorId, [command]),
  });
}

/** Register all tools on a fresh per-request server instance. */
export function registerMuseumTools(server: McpServer): void {
  server.registerTool(
    "museum_list_rooms",
    {
      title: "List museum era rooms",
      description: description("museum_list_rooms"),
      annotations: READ,
    },
    async () => {
      const rooms = layout.rooms.map((room) => {
        const space = spaces.find((s) => s.id === room.id);
        return {
          id: room.id,
          name: room.name,
          years: room.years,
          exhibitIds: space?.objects.map((object) => object.exhibit) ?? [],
        };
      });
      return text({ total: rooms.length, rooms });
    },
  );

  server.registerTool(
    "museum_search_exhibits",
    {
      title: "Search museum exhibits",
      description: description("museum_search_exhibits"),
      inputSchema: MuseumSearchInput,
      annotations: READ,
    },
    async ({ query, yearMin, yearMax, roomId, limit }) => {
      const q = query.trim().toLowerCase();
      const found = listExhibits().filter((exhibit) => {
        if (yearMin !== undefined && exhibit.year < yearMin) return false;
        if (yearMax !== undefined && exhibit.year > yearMax) return false;
        if (roomId && roomFor(exhibit.id)?.id !== roomId) return false;
        if (!q) return true;
        return `${exhibit.title} ${exhibit.year} ${exhibit.tagline} ${exhibit.description}`
          .toLowerCase()
          .includes(q);
      });
      const exhibits = found.slice(0, limit).map((exhibit) => ({
        id: exhibit.id,
        title: exhibit.title,
        year: exhibit.year,
        tagline: exhibit.tagline,
        roomId: roomFor(exhibit.id)?.id ?? null,
        roomName: roomFor(exhibit.id)?.name ?? null,
      }));
      return text({ total: found.length, count: exhibits.length, has_more: found.length > exhibits.length, exhibits });
    },
  );

  server.registerTool(
    "museum_get_exhibit",
    {
      title: "Get one museum exhibit",
      description: description("museum_get_exhibit"),
      inputSchema: z.object({
        exhibitId: z.string().min(1).max(120).describe("An exhibit id from museum_search_exhibits or museum_list_rooms"),
      }).strict(),
      annotations: READ,
    },
    async ({ exhibitId }) => {
      const exhibit = getExhibit(exhibitId);
      if (!exhibit) return fail(`No exhibit has id "${exhibitId}". Use museum_search_exhibits to find a real id.`);
      const space = roomFor(exhibitId);
      return text({
        id: exhibit.id,
        title: exhibit.title,
        year: exhibit.year,
        tagline: exhibit.tagline,
        description: exhibit.description,
        funFact: exhibit.funFact ?? null,
        roomId: space?.id ?? null,
        roomName: space?.name ?? null,
      });
    },
  );

  server.registerTool(
    "museum_get_context",
    {
      title: "Read the visitor's current context",
      description: description("museum_get_context", " Requires visitor_id from the Connect your AI chip."),
      inputSchema: VisitorInput,
      annotations: READ,
    },
    async ({ visitor_id }) => {
      const snapshot = getVisitor(visitor_id);
      if (!snapshot) {
        return fail(`No live visitor with id ${visitor_id}. Open the museum in a browser tab first.`);
      }
      const room = layout.rooms.find((r) => r.id === snapshot.roomId);
      return text({
        ...snapshot,
        roomName: room?.name ?? null,
        years: room?.years ?? null,
        collection: { collected: snapshot.stickerCount, total: snapshot.stickerTotal },
      });
    },
  );

  server.registerTool(
    "museum_plan_tour",
    {
      title: "Plan a museum tour",
      description: description("museum_plan_tour"),
      inputSchema: z.object({
        yearMin: YearSchema.nullable().default(null),
        yearMax: YearSchema.nullable().default(null),
        maxStops: z.number().int().min(1).max(12).default(6),
        focusExhibitIds: z.array(z.string().max(120)).max(12).default([]),
      }).strict(),
      annotations: { ...ACT, idempotentHint: true },
    },
    async ({ yearMin, yearMax, maxStops, focusExhibitIds }) => {
      const plan = buildTourPlan(
        { yearMin, yearMax, maxStops, focusExhibitIds, reason: "MCP client request" },
        layout,
      );
      return text(plan);
    },
  );

  server.registerTool(
    "museum_navigate_to_room",
    {
      title: "Walk the visitor to a room",
      description: description("museum_navigate_to_room", " Requires visitor_id from the Connect your AI chip."),
      inputSchema: VisitorInput.extend({
        roomId: z.string().min(1).max(120).describe("A room id from museum_list_rooms"),
      }),
      annotations: ACT,
    },
    async ({ visitor_id, roomId }) => {
      if (!layout.rooms.some((room) => room.id === roomId)) {
        return fail(`No room has id "${roomId}". Use museum_list_rooms to find a real id.`);
      }
      return queue({ kind: "navigate", roomId }, visitor_id);
    },
  );

  server.registerTool(
    "museum_focus_exhibit",
    {
      title: "Open an exhibit close-up",
      description: description("museum_focus_exhibit", " Requires visitor_id from the Connect your AI chip."),
      inputSchema: VisitorInput.extend({
        objectId: z.string().min(1).max(120).describe("A layout object id, not an exhibit content id"),
      }),
      annotations: ACT,
    },
    async ({ visitor_id, objectId }) => {
      if (!spaces.some((space) => space.objects.some((object) => object.id === objectId))) {
        return fail(`No layout object has id "${objectId}". Find real object ids with museum_get_context or museum_list_rooms.`);
      }
      return queue({ kind: "focus", objectId }, visitor_id);
    },
  );

  server.registerTool(
    "museum_guided_tour",
    {
      title: "Start a guided tour in the browser",
      description: description("museum_guided_tour", " Requires visitor_id from the Connect your AI chip."),
      inputSchema: VisitorInput.extend({
        yearMin: YearSchema.nullable().default(null),
        yearMax: YearSchema.nullable().default(null),
        maxStops: z.number().int().min(1).max(12).default(6),
      }),
      annotations: ACT,
    },
    async ({ visitor_id, yearMin, yearMax, maxStops }) => {
      return queue({ kind: "tour", yearMin, yearMax, maxStops }, visitor_id);
    },
  );

  server.registerTool(
    "museum_unfocus",
    {
      title: "Step back from a close-up",
      description: description("museum_unfocus", " Requires visitor_id from the Connect your AI chip."),
      inputSchema: VisitorInput,
      annotations: ACT,
    },
    async ({ visitor_id }) => queue({ kind: "unfocus" }, visitor_id),
  );

  server.registerTool(
    "museum_stop_tour",
    {
      title: "Stop the visitor's guided tour",
      description: description("museum_stop_tour", " Requires visitor_id from the Connect your AI chip."),
      inputSchema: VisitorInput,
      annotations: ACT,
    },
    async ({ visitor_id }) => queue({ kind: "stop" }, visitor_id),
  );

  server.registerTool(
    "museum_break_exhibit",
    {
      title: "Hit a museum exhibit with the bat",
      description: description("museum_break_exhibit"),
      inputSchema: VisitorInput.extend({
        objectId: z.string().min(1).max(120).describe("A real layout object id; the penguin and the Decathlon products are protected"),
        confirm: z.literal("BREAK").describe("Type BREAK exactly to confirm this reversible action"),
      }),
      annotations: DESTRUCTIVE,
    },
    async ({ visitor_id, objectId }) => {
      const locked = smashLocked(visitor_id);
      if (locked) return fail(locked);
      const object = spaces.flatMap((space) => space.objects).find((item) => item.id === objectId);
      if (!object) return fail(`No layout object has id "${objectId}". Use museum_get_context or museum_list_rooms to find real ids.`);
      if (object.game) return fail(`The object "${objectId}" is protected by a barrier. The penguin cannot be broken.`);
      if (object.product) return fail(`The object "${objectId}" is protected: the Decathlon products are the guide's own memories.`);
      return queue({ kind: "break", objectId }, visitor_id);
    },
  );

  server.registerTool(
    "museum_repair_museum",
    {
      title: "Repair all broken exhibits",
      description: description("museum_repair_museum"),
      inputSchema: VisitorInput,
      annotations: ACT,
    },
    async ({ visitor_id }) => queue({ kind: "repair" }, visitor_id),
  );

  server.registerTool(
    "museum_set_break_mode",
    {
      title: "Turn break mode on or off",
      description: description("museum_set_break_mode"),
      inputSchema: VisitorInput.extend({ active: z.boolean().describe("true to hold the bat, false to put it away") }),
      annotations: ACT,
    },
    async ({ visitor_id, active }) => {
      const locked = active ? smashLocked(visitor_id) : null;
      if (locked) return fail(locked);
      return queue({ kind: "break-mode", active }, visitor_id);
    },
  );

  server.registerTool(
    "museum_release_penguin",
    {
      title: "Release the penguin",
      description: description("museum_release_penguin"),
      inputSchema: VisitorInput.extend({
        objectId: z.string().min(1).max(120).optional().describe("Optional penguin game object id, e.g. y2045-pengu"),
      }),
      annotations: ACT,
    },
    async ({ visitor_id, objectId }) => {
      if (objectId) {
        const object = spaces.flatMap((space) => space.objects).find((item) => item.id === objectId);
        if (!object || !object.game) {
          return fail(`No penguin game object has id "${objectId ?? ""}". The penguin exhibit id is y2045-pengu.`);
        }
      }
      const snapshot = getVisitor(visitor_id);
      if (snapshot && snapshot.penguinPhase !== "off") {
        return fail("The penguin is already loose. Catch him or call museum_stop_penguin first.");
      }
      return queue(objectId ? { kind: "release-penguin", objectId } : { kind: "release-penguin" }, visitor_id);
    },
  );

  server.registerTool(
    "museum_catch_penguin",
    {
      title: "Catch the penguin once",
      description: description("museum_catch_penguin"),
      inputSchema: VisitorInput,
      annotations: ACT,
    },
    async ({ visitor_id }) => {
      const snapshot = getVisitor(visitor_id);
      if (snapshot?.penguinPhase === "off") {
        return fail("No penguin chase is running. Call museum_release_penguin first.");
      }
      // If he is still running, the browser retries briefly until he hides.
      return queue({ kind: "catch-penguin" }, visitor_id);
    },
  );

  server.registerTool(
    "museum_stop_penguin",
    {
      title: "End the penguin chase",
      description: description("museum_stop_penguin"),
      inputSchema: VisitorInput,
      annotations: ACT,
    },
    async ({ visitor_id }) => queue({ kind: "stop-penguin" }, visitor_id),
  );
}

/** Exposed for the in-site assistant so both surfaces keep identical tool names. */
export const MUSEUM_TOOL_NAMES = MUSEUM_TOOLS.map((tool) => tool.name);
