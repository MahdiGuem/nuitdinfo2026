"use client";
import { useEffect, useRef } from "react";
import { useDecathlonStore } from "@/store/decathlonStore";
import { closeEndScreen, startOver } from "@/story/story";

/** After the finale: the Curator's memories are gone. Walk the empty museum, or start the visit over. */
export function EndScreen() {
  const show = useDecathlonStore((s) => s.ended && s.phase === "finale");
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (show) first.current?.focus();
  }, [show]);
  if (!show) return null;
  return (
    <div className="end-screen" role="dialog" aria-label="The end">
      <div>
        <p className="end-screen__kicker">Every memory destroyed</p>
        <h1>The future is unwritten</h1>
      </div>
      <p>The Curator will wake up tomorrow with no memory of 2046. Nobody can rebuild that future from his trip now.</p>
      <p className="end-screen__quote">They were so busy asking whether they could, they never stopped to ask whether they should.</p>
      <div className="end-screen__actions">
        <button ref={first} className="settings-action" onClick={startOver}>
          Start a new visit
        </button>
        <button className="settings-action is-ghost" onClick={closeEndScreen}>
          Walk the empty museum
        </button>
      </div>
    </div>
  );
}
