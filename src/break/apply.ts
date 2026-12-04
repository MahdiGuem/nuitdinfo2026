/**
 * Shared exhibit-hit pipeline. Used by player swings (BreakMode) and by the MCP
 * bridge, so breaking an exhibit looks/sounds identical whoever triggers it.
 * No files, no network; only breakStore + the existing shatter/sfx + guide.
 */
import { findItem, useLayoutStore } from "@/store/layoutStore";
import type { MuseumObject } from "@/museum/types";
import { useAssistantStore, type Mood } from "@/store/assistantStore";
import { CRACKED, MOUNT_SMASHED, SMASHED, useBreakStore } from "@/store/breakStore";
import { sfx } from "./sfx";
import { isProtected, protectedLine } from "./targets";
import { shake, crumble, shatter } from "./shatter";

/** The guide's reactions, by number of objects smashed. */
const REACTIONS: Record<number, [string, Mood]> = {
  1: ["Hey! That was a priceless artifact!", "surprised"],
  3: ["Please… these are one of a kind!", "angry"],
  6: ["I'll just… look the other way.", "sad"],
  10: ["There goes the museum's budget.", "dizzy"],
};

export type BreakResult =
  | { ok: true; kind: "cracked" | "smashed" | "mount" }
  | { ok: false; kind: "barrier" | "none" };

function holderFor(objectId: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>("[data-item]")) {
    if (el.dataset.item === objectId) return el;
  }
  return null;
}

export function applyBreak(objectId: string, barrierSaid: { current: number } = { current: 0 }): BreakResult {
  const layout = useLayoutStore.getState().layout;
  const found = findItem(layout, objectId);
  const holder = holderFor(objectId);
  if (!holder || !found || found.kind !== "object") {
    sfx.swing();
    return { ok: false, kind: "none" };
  }

  const obj = found.item as MuseumObject;
  const stage = document.querySelector<HTMLElement>(".stage");
  const art = obj.surface === "floor" ? holder.querySelector<HTMLElement>(".artwork:not(.debris)") : holder;

  // The penguin and the Decathlon products are protected by a barrier.
  if (isProtected(obj)) {
    sfx.barrier();
    if (art) {
      art.classList.remove("is-shielded");
      void art.offsetWidth; // restart the animation
      art.classList.add("is-shielded");
    }
    if (Date.now() - barrierSaid.current > 5000) {
      barrierSaid.current = Date.now();
      useAssistantStore.getState().say({ text: protectedLine(obj), pose: "showing", mood: obj.product ? "sad" : "happy" });
    }
    return { ok: false, kind: "barrier" };
  }

  const store = useBreakStore.getState();
  const level = store.damage[obj.id] ?? 0;

  if (level < CRACKED && art) {
    sfx.crack();
    const base = art.style.transform;
    art.animate([{ transform: base }, { transform: `${base} rotateZ(4deg)` }, { transform: `${base} rotateZ(-3deg)` }, { transform: base }], 250);
    if (stage) shake(stage, 3);
    store.damageTo(obj.id, CRACKED);
    return { ok: true, kind: "cracked" };
  }

  if (level < SMASHED && art) {
    sfx.smash();
    shatter(art); // clones the pieces before React removes the original
    if (stage) shake(stage, 8);
    store.damageTo(obj.id, SMASHED);
    const line = REACTIONS[useBreakStore.getState().smashed];
    if (line) useAssistantStore.getState().say({ text: line[0], mood: line[1] });
    return { ok: true, kind: "smashed" };
  }

  const box = holder.querySelector<HTMLElement>(".box3d:not(.debris)");
  if (obj.surface === "floor" && level < MOUNT_SMASHED && box) {
    sfx.thud();
    crumble(box, holder);
    if (stage) shake(stage, 10);
    store.damageTo(obj.id, MOUNT_SMASHED);
    return { ok: true, kind: "mount" };
  }

  sfx.swing();
  return { ok: false, kind: "none" };
}
