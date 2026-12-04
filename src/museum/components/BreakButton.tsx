"use client";
import { useEffect, useRef } from "react";
import { allStickerIds } from "@/data/rewards";
import { playEnding } from "@/story/story";
import { useBreakStore } from "@/store/breakStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useLayoutStore } from "@/store/layoutStore";
import { BAT_SPRITE } from "./BreakMode";

/** Toggles break mode (bat). Unlocked by collecting every sticker. Esc also leaves it. */
export function BreakButton() {
  const active = useBreakStore((s) => s.active);
  const layout = useLayoutStore((s) => s.layout);
  const collected = useCollectionStore((s) => s.stickers);
  const unlocked = allStickerIds(layout).every((id) => collected.includes(id));

  // Tell the ending when the last sticker goes in (not on page load); drop the bat if the collection is reset.
  const was = useRef(unlocked);
  useEffect(() => {
    // The last sticker: she remembers why she is here (story ending), then the bat appears.
    if (unlocked && !was.current) void playEnding();
    if (!unlocked && useBreakStore.getState().active) useBreakStore.getState().setActive(false);
    was.current = unlocked;
  }, [unlocked]);

  if (!unlocked) return null;
  return (
    <button
      className={`tool-btn ${active ? "is-active" : ""}`}
      onClick={() => useBreakStore.getState().setActive(!active)}
      aria-pressed={active}
      aria-label={active ? "Put the bat away" : "Smash mode"}
      title={active ? "Put the bat away (Esc)" : "Smash mode"}
    >
      <img src={BAT_SPRITE} alt="" draggable={false} />
    </button>
  );
}
