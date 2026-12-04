/**
 * Server/client-safe, read-only museum helpers. Reuses the SAME data as the app.
 * No React, no runtime fs, no network. JSON is imported (works on Vercel serverless).
 */
import layoutJson from "@/data/museum.layout.json";
import { EXHIBITS, getExhibit, type Exhibit } from "@/data/exhibits";
import { allSpaces } from "@/museum/geometry";
import type { Layout, MuseumObject, SpaceDef } from "@/museum/types";

export type { Exhibit };

export const APP_SUBJECT =
  "Museum of Humanity's Successes 2026-2046: a CSS-3D museum of smart and surprising inventions; visitor walks, inspects exhibits, collects stickers/snapshots, builds a final visitor catalogue.";

export function listExhibits(): Exhibit[] {
  return Object.values(EXHIBITS).sort((a, b) => a.year - b.year);
}

export function listStickers(layout: Layout): ReturnType<typeof allSpaces>[number]["stickers"] {
  return allSpaces(layout).flatMap((s) => s.stickers);
}

export function totals(layout: Layout): { exhibits: number; rooms: number; stickers: number } {
  return { exhibits: listExhibits().length, rooms: layout.rooms.length, stickers: listStickers(layout).length };
}

/** Resolve a close-up object to its real exhibit + space. */
export function exhibitForObject(
  layout: Layout,
  objectId: string,
): { exhibit: Exhibit; object: MuseumObject; space: SpaceDef } | undefined {
  for (const space of allSpaces(layout)) {
    const object = space.objects.find((o) => o.id === objectId);
    if (!object) continue;
    const exhibit = getExhibit(object.exhibit);
    if (exhibit) return { exhibit, object, space };
    return undefined;
  }
  return undefined;
}
