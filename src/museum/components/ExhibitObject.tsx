"use client";
import type { CSSProperties, PointerEvent } from "react";
import { getExhibit } from "@/data/exhibits";
import { useEditorStore } from "@/store/editorStore";
import { useViewStore } from "@/store/viewStore";
import { closeUpShift } from "@/store/assistantStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { PERSPECTIVE } from "../camera";
import { focusFor } from "../focus";
import { mountBase } from "../geometry";
import { beginHold } from "../hold";
import type { MuseumObject } from "../types";
import { Box } from "./Box";

interface Props {
  obj: MuseumObject;
  hidesSticker: boolean;
  accent: string;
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
    if (view.moving || view.focus) return;
    beginHold(
      e,
      // Hold: walk up to the exhibit and open its details card.
      () => {
        const layout = useLayoutStore.getState().layout;
        const found = findItem(layout, obj.id);
        if (found) useViewStore.getState().focusOn(obj.id, focusFor(layout, found.space, obj, PERSPECTIVE, closeUpShift()));
      },
      // Tap: turn the object aside if something is hidden behind it.
      () => hidesSticker && useViewStore.getState().toggleLift(obj.id),
    );
  };

  const cls = `item artwork ${selected ? "is-selected" : ""} ${hidesSticker && !editing ? "hides-sticker" : ""}`;

  if (obj.surface !== "floor") {
    const style: CSSProperties = {
      left: obj.x - obj.w / 2,
      top: obj.y - obj.h / 2,
      width: obj.w,
      height: obj.h,
      transform: `translateZ(4px) rotateZ(${obj.rot ?? 0}deg) ${lifted && !editing ? "rotateY(-75deg)" : ""}`,
    };
    return (
      <div className={`${cls} artwork--wall ${obj.asset && obj.frame === false ? "artwork--cutout" : ""}`} style={style} onPointerDown={onPointerDown} data-item={obj.id}>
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
