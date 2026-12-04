/**
 * Which exhibits the bat can destroy. Protected: the penguin (mini-game, behind a barrier) and the Decathlon
 * products (the guide's own memories, not the Curator's). Pure: no React, no DOM.
 */
import { allSpaces } from "@/museum/geometry";
import { SMASHED, useBreakStore } from "@/store/breakStore";
import type { Layout, MuseumObject } from "@/museum/types";

export const isProtected = (obj: Pick<MuseumObject, "game" | "product">) => Boolean(obj.game || obj.product);

/** Why a protected object can't be broken, in the guide's words. */
export const protectedLine = (obj: Pick<MuseumObject, "game" | "product">) =>
  obj.product ? "Not those. They're my memories, not the Curator's." : "Nope! The penguin is protected by a barrier.";

/** Every memory the visitor has to destroy for the ending (the destroy count). */
export function destroyableIds(layout: Layout): string[] {
  return allSpaces(layout)
    .flatMap((space) => space.objects)
    .filter((obj) => !isProtected(obj))
    .map((obj) => obj.id);
}

/** Smashed with the bat: the guide no longer shows or suggests it. */
export const isBroken = (id: string) => (useBreakStore.getState().damage[id] ?? 0) >= SMASHED;

/** Every destroyable memory is smashed (the penguin and the Decathlon products don't count). */
export function allDestroyed(layout: Layout): boolean {
  const ids = destroyableIds(layout);
  return ids.length > 0 && ids.every(isBroken);
}
