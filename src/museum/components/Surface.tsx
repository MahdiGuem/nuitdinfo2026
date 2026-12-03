"use client";
import type { PointerEvent, ReactNode } from "react";
import { useEditorStore } from "@/store/editorStore";
import { useLayoutStore } from "@/store/layoutStore";
import { surfaceSize, surfaceTransform, wallPieces, type Dims, type Opening } from "../geometry";
import type { SurfaceId, Theme } from "../types";
import { screenToElement } from "../unproject";

interface Props {
  spaceId: string;
  surface: SurfaceId;
  dims: Dims;
  theme: Required<Theme>;
  openings?: Opening[];
  children?: ReactNode;
}

/**
 * One face of a space. Its children are positioned in the surface's own 2D
 * pixel coordinates (left/top), which is exactly what the layout JSON stores.
 *
 * The solid parts are separate "piece" elements (so door openings stay open).
 * Each piece carries data-* attributes so the editor knows which space/surface
 * a pointer hit; the exact surface coordinates come from unproject.ts.
 */
export function Surface({ spaceId, surface, dims, theme, openings, children }: Props) {
  const { width, height } = surfaceSize(dims, surface);
  const isFloor = surface === "floor";
  const pieces = isFloor ? [{ x: 0, y: 0, w: width, h: height }] : wallPieces(width, height, openings);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const ed = useEditorStore.getState();
    if (!ed.enabled) return;
    if (ed.tool === "place-sticker") {
      const p = pointOnSurface(e.nativeEvent);
      if (!p) return;
      const id = useLayoutStore.getState().addSticker(p.spaceId, {
        asset: ed.stickerAsset,
        surface: p.surface,
        x: Math.round(p.x),
        y: Math.round(p.y),
        size: 80,
        rot: 0,
      });
      ed.select(id);
    } else {
      ed.select(null);
    }
  };

  return (
    <div
      className={`surface surface--${surface}`}
      style={{ width, height, transform: surfaceTransform(dims, surface) }}
    >
      {pieces.map((r, i) => (
        <div
          key={i}
          className={`piece ${isFloor ? "piece--floor" : "piece--wall"} ${!isFloor && r.y + r.h >= height ? "piece--grounded" : ""}`}
          data-space={spaceId}
          data-surface={surface}
          data-ox={r.x}
          data-oy={r.y}
          style={{
            left: r.x,
            top: r.y,
            width: r.w,
            height: r.h,
            backgroundColor: isFloor ? theme.floor : theme.wall,
            borderColor: theme.wallTrim,
          }}
          onPointerDown={onPointerDown}
        />
      ))}
      {openings?.map((o, i) => (
        <div
          key={`door-${i}`}
          className="door-frame"
          style={{ left: o.x - o.w / 2, top: height - o.h, width: o.w, height: o.h, borderColor: "var(--accent)" }}
        />
      ))}
      {openings?.map(
        (o, i) =>
          o.label && (
            // Plaque beside the entrance (right of the frame), roughly at eye level.
            <div key={`sign-${i}`} className="door-sign" style={{ left: o.x + o.w / 2 + 16, top: height - 175 }}>
              {o.label}
            </div>
          ),
      )}
      {children}
    </div>
  );
}

/** Pointer event → {space, surface, x, y} if it hit a surface piece. */
export function pointOnSurface(e: PointerEvent["nativeEvent"] | globalThis.PointerEvent) {
  const piece = (e.target as HTMLElement | null)?.closest?.<HTMLElement>(".piece");
  const surfaceEl = piece?.parentElement;
  if (!piece || !surfaceEl) return null;
  const p = screenToElement(surfaceEl, e.clientX, e.clientY);
  if (!p) return null;
  return { spaceId: piece.dataset.space!, surface: piece.dataset.surface as SurfaceId, x: p.x, y: p.y };
}
