"use client";
import { useState, type PointerEvent } from "react";
import { useBookStore } from "@/store/bookStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useEditorStore } from "@/store/editorStore";
import { useViewStore } from "@/store/viewStore";
import type { Sticker } from "../types";

export function StickerView({ sticker }: { sticker: Sticker }) {
  const editing = useEditorStore((s) => s.enabled);
  const selected = useEditorStore((s) => s.selectedId === sticker.id);
  const collected = useCollectionStore((s) => s.stickers.includes(sticker.id));
  const [leaving, setLeaving] = useState(false);

  if (collected && !editing) return null;

  const onPointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    if (editing) {
      if (useEditorStore.getState().tool === "select") useEditorStore.getState().startDrag(sticker.id);
      return;
    }
    if (leaving || useViewStore.getState().moving) return;
    setLeaving(true);
    setTimeout(() => {
      useCollectionStore.getState().collect(sticker.id);
      useBookStore.getState().show(sticker.id); // open the book and stick it in
    }, 550);
  };

  const { size } = sticker;
  return (
    <div
      className={`item sticker ${leaving ? "is-leaving" : ""} ${selected ? "is-selected" : ""} ${collected ? "is-collected" : ""}`}
      data-item={sticker.id}
      style={{
        left: sticker.x - size / 2,
        top: sticker.y - size / 2,
        width: size,
        height: size,
        transform: `translateZ(${leaving ? 120 : 1.5}px) rotateZ(${sticker.rot ?? 0}deg) scale(${leaving ? 1.4 : 1})`,
      }}
      onPointerDown={onPointerDown}
    >
      <img src={sticker.asset} alt="" draggable={false} />
    </div>
  );
}
