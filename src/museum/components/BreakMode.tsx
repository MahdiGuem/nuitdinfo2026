"use client";
import { useEffect, useRef } from "react";
import { shake, crumble, shatter } from "@/break/shatter";
import { sfx } from "@/break/sfx";
import { useAssistantStore, type Mood } from "@/store/assistantStore";
import { CRACKED, MOUNT_SMASHED, SMASHED, useBreakStore } from "@/store/breakStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { useViewStore } from "@/store/viewStore";
import { handGesture } from "./Hands";
import type { MuseumObject } from "../types";

/** Bat icon for the break-mode button. */
export const BAT_SPRITE = "/bat/bat.svg";

/** The guide's reactions, by number of objects smashed. */
const REACTIONS: Record<number, [string, Mood]> = {
  1: ["Hey! That was a priceless artifact!", "surprised"],
  3: ["Please… these are one of a kind!", "angry"],
  6: ["I'll just… look the other way.", "sad"],
  10: ["There goes the museum's budget.", "dizzy"],
};

/**
 * Break mode: the right hand holds a bat (see Hands.tsx), and every click in the 3D view is a swing.
 * Museum objects crack, then shatter, then (floor objects) their table/pedestal crumbles.
 * Walls, floor, stickers etc. can't be broken; the penguin statue is protected by a barrier.
 * Clicks are intercepted before the normal handlers (hold-to-inspect, stickers, penguin…).
 */
export function BreakMode() {
  const active = useBreakStore((s) => s.active);
  const barrierSaid = useRef(0);

  useEffect(() => {
    if (!active) return;
    useViewStore.getState().unfocus();
    useAssistantStore.getState().setOrbs(false);
    const overStage = (e: Event) => !!(e.target as HTMLElement)?.closest?.(".stage");

    const onDown = (e: PointerEvent) => {
      if (!overStage(e) || e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      handGesture("swing");
      hit(e.target as HTMLElement, barrierSaid);
    };
    // Swallow the click that follows too (stickers, penguin…).
    const onClick = (e: MouseEvent) => {
      if (overStage(e)) e.stopPropagation();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && useBreakStore.getState().setActive(false);

    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [active]);

  return null;
}

function hit(target: HTMLElement, barrierSaid: { current: number }) {
  const holder = target.closest<HTMLElement>("[data-item]");
  const layout = useLayoutStore.getState().layout;
  const found = holder?.dataset.item ? findItem(layout, holder.dataset.item) : undefined;
  if (!holder || !found || found.kind !== "object") return sfx.swing();

  const obj = found.item as MuseumObject;
  const stage = document.querySelector<HTMLElement>(".stage");
  const art = obj.surface === "floor" ? holder.querySelector<HTMLElement>(".artwork:not(.debris)") : holder;

  // The penguin is protected by a barrier.
  if (obj.game) {
    sfx.barrier();
    if (art) {
      art.classList.remove("is-shielded");
      void art.offsetWidth; // restart the animation
      art.classList.add("is-shielded");
    }
    if (Date.now() - barrierSaid.current > 5000) {
      barrierSaid.current = Date.now();
      useAssistantStore.getState().say({ text: "Nope! The penguin is protected by a barrier.", pose: "showing", mood: "happy" });
    }
    return;
  }

  const store = useBreakStore.getState();
  const level = store.damage[obj.id] ?? 0;

  if (level < CRACKED && art) {
    sfx.crack();
    const base = art.style.transform;
    art.animate([{ transform: base }, { transform: `${base} rotateZ(4deg)` }, { transform: `${base} rotateZ(-3deg)` }, { transform: base }], 250);
    if (stage) shake(stage, 3);
    return store.damageTo(obj.id, CRACKED);
  }

  if (level < SMASHED && art) {
    sfx.smash();
    shatter(art); // clones the pieces before React removes the original
    if (stage) shake(stage, 8);
    store.damageTo(obj.id, SMASHED);
    const line = REACTIONS[useBreakStore.getState().smashed];
    if (line) useAssistantStore.getState().say({ text: line[0], mood: line[1] });
    return;
  }

  const box = holder.querySelector<HTMLElement>(".box3d:not(.debris)");
  if (obj.surface === "floor" && level < MOUNT_SMASHED && box) {
    sfx.thud();
    crumble(box, holder);
    if (stage) shake(stage, 10);
    return store.damageTo(obj.id, MOUNT_SMASHED);
  }

  sfx.swing();
}
