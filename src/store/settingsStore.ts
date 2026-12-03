/** Visitor settings (gear menu). Persisted in localStorage. */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MOVE_MS_MIN = 300;
export const MOVE_MS_MAX = 2000;

interface SettingsState {
  /** Duration of a camera move/turn in ms. */
  moveMs: number;
  /** false = jump instantly between viewpoints (no camera animation). */
  animateCamera: boolean;
  setMoveMs: (ms: number) => void;
  setAnimateCamera: (v: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      moveMs: 900,
      animateCamera: true,
      setMoveMs: (moveMs) => set({ moveMs }),
      setAnimateCamera: (animateCamera) => set({ animateCamera }),
    }),
    { name: "museum-settings", version: 1 },
  ),
);

/** Effective camera transition duration. */
export const cameraMs = () => {
  const s = useSettingsStore.getState();
  return s.animateCamera ? s.moveMs : 0;
};
