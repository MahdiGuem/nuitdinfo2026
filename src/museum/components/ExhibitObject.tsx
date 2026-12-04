"use client";
import type { CSSProperties, PointerEvent } from "react";
import { getExhibit } from "@/data/exhibits";
import { useEditorStore } from "@/store/editorStore";
import { useViewStore } from "@/store/viewStore";
import { closeUpShift } from "@/store/assistantStore";
import { usePenguinStore } from "@/store/penguinStore";
import { CRACKED, MOUNT_SMASHED, SMASHED, useBreakStore } from "@/store/breakStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { PERSPECTIVE } from "../camera";
import { focusFor } from "../focus";
import { floorToWorld, mountBase } from "../geometry";
import { beginHold } from "../hold";
import type { MuseumObject } from "../types";
import { Box } from "./Box";
import { BikeArt, SocksArt } from "./decathlon/SocksArt";
import { presentProduct } from "@/decathlon/cinematic";

interface Props {
  obj: MuseumObject;
  hidesSticker: boolean;
  accent: string;
}

function Artwork({ obj, accent }: { obj: MuseumObject; accent: string }) {
  const ex = getExhibit(obj.exhibit);
  if (obj.product === "socks") return <SocksArt className="artwork__img" />;
  if (obj.product === "bike") return <BikeArt alt="GRVL AF gravel bike" />;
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
  // Mini-game objects (the penguin) leave their spot while their game runs.
  const away = usePenguinStore((s) => obj.game === "penguin" && s.phase !== "off") && !editing;
  // Break mode damage (ignored in the editor).
  const damage = useBreakStore((s) => (editing ? 0 : (s.damage[obj.id] ?? 0)));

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
        if (obj.product) return presentProduct(obj.product);
        if (found) useViewStore.getState().focusOn(obj.id, focusFor(layout, found.space, obj, PERSPECTIVE, closeUpShift()));
      },
      // Tap: start the object's mini-game, or turn it aside if something is hidden behind it.
      () => {
        if (obj.game === "penguin") return startPenguinFrom(obj);
        if (obj.product) return presentProduct(obj.product);
        if (hidesSticker) useViewStore.getState().toggleLift(obj.id);
      },
    );
  };

  const cls = `item artwork ${selected ? "is-selected" : ""} ${hidesSticker && !editing ? "hides-sticker" : ""} ${damage === CRACKED ? "is-cracked" : ""}`;

  if (obj.surface !== "floor") {
    const style: CSSProperties = {
      left: obj.x - obj.w / 2,
      top: obj.y - obj.h / 2,
      width: obj.w,
      height: obj.h,
      transform: `translateZ(4px) rotateZ(${obj.rot ?? 0}deg) ${lifted && !editing ? "rotateY(-75deg)" : ""}`,
    };
    if (away || damage >= SMASHED) return null;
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
      {damage < MOUNT_SMASHED && <Box w={base.w} d={base.d} h={base.h} top="#d9d2c4" side="#9b9283" className={selected ? "is-selected" : ""} />}
      {!away && damage < SMASHED && (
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
      )}
    </div>
  );
}

/** The penguin jumps off his stand: the chase starts from where the exhibit stands. */
function startPenguinFrom(obj: MuseumObject) {
  const st = usePenguinStore.getState();
  if (st.phase !== "off") return;
  const layout = useLayoutStore.getState().layout;
  const found = findItem(layout, obj.id);
  if (!found) return st.start();
  const at = obj.surface === "floor" ? floorToWorld(layout, found.space, obj.x, obj.y) : null;
  st.start(at ? { ...at, spaceId: found.space.id } : undefined);
}
