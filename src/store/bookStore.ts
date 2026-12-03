/** Sticker book UI state. */
import { create } from "zustand";

/** Must match the closing animation in globals.css (.book-open.is-closing). */
export const BOOK_CLOSE_MS = 780;

interface BookState {
  open: boolean;
  /** True while the slide-out animation plays (the book is still mounted). */
  closing: boolean;
  /** Sticker that was just collected: plays the "stick" animation once. */
  freshId: string | null;
  show: (freshId?: string) => void;
  close: () => void;
}

let closeTimer: ReturnType<typeof setTimeout> | undefined;

export const useBookStore = create<BookState>((set, get) => ({
  open: false,
  closing: false,
  freshId: null,
  show: (freshId) => {
    clearTimeout(closeTimer);
    set({ open: true, closing: false, freshId: freshId ?? null });
  },
  close: () => {
    if (!get().open || get().closing) return;
    set({ closing: true });
    closeTimer = setTimeout(() => set({ open: false, closing: false, freshId: null }), BOOK_CLOSE_MS);
  },
}));
