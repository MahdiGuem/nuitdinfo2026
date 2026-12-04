/**
 * Break mode: the visitor swings a bat at museum objects.
 * Damage per object: 1 = cracked, 2 = artwork smashed, 3 = its table/pedestal smashed too (floor objects).
 * Not persisted: "Repair the museum" in settings (or a reload) puts everything back.
 */
import { create } from "zustand";

export const CRACKED = 1;
export const SMASHED = 2;
export const MOUNT_SMASHED = 3;

interface BreakState {
  active: boolean;
  damage: Record<string, number>;
  /** Objects smashed so far (for the guide's reactions). */
  smashed: number;
  setActive: (active: boolean) => void;
  damageTo: (id: string, level: number) => void;
  repairAll: () => void;
}

export const useBreakStore = create<BreakState>((set, get) => ({
  active: false,
  damage: {},
  smashed: 0,
  setActive: (active) => set({ active }),
  damageTo: (id, level) => {
    const before = get().damage[id] ?? 0;
    if (level <= before) return;
    set({ damage: { ...get().damage, [id]: level }, smashed: get().smashed + (before < SMASHED && level >= SMASHED ? 1 : 0) });
  },
  repairAll: () => set({ damage: {}, smashed: 0 }),
}));
