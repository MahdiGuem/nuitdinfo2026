"use client";
import { memo } from "react";
import { SURFACES, poseTransform, spaceDims, spaceOpenings, spacePose, surfaceTransform } from "../geometry";
import type { Layout, SpaceDef, Theme } from "../types";
import { EntranceDoor } from "./EntranceDoor";
import { ExhibitObject } from "./ExhibitObject";
import { StickerView } from "./StickerView";
import { Surface } from "./Surface";

const DEFAULT_THEME: Required<Theme> = {
  wall: "#ece6da",
  wallTrim: "#b9afa0",
  floor: "#2a2d36",
  ceiling: "#191b21",
  accent: "#3a86ff",
};

/** A hallway or a room: its 5 surfaces + ceiling, with objects and stickers placed on them. */
export const SpaceView = memo(function SpaceView({ layout, space }: { layout: Layout; space: SpaceDef }) {
  const dims = spaceDims(layout, space);
  const openings = spaceOpenings(layout, space);
  const theme = { ...DEFAULT_THEME, ...space.theme };
  const hiddenBehind = new Set(space.stickers.map((s) => s.behind).filter(Boolean));

  return (
    <div className="space" data-space-id={space.id} style={{ transform: poseTransform(spacePose(layout, space)) }}>
      {SURFACES.map((surface) => (
        <Surface
          key={surface}
          spaceId={space.id}
          surface={surface}
          dims={dims}
          theme={theme}
          openings={openings[surface]}
        >
          {space.stickers
            .filter((s) => s.surface === surface)
            .map((s) => (
              <StickerView key={s.id} sticker={s} />
            ))}
          {space.objects
            .filter((o) => o.surface === surface)
            .map((o) => (
              <ExhibitObject key={o.id} obj={o} hidesSticker={hiddenBehind.has(o.id)} accent={theme.accent} />
            ))}
          {surface === "front" && space.id === layout.hallway.id && (
            <EntranceDoor wallW={dims.w} wallH={dims.h} doorW={layout.door.w} doorH={layout.door.h} />
          )}
        </Surface>
      ))}
      <div
        className="surface surface--ceiling"
        style={{ width: dims.w, height: dims.d, transform: surfaceTransform(dims, "ceiling"), background: theme.ceiling }}
      />
    </div>
  );
});
