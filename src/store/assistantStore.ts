/**
 * Guide mascot state: what she says (speech bubble), her pose, the orb menu, mute, guided tour.
 * `muted`, `intrusion` and `clippyMode` are persisted to localStorage.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TourStop } from "@/assistant/api";
import { emitAssistantEvent } from "@/assistant/events";

export type Pose = "smiling" | "talking" | "presenting" | "thinking" | "showing";

/** Sprite files (public/assistant). Change the extension here if the art isn't PNG. */
export const SPRITES: Record<Pose, string> = {
  smiling: "/assistant/smiling.png",
  talking: "/assistant/talking.png",
  presenting: "/assistant/presenting.png",
  thinking: "/assistant/thinking.png",
  showing: "/assistant/showing.png",
};

export interface Choice {
  label: string;
  run: () => void;
}

export type Intrusion = "discreet" | "balanced" | "talkative";
export const INTRUSION_LEVELS: Intrusion[] = ["discreet", "balanced", "talkative"];

export interface Bubble {
  /** Bold line above the text (e.g. exhibit title). */
  title?: string;
  text: string;
  /** "hint" bubbles are skipped in Discreet mode; answers/tour steps are always shown. */
  priority?: "essential" | "hint";
  /** Pose once she has finished talking. Default: smiling. */
  pose?: Pose;
  /** Buttons shown under the text once it is fully typed. */
  choices?: Choice[];
  /** Text field (with optional quick-pick suggestions) shown under the text. */
  input?: { placeholder: string; submit: (text: string) => void; suggestions?: string[] };
  /** Disappear after reading time. Default: true unless there are choices or an input. */
  autoHide?: boolean;
  /** Who owns the bubble ("exhibit", "tour"…), so it can be cleared selectively. */
  tag?: string;
}

interface AssistantState {
  muted: boolean;
  /** Compact visual footprint. Persisted. */
  collapsed: boolean;
  /** How often she speaks on her own. Persisted. */
  intrusion: Intrusion;
  /** Bonus: deliberately insistent "Clippy mode" for comparison. Persisted. */
  clippyMode: boolean;
  /** Last unsolicited hint, for cooldown (not persisted). */
  lastHintAt: number;
  orbsOpen: boolean;
  bubble: Bubble | null;
  thinking: boolean;
  /** Increments with every line, so the typewriter restarts even for identical text. */
  lineId: number;
  tour: { stops: TourStop[]; index: number } | null;
  /** Say something (ignored while muted). Hints are gated by intrusion + cooldown. */
  say: (b: Bubble | string) => void;
  /** Thinking pose with an optional "hmm…" line, until the next `say`. */
  think: (text?: string) => void;
  /** Close the bubble (only if it has this tag, when given). */
  hush: (tag?: string) => void;
  setOrbs: (open: boolean) => void;
  /** She leaves the screen and stays quiet. */
  mute: () => void;
  /** She comes back. */
  callBack: () => void;
}

/** Cooldown between unsolicited hints. Essential lines always pass. */
export function hintCooldownMs(): number {
  const s = useAssistantStore.getState();
  if (s.clippyMode) return 3000;
  return s.intrusion === "talkative" ? 6000 : 12000;
}

export const useAssistantStore = create<AssistantState>()(
  persist(
    (set, get) => ({
      muted: false,
      collapsed: false,
      intrusion: "balanced",
      clippyMode: false,
      lastHintAt: 0,
      orbsOpen: false,
      bubble: null,
      thinking: false,
      lineId: 0,
      tour: null,

      say: (b) => {
        const st = get();
        if (st.muted) return;
        const bubble: Bubble = typeof b === "string" ? { text: b } : b;
        if (bubble.priority === "hint") {
          const level = INTRUSION_LEVELS.indexOf(st.clippyMode ? "talkative" : st.intrusion);
          if (level === 0) return;
          const now = Date.now();
          const cooldown = st.clippyMode ? 3000 : st.intrusion === "talkative" ? 6000 : 12000;
          if (now - st.lastHintAt < cooldown) return;
          set({ lastHintAt: now, bubble, thinking: false, lineId: st.lineId + 1 });
          return;
        }
        set({ bubble, thinking: false, lineId: st.lineId + 1 });
      },
      think: (text = "Hmm…") => {
        if (get().muted) return;
        set({ bubble: { text, autoHide: false }, thinking: true, lineId: get().lineId + 1 });
      },
      hush: (tag) => {
        const b = get().bubble;
        if (!b || (tag && b.tag !== tag)) return;
        set({ bubble: null, thinking: false });
      },
      setOrbs: (orbsOpen) => set({ orbsOpen }),
      mute: () => set({ muted: true, orbsOpen: false, bubble: null, thinking: false, tour: null }),
      callBack: () => {
        set({ muted: false });
        emitAssistantEvent({ type: "returned" });
      },
    }),
    {
      name: "museum-assistant",
      version: 1,
      partialize: (s) => ({ muted: s.muted, collapsed: s.collapsed, intrusion: s.intrusion, clippyMode: s.clippyMode }),
    },
  ),
);

/**
 * Close-up framing: the exhibit sits left of center when the details card is on the right (assistant muted),
 * right of center when the assistant talks from the bottom-left.
 */
export const closeUpShift = () => (useAssistantStore.getState().muted ? 170 : -150);

/** Clippy mode overrides the chosen level so the comparison is obvious. */
export const effectiveIntrusion = (): Intrusion => {
  const s = useAssistantStore.getState();
  return s.clippyMode ? "talkative" : s.intrusion;
};
