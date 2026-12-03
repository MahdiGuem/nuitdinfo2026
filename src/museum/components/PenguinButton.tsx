"use client";
import { useCollectionStore } from "@/store/collectionStore";
import { PENGU_FINDS_TO_WIN, PENGU_STICKER_ID, usePenguinStore } from "@/store/penguinStore";

/**
 * Replays the penguin chase. Shown once the visitor has won it from the penguin exhibit
 * (or while a chase runs: score + stop).
 */
export function PenguinButton() {
  const phase = usePenguinStore((s) => s.phase);
  const found = usePenguinStore((s) => s.found);
  const unlocked = useCollectionStore((s) => s.stickers.includes(PENGU_STICKER_ID));
  const playing = phase !== "off";
  if (!playing && !unlocked) return null;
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
