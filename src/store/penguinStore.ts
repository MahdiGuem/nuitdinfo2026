/** Penguin mini-game state. The movement itself runs in the Penguin component (requestAnimationFrame). */
import { create } from "zustand";

export const PENGU_FINDS_TO_WIN = 3;
export const PENGU_STICKER_ID = "reward-pengu";

export type PenguPhase = "off" | "running" | "hiding" | "won";

interface PenguinState {
  phase: PenguPhase;
  /** Times found so far. */
  found: number;
  /** Space he is hiding in (for the guide's hint). */
  hidingIn: string | null;
  start: () => void;
  stop: () => void;
}

export const usePenguinStore = create<PenguinState>((set) => ({
  phase: "off",
  found: 0,
  hidingIn: null,
  start: () => set({ phase: "running", found: 0, hidingIn: null }),
  stop: () => set({ phase: "off", hidingIn: null }),
}));
