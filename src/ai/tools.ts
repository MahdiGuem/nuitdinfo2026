/**
 * Pre-defined, bounded tool catalogue. Same descriptions/schemas will be reused
 * by the MCP server later. Tools are intent descriptors; execution is a client sink.
 * No tool writes files, navigates the network, or changes museum data.
 */
import { z } from "zod";

export const MuseumSearchInput = z.object({
  query: z.string().max(200).default(""),
  yearMin: z.number().int().min(1900).max(2200).optional(),
  yearMax: z.number().int().min(1900).max(2200).optional(),
  roomId: z.string().max(120).optional(),
  limit: z.number().int().min(1).max(20).default(10),
}).strict();

export const TourIntentOutput = z.object({
  yearMin: z.number().int().min(1900).max(2200).nullable().default(null),
  yearMax: z.number().int().min(1900).max(2200).nullable().default(null),
  maxStops: z.number().int().min(1).max(12).default(6),
  focusExhibitIds: z.array(z.string().max(120)).max(12).default([]),
  reason: z.string().max(200).default(""),
}).strict();

export type MuseumTool = {
  name: string;
  description: string;
  kind: "read" | "action";
};

/** Names + descriptions are what an AI reads to choose an action. */
export const MUSEUM_TOOLS: MuseumTool[] = [
  { name: "museum_search_exhibits", description: "Search the museum's real exhibitions by keyword and/or a year range. Read-only. Returns only exhibits that exist in the catalogue.", kind: "read" },
  { name: "museum_get_exhibit", description: "Get one exhibition's real title, year, tagline and description by exhibit id. Read-only.", kind: "read" },
  { name: "museum_list_rooms", description: "List the era rooms with their year ranges and which exhibitions they hold. Read-only.", kind: "read" },
  { name: "museum_get_context", description: "Read the visitor's current room, open exhibit and collection progress. Read-only.", kind: "read" },
  { name: "museum_plan_tour", description: "Build a step-by-step guided tour over real exhibitions (year range or explicit exhibit ids), including room visits and close-ups. Creates a tour plan; does not move the camera.", kind: "action" },
  { name: "museum_guided_tour", description: "Start a guided tour in the visitor's browser: walk to real rooms and present real exhibits as close-ups. Requires the visitor id from the site's Connect your AI chip.", kind: "action" },
  { name: "museum_break_exhibit", description: "Hit one real museum object with the bat, once: cracked, then smashed, then its mount smashed. Destructive but reversible with museum_repair_museum. Only works once the visitor has found every sticker. Requires visitor_id and confirm='BREAK'.", kind: "action" },
  { name: "museum_repair_museum", description: "Repair every broken exhibit in the visitor's browser and put the bat away. Reverses museum_break_exhibit. Requires visitor_id.", kind: "action" },
  { name: "museum_set_break_mode", description: "Turn the visitor's break mode (bat) on or off so they can swing at exhibits themselves. Turning it on only works once the visitor has found every sticker. Requires visitor_id and active (boolean).", kind: "action" },
  { name: "museum_release_penguin", description: "Release the penguin from his real exhibit stand to start the chase mini-game, or in front of the visitor when no objectId is given. Requires visitor_id.", kind: "action" },
  { name: "museum_catch_penguin", description: "Catch the penguin once while he is hiding in the visitor's browser; three catches win the sticker. Requires visitor_id. Fails politely if he is still running.", kind: "action" },
  { name: "museum_stop_penguin", description: "End the penguin chase and put him back on his stand. Requires visitor_id.", kind: "action" },
  { name: "museum_navigate_to_room", description: "Walk the visitor to the viewpoint of one real era room. Only valid for rooms in the current museum layout.", kind: "action" },
  { name: "museum_focus_exhibit", description: "Move the camera close to one real exhibition object and open its details card. Only valid for object ids in the layout.", kind: "action" },
  { name: "museum_unfocus", description: "Step back from a close-up to the room viewpoint.", kind: "action" },
  { name: "museum_stop_tour", description: "Stop an active guided tour immediately. The visitor can also stop it with the Stop button or by navigating manually.", kind: "action" },
];
