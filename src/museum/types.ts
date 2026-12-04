/**
 * Museum layout schema.
 *
 * Units are CSS pixels; think of 1px ≈ 1cm (eye height is ~165px).
 * Every placement is LOCAL to a surface, never in world space, so rooms
 * can be moved / resized / reordered without re-placing their contents.
 *
 * Surface coordinates (x, y), origin = top-left of the surface as seen from inside the space:
 *   back / front / left / right walls : x → right, y → down (0 = ceiling, h = floor)
 *   floor                             : x → right (looking from the door), y → toward the door (0 = back wall, d = door)
 */

export type SurfaceId = "back" | "front" | "left" | "right" | "floor";
export type WallSurfaceId = Exclude<SurfaceId, "floor">;

/** How a floor object is presented. */
export type Mount = "table" | "pedestal" | "stand";

export interface Theme {
  wall?: string;
  wallTrim?: string;
  floor?: string;
  ceiling?: string;
  accent?: string;
}

/** An exhibit placed in a space. Content (title, text…) lives in data/exhibits, keyed by `exhibit`. */
export interface MuseumObject {
  id: string;
  exhibit: string;
  surface: SurfaceId;
  /** Center of the object on its surface. */
  x: number;
  y: number;
  /** Size of the artwork itself (on walls: the frame; on the floor: the upright artifact). */
  w: number;
  h: number;
  /** Floor objects only. Defaults to "table". */
  mount?: Mount;
  /** Floor objects: rotation around the vertical axis (deg). Wall objects: in-plane tilt (deg). */
  rot?: number;
  /** Image in /public (usually /objects/*.png). A styled placeholder is drawn when missing. */
  asset?: string;
  /**
   * Wall objects only: draw a picture frame around the image (default true).
   * Set false for cut-out PNGs (transparent background) so the object hangs on the wall by itself.
   */
  frame?: boolean;
  /** Tapping the object starts this mini-game (the object is hidden while it runs). */
  game?: "penguin";
  /** Decathlon product shown with its own art and hologram panel instead of an exhibit card. */
  product?: "socks" | "bike";
}

/** A collectible sticker. */
export interface Sticker {
  id: string;
  asset: string;
  /** Shown under the slot in the sticker book once collected (before: where it hides). */
  name?: string;
  surface: SurfaceId;
  x: number;
  y: number;
  size: number;
  rot?: number;
  /** id of a wall object on the same surface that hides this sticker until it is lifted. */
  behind?: string;
}

/** Extra standing points inside a room (floor coordinates). Default: one near the door. */
export interface Viewpoint {
  x: number;
  y: number;
  /** Facing, relative to "looking at the back wall" (deg, + = turn left). */
  yaw?: number;
}

interface SpaceBase {
  id: string;
  name: string;
  theme?: Theme;
  objects: MuseumObject[];
  stickers: Sticker[];
}

export interface HallwayDef extends SpaceBase {
  width: number;
  height: number;
  /** Length of one slot along the hallway. A room sits on each side of a slot. */
  slotWidth: number;
  slots: number;
}

export interface RoomDef extends SpaceBase {
  side: "left" | "right";
  slot: number;
  /** Inclusive year range this room covers. Exhibits belong in the room whose range holds their year. */
  years: [number, number];
  /** w = along the hallway (≤ slotWidth), d = depth away from the hallway, h = height. */
  size: { w: number; d: number; h: number };
  viewpoints?: Viewpoint[];
  /** Secret rooms only: the sticker id that reveals the room. */
  unlockedBy?: string;
}

export type SpaceDef = HallwayDef | RoomDef;

export interface Layout {
  version: 1;
  door: { w: number; h: number };
  hallway: HallwayDef;
  rooms: RoomDef[];
  /**
   * Rooms hidden until the visitor collects their `unlockedBy` sticker. They are left out of tours, MCP and the
   * sticker book; `playLayout` merges the unlocked ones into `rooms` (and stretches the hallway) for the scene.
   */
  secretRooms?: RoomDef[];
}

export const isRoom = (s: SpaceDef): s is RoomDef => "slot" in s;
