/**
 * Compact, bounded snapshot of what the visitor is seeing. Content is DATA, never instructions.
 * Reuses museum types; never duplicates layout invariants.
 */
export interface MuseumContext {
  app: { name: "museum-2046"; subject: string; lang: "en"; editing: boolean; nowIso: string };
  view: {
    nodeId: string;
    spaceId: string;
    kind: "hallway" | "room";
    roomLabel: string;
    years?: [number, number];
    yaw: number;
    moving: boolean;
  };
  inspected?: {
    objectId: string;
    exhibitId: string;
    title: string;
    year: number;
    tagline: string;
    description: string;
    roomId: string;
    roomName: string;
    surface: "back" | "front" | "left" | "right" | "floor";
  };
  collection: { collectedCount: number; totalStickers: number; collectedIds: string[] };
  totals: { exhibits: number; rooms: number; stickers: number };
  /** Real exhibition catalogue; the ONLY source the assistant may answer from. */
  catalogue: Array<{ id: string; title: string; year: number; tagline: string; description: string }>;
  discovered: { exhibitIds: string[]; roomIds: string[]; count: number; total: number };
}
