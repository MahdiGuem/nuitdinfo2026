"use client";
import { getExhibit } from "@/data/exhibits";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { useViewStore } from "@/store/viewStore";
import type { MuseumObject } from "../types";

/**
 * Exhibit details. Hook point for later challenges:
 * adaptive descriptions (Caméléon), the mascot, "ask the AI", snapshots.
 */
export function InspectPanel() {
  const id = useViewStore((s) => s.inspectedId);
  const layout = useLayoutStore((s) => s.layout);
  if (!id) return null;
  const found = findItem(layout, id);
  if (!found || found.kind !== "object") return null;
  const ex = getExhibit((found.item as MuseumObject).exhibit);

  return (
    <aside className="inspect">
      <button className="inspect__close" onClick={() => useViewStore.getState().inspect(null)} aria-label="Close">
        ×
      </button>
      <span className="inspect__year">{ex?.year}</span>
      <h2>{ex?.title ?? "Unknown exhibit"}</h2>
      <p className="inspect__tagline">{ex?.tagline}</p>
      <p>{ex?.description}</p>
    </aside>
  );
}
