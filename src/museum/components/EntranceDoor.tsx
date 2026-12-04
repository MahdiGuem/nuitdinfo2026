"use client";
import { useAssistantStore } from "@/store/assistantStore";

const LOCKED = [
  "It's locked. There's no way back to 2026 through there, only forward through the memories.",
  "Still locked. The Curator made sure visitors finish the visit.",
  "That door only opens from the other side.",
];
let tries = 0;

/**
 * The door the visitor came in through, on the hallway's front wall (behind them at the start).
 * Locked for good, with the credits sheet pinned on it. Placed in front-wall coordinates (origin top-left, y down).
 */
export function EntranceDoor({ wallW, wallH, doorW, doorH }: { wallW: number; wallH: number; doorW: number; doorH: number }) {
  const knock = () => {
    useAssistantStore.getState().say({ text: LOCKED[tries++ % LOCKED.length], pose: "showing", mood: "neutral" });
  };
  return (
    <div className="entrance-door" style={{ left: wallW / 2 - doorW / 2, top: wallH - doorH, width: doorW, height: doorH }} onClick={knock}>
      <div className="entrance-door__panel" />
      <div className="entrance-door__panel" />
      <span className="entrance-door__handle" />
      <div className="entrance-door__paper">
        <span className="entrance-door__tape" />
        <p>Developed for</p>
        <strong>Nuit de l&apos;Info 2026</strong>
        <p>by team Jupiter</p>
        <strong>Mahdi Guemri</strong>
        <strong>Mohamed Hajji</strong>
      </div>
    </div>
  );
}
