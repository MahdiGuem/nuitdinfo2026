/**
 * Navigation graph, derived from the layout (nothing to hand-author):
 *  - one node per hallway slot, linked to its neighbours
 *  - one node per room viewpoint (default: one near the door), linked to the hallway slot
 */
import { floorToWorld, spacePose } from "./geometry";
import type { Layout } from "./types";

export interface NavNode {
  id: string;
  spaceId: string;
  label: string;
  x: number;
  z: number;
  /** Default facing when arriving here without a travel direction. */
  yaw: number;
  links: string[];
}

export type NavGraph = Record<string, NavNode>;

export const hallNodeId = (slot: number) => `hall-${slot}`;

export function buildNavGraph(layout: Layout): NavGraph {
  const g: NavGraph = {};
  const { hallway } = layout;
  const link = (a: string, b: string) => {
    if (!g[a].links.includes(b)) g[a].links.push(b);
    if (!g[b].links.includes(a)) g[b].links.push(a);
  };

  for (let i = 0; i < hallway.slots; i++) {
    g[hallNodeId(i)] = {
      id: hallNodeId(i),
      spaceId: hallway.id,
      label: hallway.name,
      x: 0,
      z: -(i * hallway.slotWidth + hallway.slotWidth / 2),
      yaw: 0,
      links: [],
    };
    if (i > 0) link(hallNodeId(i - 1), hallNodeId(i));
  }

  for (const room of layout.rooms) {
    const pose = spacePose(layout, room);
    const vps = room.viewpoints?.length ? room.viewpoints : [{ x: room.size.w / 2, y: room.size.d - 90 }];
    const ids = vps.map((vp, k) => {
      const id = `${room.id}-${k}`;
      const p = floorToWorld(layout, room, vp.x, vp.y);
      g[id] = { id, spaceId: room.id, label: room.name, x: p.x, z: p.z, yaw: pose.yaw + (vp.yaw ?? 0), links: [] };
      return id;
    });
    if (g[hallNodeId(room.slot)]) link(ids[0], hallNodeId(room.slot));
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) link(ids[a], ids[b]);
  }
  return g;
}

export const START_NODE = hallNodeId(0);
