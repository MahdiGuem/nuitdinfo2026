"use client";
import { useBreakStore } from "@/store/breakStore";
import { BAT_SPRITE } from "./BreakMode";

/** Toggles break mode (bat). Esc also leaves it. */
export function BreakButton() {
  const active = useBreakStore((s) => s.active);
  return (
    <button
      className={`tool-btn ${active ? "is-active" : ""}`}
      onClick={() => useBreakStore.getState().setActive(!active)}
      aria-pressed={active}
      aria-label={active ? "Put the bat away" : "Break mode"}
      title={active ? "Put the bat away (Esc)" : "Break mode"}
    >
      <img src={BAT_SPRITE} alt="" draggable={false} />
    </button>
  );
}
