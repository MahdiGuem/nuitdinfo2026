/**
 * What the visitor has collected. Persisted in localStorage.
 * Later: snapshots for the final catalogue live here too.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface CollectionState {
  stickers: string[];
  collect: (id: string) => void;
  has: (id: string) => boolean;
  reset: () => void;
}

export const useCollectionStore = create<CollectionState>()(
  persist(
    (set, get) => ({
      stickers: [],
      collect: (id) => !get().stickers.includes(id) && set({ stickers: [...get().stickers, id] }),
      has: (id) => get().stickers.includes(id),
      reset: () => set({ stickers: [] }),
    }),
    { name: "museum-collection", version: 1 },
  ),
);
