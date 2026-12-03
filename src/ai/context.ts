/** Build a compact, bounded MuseumContext. Pure; caller supplies live store reads. */
import { exhibitForObject, listExhibits, listStickers, totals, APP_SUBJECT } from "./museumCorpus";
import { allSpaces } from "@/museum/geometry";
import { isRoom, type Layout } from "@/museum/types";
import type { MuseumContext } from "./types";

const MAX_IDS = 200;

export interface BuildContextInput {
  layout: Layout;
  nodeId: string;
  yaw: number;
  moving: boolean;
  inspectedId: string | null;
  collectedStickerIds: string[];
  discoveredExhibitIds: string[];
  discoveredRoomIds: string[];
  editing: boolean;
}

export function buildMuseumContext(input: BuildContextInput): MuseumContext {
  const { layout } = input;
  const space = allSpaces(layout).find((s) => s.id === spaceIdForNode(layout, input.nodeId)) ?? layout.hallway;
  const room = isRoom(space) ? space : undefined;
  const totalStickers = listStickers(layout).length;
  const t = totals(layout);

  let inspected: MuseumContext["inspected"] | undefined;
  if (input.inspectedId) {
    const found = exhibitForObject(layout, input.inspectedId);
    if (found) {
      inspected = {
        objectId: found.object.id,
        exhibitId: found.exhibit.id,
        title: found.exhibit.title,
        year: found.exhibit.year,
        tagline: found.exhibit.tagline,
        description: found.exhibit.description,
        roomId: found.space.id,
        roomName: found.space.name,
        surface: found.object.surface,
      };
    }
  }

  const discoveredExhibitIds = input.discoveredExhibitIds.slice(0, MAX_IDS);
  return {
    app: { name: "museum-2046", subject: APP_SUBJECT, lang: "en", editing: input.editing, nowIso: new Date().toISOString() },
    view: {
      nodeId: input.nodeId,
      spaceId: space.id,
      kind: isRoom(space) ? "room" : "hallway",
      roomLabel: space.name,
      years: room?.years,
      yaw: Math.round(input.yaw),
      moving: input.moving,
    },
    inspected,
    collection: {
      collectedCount: input.collectedStickerIds.length,
      totalStickers,
      collectedIds: input.collectedStickerIds.slice(0, MAX_IDS),
    },
    totals: t,
    catalogue: listExhibits().map((e) => ({ id: e.id, title: e.title, year: e.year, tagline: e.tagline, description: e.description })),
    discovered: {
      exhibitIds: discoveredExhibitIds,
      roomIds: input.discoveredRoomIds.slice(0, MAX_IDS),
      count: discoveredExhibitIds.length,
      total: t.exhibits,
    },
  };
}

/** Resolve which space a nav node stands in. Node ids are `hall-<slot>` or room ids / `room-…`. */
function spaceIdForNode(layout: Layout, nodeId: string): string {
  if (nodeId.startsWith("hall-")) return layout.hallway.id;
  if (allSpaces(layout).some((s) => s.id === nodeId)) return nodeId;
  // room viewpoint nodes: `<roomId>-…` → best-effort match by prefix
  const room = layout.rooms.find((r) => nodeId === r.id || nodeId.startsWith(`${r.id}-`));
  return room ? room.id : layout.hallway.id;
}
