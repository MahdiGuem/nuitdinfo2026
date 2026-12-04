"use client";
import { useEffect, useRef, useState } from "react";
import { useAssistantStore } from "@/store/assistantStore";
import { useDecathlonStore } from "@/store/decathlonStore";
import { useBreakStore } from "@/store/breakStore";
import { usePenguinStore } from "@/store/penguinStore";

/** First-person hand sprites (public/). */
const HANDS = {
  leftOpen: "/left_hand_open.svg",
  leftClosed: "/left_hand_closed.svg",
  bat: "/right_hand_bat.svg",
  hit: "/right_hand_hit.svg",
  point: "/right_hand_pointing.svg",
};

/** Hand gestures triggered from game code (a bat swing, a poke at the penguin). */
export type HandGesture = "swing" | "poke";
export const handGesture = (g: HandGesture) => window.dispatchEvent(new CustomEvent<HandGesture>("museum:hand", { detail: g }));

/**
 * Left hand, bottom-left: open with the guide standing on the palm, a fist while she's muted.
 * Clicking the fist opens it and calls her back.
 */
export function LeftHand() {
  const muted = useAssistantStore((s) => s.muted);
  const down = useDecathlonStore((s) => s.handDown);
  return (
    <button
      className={`left-hand ${muted ? "is-closed" : ""} ${down ? "is-down" : ""}`}
      onClick={() => muted && useAssistantStore.getState().callBack()}
      tabIndex={muted ? 0 : -1}
      aria-label={muted ? "Call the guide back" : undefined}
      aria-hidden={!muted}
    >
      <img className="left-hand__open" src={HANDS.leftOpen} alt="" draggable={false} />
      <img className="left-hand__closed" src={HANDS.leftClosed} alt="" draggable={false} />
      {/* Hologram projector glow rising from the device on the palm. */}
      <span className="left-hand__beam" aria-hidden />
    </button>
  );
}

/**
 * Right hand, bottom-right: holds the bat in break mode (swings on each hit),
 * points during the penguin chase (pokes when you find him). Hidden otherwise.
 */
export function RightHand() {
  const breaking = useBreakStore((s) => s.active);
  const chasing = usePenguinStore((s) => s.phase === "running" || s.phase === "hiding");
  const mode = breaking ? "bat" : chasing ? "point" : null;
  const [swinging, setSwinging] = useState(false);
  const point = useRef<HTMLImageElement>(null);

  useEffect(() => {
    [HANDS.hit, HANDS.bat, HANDS.point].forEach((s) => (new Image().src = s));
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const g = (e as CustomEvent<HandGesture>).detail;
      if (g === "swing") {
        setSwinging(true);
        clearTimeout(t);
        t = setTimeout(() => setSwinging(false), 220);
      } else if (g === "poke") {
        point.current?.animate([{ translate: "0 0" }, { translate: "-34px -30px", offset: 0.4 }, { translate: "0 0" }], {
          duration: 320,
          easing: "ease-out",
        });
      }
    };
    window.addEventListener("museum:hand", on);
    return () => {
      window.removeEventListener("museum:hand", on);
      clearTimeout(t);
    };
  }, []);

  return (
    <div className={`right-hand ${mode ? `is-${mode}` : ""}`} aria-hidden>
      <img className={`right-hand__bat ${mode === "bat" && !swinging ? "is-shown" : ""}`} src={HANDS.bat} alt="" draggable={false} />
      <img className={`right-hand__hit ${mode === "bat" && swinging ? "is-shown" : ""}`} src={HANDS.hit} alt="" draggable={false} />
      <img ref={point} className={`right-hand__point ${mode === "point" ? "is-shown" : ""}`} src={HANDS.point} alt="" draggable={false} />
    </div>
  );
}
