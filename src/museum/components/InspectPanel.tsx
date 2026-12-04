"use client";
import type { MouseEvent } from "react";
import { getExhibit } from "@/data/exhibits";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { useViewStore } from "@/store/viewStore";
import type { MuseumObject } from "../types";

/**
 * Exhibit details card, shown while the camera is close-up on an exhibit.
 * Clicking it (outside its controls) walks back, like clicking anywhere else.
 * Hook point for later challenges: adaptive descriptions (Caméléon), the mascot, "ask the AI", snapshots.
 */
export function InspectPanel() {
  const id = useViewStore((s) => s.inspectedId);
  const focused = useViewStore((s) => s.focus !== null);
  const layout = useLayoutStore((s) => s.layout);
  if (!id || !focused) return null;
  const found = findItem(layout, id);
  if (!found || found.kind !== "object" || (found.item as MuseumObject).product) return null; // products have their own panel
  const ex = getExhibit((found.item as MuseumObject).exhibit);

  const onClick = (e: MouseEvent) => {
    // Future interactive content (buttons, inputs, links) shouldn't close the card.
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) return;
    useViewStore.getState().unfocus();
  };

  return (
    <aside className="inspect" key={id} onClick={onClick}>
      <button className="inspect__close" onClick={() => useViewStore.getState().unfocus()} aria-label="Close">
        ×
      </button>
      <span className="inspect__year">{ex?.year}</span>
      <h2>{ex?.title ?? "Unknown exhibit"}</h2>
      <p className="inspect__tagline">{ex?.tagline}</p>
      <p>{ex?.description}</p>
    </aside>
  );
}
