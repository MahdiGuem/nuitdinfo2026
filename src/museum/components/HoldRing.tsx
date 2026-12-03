"use client";
import { useViewStore } from "@/store/viewStore";
import { HOLD_MS } from "../hold";

/** Circular progress shown under the pointer while holding on an exhibit. */
export function HoldRing() {
  const hold = useViewStore((s) => s.hold);
  if (!hold) return null;
  return (
    <svg className="hold-ring" style={{ left: hold.x, top: hold.y, ["--hold-ms" as string]: `${HOLD_MS}ms` }} viewBox="0 0 56 56" aria-hidden>
      <circle className="hold-ring__track" cx="28" cy="28" r="22" />
      <circle className="hold-ring__fill" cx="28" cy="28" r="22" pathLength="100" />
    </svg>
  );
}
