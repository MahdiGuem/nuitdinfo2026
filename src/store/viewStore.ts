/**
 * Camera + transient UI state: where the visitor stands, where they look,
 * which exhibit is open, which frames are lifted.
 */
import { create } from "zustand";
import { angleDelta, yawTowards } from "@/museum/geometry";
import { START_NODE, type NavNode } from "@/museum/waypoints";

export const MOVE_MS = 900;

interface ViewState {
  nodeId: string;
  /** Continuous (unwrapped) yaw so CSS transitions always take the short way round. */
  yaw: number;
  moving: boolean;
  inspectedId: string | null;
  lifted: Record<string, boolean>;
  /** Walk to a node. Facing defaults to the travel direction. */
  goTo: (from: NavNode, to: NavNode, facing?: number) => void;
  turn: (deg: number) => void;
  inspect: (objectId: string | null) => void;
  toggleLift: (objectId: string) => void;
}

let moveTimer: ReturnType<typeof setTimeout> | undefined;

export const useViewStore = create<ViewState>((set, get) => ({
  nodeId: START_NODE,
  yaw: 0,
  moving: false,
  inspectedId: null,
  lifted: {},

  goTo: (from, to, facing) => {
    const target = facing ?? yawTowards(from, to);
    const yaw = get().yaw + angleDelta(get().yaw, target);
    set({ nodeId: to.id, yaw, moving: true, inspectedId: null });
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => set({ moving: false }), MOVE_MS);
  },

  turn: (deg) => {
    set({ yaw: get().yaw + deg, moving: true });
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => set({ moving: false }), MOVE_MS * 0.7);
  },

  inspect: (inspectedId) => set({ inspectedId }),
  toggleLift: (id) => set((st) => ({ lifted: { ...st.lifted, [id]: !st.lifted[id] } })),
}));
