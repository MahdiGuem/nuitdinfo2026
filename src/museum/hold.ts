/**
 * Press-and-hold gesture: a quick tap calls onTap, holding for HOLD_MS calls onHold.
 * Moving the pointer too far cancels. The ring indicator reads viewStore.hold.
 */
import type { PointerEvent } from "react";
import { useViewStore } from "@/store/viewStore";

/** Must match the ring animation duration in globals.css (.hold-ring). */
export const HOLD_MS = 700;
const MOVE_TOLERANCE = 12;

export function beginHold(e: PointerEvent, onHold: () => void, onTap: () => void) {
  const x0 = e.clientX;
  const y0 = e.clientY;
  let finished = false;

  const cleanup = () => {
    finished = true;
    clearTimeout(timer);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", cleanup);
    useViewStore.setState({ hold: null });
  };
  const onMove = (ev: globalThis.PointerEvent) => {
    if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > MOVE_TOLERANCE) cleanup();
  };
  const onUp = () => {
    if (finished) return;
    cleanup();
    onTap();
  };
  const timer = setTimeout(() => {
    if (finished) return;
    cleanup();
    onHold();
  }, HOLD_MS);

  useViewStore.setState({ hold: { x: x0, y: y0 } });
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", cleanup);
}
