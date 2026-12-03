"use client";
import { PENGU_FINDS_TO_WIN, usePenguinStore } from "@/store/penguinStore";

/** Starts the penguin mini-game; while playing it shows the score and stops the game. */
export function PenguinButton() {
  const phase = usePenguinStore((s) => s.phase);
  const found = usePenguinStore((s) => s.found);
  const playing = phase !== "off";
  return (
    <button
      className={`pengu-btn ${playing ? "is-playing" : ""}`}
      onClick={() => (playing ? usePenguinStore.getState().stop() : usePenguinStore.getState().start())}
      aria-label={playing ? "Stop the penguin chase" : "Start the penguin chase"}
      title={playing ? "Stop the penguin chase" : "Penguin chase"}
    >
      <img src="/pengu/front1.svg" alt="" draggable={false} />
      {playing && (
        <span className="pengu-btn__score">
          {found}/{PENGU_FINDS_TO_WIN}
          <span className="pengu-btn__stop" aria-hidden>
            ×
          </span>
        </span>
      )}
    </button>
  );
}
