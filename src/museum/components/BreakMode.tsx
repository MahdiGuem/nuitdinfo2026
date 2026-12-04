"use client";
import { useEffect, useRef } from "react";
import { applyBreak } from "@/break/apply";
import { useAssistantStore } from "@/store/assistantStore";
import { useBreakStore } from "@/store/breakStore";
import { useViewStore } from "@/store/viewStore";
import { handGesture } from "./Hands";

/** Bat icon for the break-mode button. */
export const BAT_SPRITE = "/bat/bat.svg";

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
      const holder = (e.target as HTMLElement)?.closest?.("[data-item]");
      const id = holder instanceof HTMLElement ? holder.dataset.item : undefined;
      applyBreak(id ?? "", barrierSaid);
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
