/**
 * Penguin mini-game: where he can hide (pure, derived from the layout).
 * - behind a floor exhibit (seen from the door), peeking out on one side
 * - inside a room, behind the front wall right beside the door, peeking into the doorway (seen from the hallway)
 */
import { floorToWorld, mountBase, spaceDims } from "@/museum/geometry";
import type { Layout } from "@/museum/types";

/** Penguin billboard size (px ≈ cm). */
export const PENGU_W = 78;
export const PENGU_H = 90;

export interface HideSpot {
  id: string;
  spaceId: string;
  x: number;
  z: number;
}

export function hidingSpots(layout: Layout): HideSpot[] {
  const spots: HideSpot[] = [];
  const half = PENGU_W / 2;
  for (const room of layout.rooms) {
    const { w, d } = spaceDims(layout, room);

    // Behind floor exhibits that are tall enough, part of him sticking out on one side.
    // Squeezed against a wall there may be no room behind or beside: those spots are skipped.
    const PEEK = 28; // px of penguin visible past the exhibit's edge
    for (const o of room.objects) {
      if (o.surface !== "floor") continue;
      const base = mountBase(o.mount ?? "table", o.w);
      if (base.h + o.h < PENGU_H * 0.7) continue;
      const width = Math.max(base.w, o.w);
      const depth = Math.max(base.d, 40);
      const behind = o.y - depth / 2 - 30; // just behind the back face
      const y = behind >= 30 ? behind : o.y - depth / 4; // no room behind: tucked along its side
      for (const [k, sign] of [["l", -1], ["r", 1]] as const) {
        const x = o.x + sign * (width / 2 - half + PEEK);
        if (x - half < 0 || x + half > w) continue;
        const p = floorToWorld(layout, room, x, Math.min(y, d - 30));
        spots.push({ id: `${room.id}:${o.id}:${k}`, spaceId: room.id, ...p });
      }
    }

    // Inside the room, behind the wall right beside the door, part of him showing in the doorway.
    const along = layout.door.w / 2 + half - PEEK;
    for (const [k, sign] of [["l", -1], ["r", 1]] as const) {
      const p = floorToWorld(layout, room, w / 2 + sign * along, d - 35);
      spots.push({ id: `${room.id}:door:${k}`, spaceId: room.id, ...p });
    }
  }
  return spots;
}
