/** Visitor settings (gear menu). Persisted in localStorage. */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MOVE_MS_MIN = 300;
export const MOVE_MS_MAX = 2000;
export const TEXT_SCALE_MIN = 0.9;
export const TEXT_SCALE_MAX = 1.5;

/** Who is reading product details: plain words or full specs. */
export type ReaderLevel = "beginner" | "expert";

interface SettingsState {
  /** Duration of a camera move/turn in ms. */
  moveMs: number;
  /** false = jump instantly between viewpoints (no camera animation). */
  animateCamera: boolean;
  /** Reading: who reads the product details, calm mode (no motion, high contrast), text size multiplier. */
  readerLevel: ReaderLevel;
  calm: boolean;
  textScale: number;
  setMoveMs: (ms: number) => void;
  setAnimateCamera: (v: boolean) => void;
  setReading: (patch: Partial<Pick<SettingsState, "readerLevel" | "calm" | "textScale">>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      moveMs: 900,
      animateCamera: true,
      setMoveMs: (moveMs) => set({ moveMs }),
      readerLevel: "beginner",
      calm: false,
      textScale: 1,
      setAnimateCamera: (animateCamera) => set({ animateCamera }),
      setReading: (patch) => set(patch),
    }),
    { name: "museum-settings", version: 1 },
  ),
);

/** Effective camera transition duration. */
export const cameraMs = () => {
  const s = useSettingsStore.getState();
  return s.animateCamera ? s.moveMs : 0;
};
