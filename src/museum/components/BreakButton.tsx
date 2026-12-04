"use client";
import { useEffect, useRef } from "react";
import { allStickerIds } from "@/data/rewards";
import { useAssistantStore } from "@/store/assistantStore";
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

  // Announce the unlock when the last sticker goes in (not on page load); drop the bat if the collection is reset.
  const was = useRef(unlocked);
  useEffect(() => {
    if (unlocked && !was.current) {
      useAssistantStore.getState().say({
        text: "You found every sticker! Smash mode unlocked: grab the bat at the top right.",
        pose: "showing",
        mood: "surprised",
      });
    }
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
