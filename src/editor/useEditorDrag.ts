"use client";
import { useEffect } from "react";
import { pointOnSurface } from "@/museum/components/Surface";
import { useEditorStore } from "@/store/editorStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";

/**
 * Drag-to-move for the editor. While dragging, items ignore the pointer (CSS: .is-dragging .item),
 * so the pointer lands on the surface piece underneath and we read local coords from it.
 * Objects stay on their kind of surface (wall ↔ wall, floor ↔ floor); stickers go anywhere.
 */
export function useEditorDrag() {
  useEffect(() => {
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      const id = useEditorStore.getState().draggingId;
      if (!id) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const p = pointOnSurface(e);
        if (!p) return;
        const store = useLayoutStore.getState();
        const found = findItem(store.layout, id);
        if (!found) return;
        if (found.kind === "object" && (found.item.surface === "floor") !== (p.surface === "floor")) return;
        store.moveItem(id, p.spaceId, p.surface, p.x, p.y);
      });
    };
    const onUp = () => useEditorStore.getState().draggingId && useEditorStore.getState().endDrag();
    const onKey = (e: KeyboardEvent) => {
      const ed = useEditorStore.getState();
      if (!ed.enabled || !ed.selectedId) return;
      if ((e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        useLayoutStore.getState().removeItem(ed.selectedId);
        ed.select(null);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}
