/**
 * Direct control hook + live position for the penguin game. The running Game
 * registers a catch hook and keeps `position` fresh (non-reactive, updated each
 * frame), so external drivers (e.g. the MCP bridge) can reveal + catch him
 * without relying on a DOM click — break mode would otherwise swallow it.
 */
export type CatchHook = () => boolean;
export interface PenguinPosition { x: number; z: number; spaceId: string }

let hook: CatchHook | null = null;
let position: PenguinPosition | null = null;

export function registerCatchHook(next: CatchHook | null): void {
  hook = next;
}

/** Returns true when the penguin was actually caught this time. */
export function catchPenguin(): boolean {
  return hook?.() ?? false;
}

/** Called by the game loop each frame; cheap, not React state. */
export function setPenguinPosition(next: PenguinPosition | null): void {
  position = next;
}

export function penguinPosition(): PenguinPosition | null {
  return position;
}
