/**
 * Story scenes and the secret Decathlon room.
 * `phase` drives the cinematic layer (black bars, HUD hidden, subtitles) for every scripted scene:
 * the intro, the Decathlon reveal and the ending. Story progress is persisted; reading preferences
 * live in the settings store.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ReaderLevel } from "./settingsStore";

/** off = free play. intro / ending / finale = story scenes. remember → door → dark → socks → bike = Decathlon reveal. */
export type DecPhase = "off" | "intro" | "ending" | "finale" | "remember" | "door" | "dark" | "socks" | "bike";
export type Product = "socks" | "bike";
export type Level = ReaderLevel;
export type BikeTab = "overview" | "fit" | "components" | "care" | "gear" | "reviews";

interface DecathlonState {
  phase: DecPhase;
  /** Subtitle shown in the bottom black bar. */
  subtitle: string;
  /** The line is only in the subtitle bar (the guide is away or her bubble would cover the shot). */
  captionOnly: boolean;
  /** The visitor pressed Start on the title screen (this page load). */
  started: boolean;
  /** Story progress (persisted). */
  introSeen: boolean;
  /** The Decathlon intro played once. */
  seen: boolean;
  endingSeen: boolean;
  /** Every memory is destroyed and the finale has played: the end screen shows (this page load). */
  ended: boolean;
  /** The guide has left the visitor's hand (to ride the bike, or before the intro). */
  guideHidden: boolean;
  /** The visitor's left hand is lowered out of view (title screen). */
  handDown: boolean;
  /** The guide shows up as the rider on the bike. */
  riding: boolean;
  /** Product lit by the spotlight in the dark room. */
  spot: Product | null;
  /** Product whose hologram panel is open. */
  panel: Product | null;
  /** Socks: chosen colour model (index in the data) and size. */
  sockModel: number;
  sockSize: string | null;
  /** Bike: chosen frame size and tab. */
  bikeSize: string | null;
  tab: BikeTab;
  set: (patch: Partial<Omit<DecathlonState, "set">>) => void;
}

export const useDecathlonStore = create<DecathlonState>()(
  persist(
    (set) => ({
      phase: "off",
      subtitle: "",
      captionOnly: false,
      started: false,
      introSeen: false,
      seen: false,
      endingSeen: false,
      ended: false,
      guideHidden: true,
      handDown: true,
      riding: false,
      spot: null,
      panel: null,
      sockModel: 2,
      sockSize: null,
      bikeSize: null,
      tab: "overview",
      set: (patch) => set(patch),
    }),
    {
      name: "museum-decathlon",
      version: 2,
      partialize: (s) => ({ seen: s.seen, introSeen: s.introSeen, endingSeen: s.endingSeen }),
      migrate: (old) => ({ seen: Boolean((old as { seen?: boolean })?.seen), introSeen: false, endingSeen: false }),
    },
  ),
);

/** A scripted scene is playing, or the title screen is still up: the guide's own hints stay quiet. */
export const inCinematic = () => {
  const s = useDecathlonStore.getState();
  return s.phase !== "off" || !s.started;
};
