/**
 * Camera + transient UI state: where the visitor stands, where they look,
 * close-up focus on an exhibit, which frames are turned.
 */
import { create } from "zustand";
import { angleDelta, yawTowards } from "@/museum/geometry";
import { START_NODE, type NavNode } from "@/museum/waypoints";
import { cameraMs } from "./settingsStore";

/** Close-up camera placement in front of an exhibit. */
export interface Focus {
  x: number;
  z: number;
  yaw: number;
  /** Eye height above the floor. */
  eye: number;
}

interface ViewState {
  nodeId: string;
  /** Continuous (unwrapped) yaw so CSS transitions always take the short way round. */
  yaw: number;
  moving: boolean;
  /** Exhibit shown in the details card (only while focused). */
  inspectedId: string | null;
  /** Close-up camera, or null when standing at the node. */
  focus: Focus | null;
  /** Yaw to restore when leaving the close-up. */
  yawBeforeFocus: number;
  /** Press-and-hold indicator position (screen px), or null. */
  hold: { x: number; y: number } | null;
  /** Wall objects turned aside to reveal what's behind them. */
  lifted: Record<string, boolean>;
  /** Walk to a node. Facing defaults to the travel direction. */
  goTo: (from: NavNode, to: NavNode, facing?: number) => void;
  turn: (deg: number) => void;
  focusOn: (objectId: string, focus: Focus) => void;
  unfocus: () => void;
  toggleLift: (objectId: string) => void;
}

let moveTimer: ReturnType<typeof setTimeout> | undefined;

export const useViewStore = create<ViewState>((set, get) => {
  /** Mark the camera as moving for the duration of the transition. */
  const startMove = (factor: number) => {
    clearTimeout(moveTimer);
    const ms = cameraMs() * factor;
    if (ms === 0) return set({ moving: false });
    set({ moving: true });
    moveTimer = setTimeout(() => set({ moving: false }), ms);
  };
  const unwrap = (target: number) => get().yaw + angleDelta(get().yaw, target);

  return {
    nodeId: START_NODE,
    yaw: 0,
    moving: false,
    inspectedId: null,
    focus: null,
    yawBeforeFocus: 0,
    hold: null,
    lifted: {},

    goTo: (from, to, facing) => {
      set({ nodeId: to.id, yaw: unwrap(facing ?? yawTowards(from, to)), inspectedId: null, focus: null });
      startMove(1);
    },

    turn: (deg) => {
      if (get().focus) return;
      set({ yaw: get().yaw + deg });
      startMove(0.7);
    },

    focusOn: (objectId, focus) => {
      const st = get();
      set({
        focus,
        inspectedId: objectId,
        yawBeforeFocus: st.focus ? st.yawBeforeFocus : st.yaw,
        yaw: unwrap(focus.yaw),
      });
      startMove(1);
    },

    unfocus: () => {
      if (!get().focus) return;
      set({ focus: null, inspectedId: null, yaw: unwrap(get().yawBeforeFocus) });
      startMove(1);
    },

    toggleLift: (id) => set((st) => ({ lifted: { ...st.lifted, [id]: !st.lifted[id] } })),
  };
});
