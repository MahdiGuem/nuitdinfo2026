"use client";
import type { CSSProperties, PointerEvent } from "react";
import { getExhibit } from "@/data/exhibits";
import { useEditorStore } from "@/store/editorStore";
import { useViewStore } from "@/store/viewStore";
import type { Mount, MuseumObject } from "../types";
import { Box } from "./Box";

interface Props {
  obj: MuseumObject;
  hidesSticker: boolean;
  accent: string;
}

/** Base dimensions for floor mounts, derived from the artifact size. */
export function mountBase(mount: Mount, w: number): { w: number; d: number; h: number } | null {
  switch (mount) {
    case "table":
      return { w: Math.max(w + 60, 180), d: 110, h: 85 };
    case "pedestal":
      return { w: w + 30, d: w + 30, h: 105 };
    case "stand":
      return { w: w + 20, d: 60, h: 8 };
  }
}

function Artwork({ obj, accent }: { obj: MuseumObject; accent: string }) {
  const ex = getExhibit(obj.exhibit);
  if (obj.asset) return <img className="artwork__img" src={obj.asset} alt={ex?.title ?? obj.exhibit} draggable={false} />;
  return (
    <div className="artwork__placeholder" style={{ "--accent": accent } as CSSProperties}>
      <span className="artwork__year">{ex?.year ?? "????"}</span>
      <span className="artwork__title">{ex?.title ?? obj.exhibit}</span>
    </div>
  );
}

export function ExhibitObject({ obj, hidesSticker, accent }: Props) {
  const editing = useEditorStore((s) => s.enabled);
  const selected = useEditorStore((s) => s.selectedId === obj.id);
  const lifted = useViewStore((s) => !!s.lifted[obj.id]);

  const onPointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    if (editing) {
      if (useEditorStore.getState().tool === "select") useEditorStore.getState().startDrag(obj.id);
      return;
    }
    const view = useViewStore.getState();
    if (view.moving) return;
    if (hidesSticker) view.toggleLift(obj.id);
    view.inspect(obj.id);
  };

  const cls = `item artwork ${selected ? "is-selected" : ""} ${hidesSticker && !editing ? "hides-sticker" : ""}`;

  if (obj.surface !== "floor") {
    const style: CSSProperties = {
      left: obj.x - obj.w / 2,
      top: obj.y - obj.h / 2,
      width: obj.w,
      height: obj.h,
      transform: `translateZ(4px) rotateZ(${obj.rot ?? 0}deg) ${lifted && !editing ? "rotateX(72deg)" : ""}`,
    };
    return (
      <div className={`${cls} artwork--wall`} style={style} onPointerDown={onPointerDown} data-item={obj.id}>
        <Artwork obj={obj} accent={accent} />
      </div>
    );
  }

  const base = mountBase(obj.mount ?? "table", obj.w)!;
  return (
    <div
      className="floor-assembly"
      style={{ left: obj.x, top: obj.y, transform: `rotateZ(${-(obj.rot ?? 0)}deg)` }}
      data-item={obj.id}
    >
      <Box w={base.w} d={base.d} h={base.h} top="#d9d2c4" side="#9b9283" className={selected ? "is-selected" : ""} />
      <div
        className={`${cls} artwork--upright`}
        style={{
          width: obj.w,
          height: obj.h,
          left: -obj.w / 2,
          top: -obj.h,
          transform: `translateZ(${base.h}px) rotateX(-90deg)`,
        }}
        onPointerDown={onPointerDown}
      >
        <Artwork obj={obj} accent={accent} />
      </div>
    </div>
  );
}
