/**
 * Pure geometry helpers: where spaces sit in the world and how their
 * surfaces are oriented. No React in here.
 *
 * World frame (CSS): x → right, y → DOWN, z → toward the viewer.
 * The floor is y = 0. The hallway starts at z = 0 and runs toward -z.
 *
 * Space-local frame: the space's entrance is at z = 0 (center x = 0),
 * the space extends toward -z by its depth `d`, width `w` along x.
 */
import { isRoom, type Layout, type Mount, type SpaceDef, type SurfaceId, type WallSurfaceId } from "./types";

export interface Dims {
  w: number;
  d: number;
  h: number;
}

export interface Pose {
  x: number;
  z: number;
  /** deg, CSS rotateY convention: rotateY(yaw) maps local -z (forward) to the facing direction. */
  yaw: number;
}

export interface Opening {
  /** Center along the surface. */
  x: number;
  w: number;
  h: number;
  /** Sign shown above the opening (name of the space it leads to). */
  label?: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const WALLS: WallSurfaceId[] = ["back", "front", "left", "right"];
export const SURFACES: SurfaceId[] = [...WALLS, "floor"];

export function spaceDims(layout: Layout, space: SpaceDef): Dims {
  if (isRoom(space)) return space.size;
  return { w: space.width, d: space.slots * space.slotWidth, h: space.height };
}

export function surfaceSize(dims: Dims, s: SurfaceId): { width: number; height: number } {
  switch (s) {
    case "back":
    case "front":
      return { width: dims.w, height: dims.h };
    case "left":
    case "right":
      return { width: dims.d, height: dims.h };
    case "floor":
      return { width: dims.w, height: dims.d };
  }
}

/** Transform of a surface element (transform-origin: 0 0) inside its space. */
export function surfaceTransform(dims: Dims, s: SurfaceId | "ceiling"): string {
  const { w, d, h } = dims;
  switch (s) {
    case "back":
      return `translate3d(${-w / 2}px, ${-h}px, ${-d}px)`;
    case "front":
      return `translate3d(${w / 2}px, ${-h}px, 0px) rotateY(180deg)`;
    case "left":
      return `translate3d(${-w / 2}px, ${-h}px, 0px) rotateY(90deg)`;
    case "right":
      return `translate3d(${w / 2}px, ${-h}px, ${-d}px) rotateY(-90deg)`;
    case "floor":
      return `translate3d(${-w / 2}px, 0px, ${-d}px) rotateX(90deg)`;
    case "ceiling":
      return `translate3d(${-w / 2}px, ${-h}px, 0px) rotateX(-90deg)`;
  }
}

/** Where a space sits in the world. */
export function spacePose(layout: Layout, space: SpaceDef): Pose {
  if (!isRoom(space)) return { x: 0, z: 0, yaw: 0 };
  const { width, slotWidth } = layout.hallway;
  const z = -(space.slot * slotWidth + slotWidth / 2);
  return space.side === "left"
    ? { x: -width / 2, z, yaw: 90 }
    : { x: width / 2, z, yaw: -90 };
}

export function poseTransform(p: Pose): string {
  return `translate3d(${p.x}px, 0px, ${p.z}px) rotateY(${p.yaw}deg)`;
}

export function localToWorld(pose: Pose, lx: number, lz: number): { x: number; z: number } {
  const a = (pose.yaw * Math.PI) / 180;
  return {
    x: pose.x + lx * Math.cos(a) + lz * Math.sin(a),
    z: pose.z - lx * Math.sin(a) + lz * Math.cos(a),
  };
}

/** Floor surface coords → world. */
export function floorToWorld(layout: Layout, space: SpaceDef, fx: number, fy: number) {
  const dims = spaceDims(layout, space);
  return localToWorld(spacePose(layout, space), fx - dims.w / 2, fy - dims.d);
}

/** Door openings cut into each surface of a space. */
export function spaceOpenings(layout: Layout, space: SpaceDef): Partial<Record<SurfaceId, Opening[]>> {
  const door = layout.door;
  if (isRoom(space)) {
    return { front: [{ x: space.size.w / 2, w: door.w, h: door.h, label: layout.hallway.name }] };
  }
  const S = space.slotWidth;
  const L = space.slots * S;
  const left: Opening[] = [];
  const right: Opening[] = [];
  for (const r of layout.rooms) {
    const c = r.slot * S + S / 2;
    // Left wall runs from the hallway start (z=0) forward; right wall runs from the far end back.
    if (r.side === "left") left.push({ x: c, w: door.w, h: door.h, label: r.name });
    else right.push({ x: L - c, w: door.w, h: door.h, label: r.name });
  }
  return { left, right };
}

/** Split a wall into solid rectangles around bottom-anchored openings. */
export function wallPieces(width: number, height: number, openings: Opening[] = []): Rect[] {
  const sorted = [...openings].sort((a, b) => a.x - b.x);
  const rects: Rect[] = [];
  let cursor = 0;
  for (const o of sorted) {
    const l = o.x - o.w / 2;
    const r = o.x + o.w / 2;
    if (l > cursor) rects.push({ x: cursor, y: 0, w: l - cursor, h: height });
    rects.push({ x: l, y: 0, w: o.w, h: height - o.h }); // lintel
    cursor = r;
  }
  if (cursor < width) rects.push({ x: cursor, y: 0, w: width - cursor, h: height });
  return rects;
}

export function allSpaces(layout: Layout): SpaceDef[] {
  const secret = (layout.secretRooms ?? []).filter((r) => !layout.rooms.includes(r));
  return [layout.hallway, ...layout.rooms, ...secret];
}

/**
 * The layout the visitor walks through: secret rooms whose sticker is collected (or all of them, for the editor)
 * join the regular rooms, and the hallway grows to reach them.
 */
export function playLayout(layout: Layout, unlocked: (stickerId: string) => boolean): Layout {
  const open = (layout.secretRooms ?? []).filter((r) => !r.unlockedBy || unlocked(r.unlockedBy));
  if (!open.length) return layout;
  const slots = Math.max(layout.hallway.slots, ...open.map((r) => r.slot + 1));
  return { ...layout, hallway: { ...layout.hallway, slots }, rooms: [...layout.rooms, ...open] };
}

/** Shortest signed angle difference (deg) in [-180, 180). */
export function angleDelta(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** Facing (deg) to look from a to b. */
export function yawTowards(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return (Math.atan2(-(b.x - a.x), -(b.z - a.z)) * 180) / Math.PI;
}

/** Base dimensions for floor mounts, derived from the artifact width. */
export function mountBase(mount: Mount, w: number): { w: number; d: number; h: number } {
  switch (mount) {
    case "table":
      return { w: Math.max(w + 60, 180), d: 110, h: 85 };
    case "pedestal":
      return { w: w + 30, d: w + 30, h: 105 };
    case "stand":
      return { w: w + 20, d: 60, h: 8 };
  }
}
