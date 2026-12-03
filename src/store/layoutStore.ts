/**
 * The museum layout as live, editable state.
 * In normal play it never changes; the ?edit=1 editor mutates it and saves it back to JSON.
 */
import { create } from "zustand";
import initial from "@/data/museum.layout.json";
import { allSpaces } from "@/museum/geometry";
import type { Layout, MuseumObject, SpaceDef, Sticker, SurfaceId } from "@/museum/types";

export type ItemKind = "object" | "sticker";

export interface FoundItem {
  space: SpaceDef;
  kind: ItemKind;
  item: MuseumObject | Sticker;
}

export function findItem(layout: Layout, id: string): FoundItem | undefined {
  for (const space of allSpaces(layout)) {
    const o = space.objects.find((x) => x.id === id);
    if (o) return { space, kind: "object", item: o };
    const s = space.stickers.find((x) => x.id === id);
    if (s) return { space, kind: "sticker", item: s };
  }
}

const findSpace = (layout: Layout, spaceId: string) => allSpaces(layout).find((s) => s.id === spaceId);

export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 7)}`;

interface LayoutState {
  layout: Layout;
  dirty: boolean;
  setLayout: (l: Layout) => void;
  updateItem: (id: string, patch: Partial<MuseumObject> & Partial<Sticker>) => void;
  /** Move an item to a (possibly different) space/surface. */
  moveItem: (id: string, spaceId: string, surface: SurfaceId, x: number, y: number) => void;
  addSticker: (spaceId: string, s: Omit<Sticker, "id">) => string;
  addObject: (spaceId: string, o: Omit<MuseumObject, "id">) => string;
  removeItem: (id: string) => void;
  markSaved: () => void;
}

/** Apply a mutation to a deep copy of the layout. */
const mutate = (layout: Layout, fn: (draft: Layout) => void): Layout => {
  const draft = structuredClone(layout);
  fn(draft);
  return draft;
};

export const useLayoutStore = create<LayoutState>((set) => ({
  layout: initial as unknown as Layout,
  dirty: false,
  setLayout: (layout) => set({ layout, dirty: true }),

  updateItem: (id, patch) =>
    set((st) => ({
      dirty: true,
      layout: mutate(st.layout, (d) => {
        const f = findItem(d, id);
        if (f) Object.assign(f.item, patch);
      }),
    })),

  moveItem: (id, spaceId, surface, x, y) =>
    set((st) => ({
      dirty: true,
      layout: mutate(st.layout, (d) => {
        const f = findItem(d, id);
        const target = findSpace(d, spaceId);
        if (!f || !target) return;
        Object.assign(f.item, { surface, x: Math.round(x), y: Math.round(y) });
        if (f.space.id !== spaceId) {
          if (f.kind === "object") {
            f.space.objects = f.space.objects.filter((o) => o.id !== id);
            target.objects.push(f.item as MuseumObject);
          } else {
            f.space.stickers = f.space.stickers.filter((s) => s.id !== id);
            const s = f.item as Sticker;
            delete s.behind;
            target.stickers.push(s);
          }
        }
      }),
    })),

  addSticker: (spaceId, s) => {
    const id = newId("stk");
    set((st) => ({
      dirty: true,
      layout: mutate(st.layout, (d) => findSpace(d, spaceId)?.stickers.push({ id, ...s })),
    }));
    return id;
  },

  addObject: (spaceId, o) => {
    const id = newId("obj");
    set((st) => ({
      dirty: true,
      layout: mutate(st.layout, (d) => findSpace(d, spaceId)?.objects.push({ id, ...o })),
    }));
    return id;
  },

  removeItem: (id) =>
    set((st) => ({
      dirty: true,
      layout: mutate(st.layout, (d) => {
        for (const sp of allSpaces(d)) {
          sp.objects = sp.objects.filter((o) => o.id !== id);
          sp.stickers = sp.stickers.filter((s) => s.id !== id);
          sp.stickers.forEach((s) => s.behind === id && delete s.behind);
        }
      }),
    })),

  markSaved: () => set({ dirty: false }),
}));
