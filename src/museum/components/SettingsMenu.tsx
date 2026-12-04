"use client";
import { useEffect, useState } from "react";
import { INTRUSION_LEVELS, useAssistantStore } from "@/store/assistantStore";
import { useCollectionStore } from "@/store/collectionStore";
import { MOVE_MS_MAX, MOVE_MS_MIN, useSettingsStore } from "@/store/settingsStore";

/** Gear button that opens a full-screen settings menu. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const { moveMs, animateCamera, setMoveMs, setAnimateCamera } = useSettingsStore();
  const intrusion = useAssistantStore((s) => s.intrusion);
  const clippyMode = useAssistantStore((s) => s.clippyMode);
  const muted = useAssistantStore((s) => s.muted);
  const collapsed = useAssistantStore((s) => s.collapsed);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  // Slider reads as "speed": right = faster = shorter duration.
  const speed = MOVE_MS_MAX + MOVE_MS_MIN - moveMs;

  return (
    <>
      <button className="settings-gear" onClick={() => setOpen(true)} aria-label="Settings">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.6 7.6 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.6 7.6 0 0 0-1.7 1l-2.5-1-2 3.5L6.5 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.8 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>

      {open && (
        <div className="settings-screen" role="dialog" aria-label="Settings" onClick={() => setOpen(false)}>
          <div className="settings-screen__inner" onClick={(e) => e.stopPropagation()}>
            <header className="settings-screen__head">
              <h2>Settings</h2>
              <button className="settings-screen__close" onClick={() => setOpen(false)} aria-label="Close settings">
                ×
              </button>
            </header>

            <section className="settings-group">
              <h3>Camera</h3>
              <label className="settings-row">
                <span>
                  <strong>Camera animation</strong>
                  <small>Off: jump instantly between places.</small>
                </span>
                <input type="checkbox" className="switch" checked={animateCamera} onChange={(e) => setAnimateCamera(e.target.checked)} />
              </label>
              <label className={`settings-row settings-row--stack ${animateCamera ? "" : "is-disabled"}`}>
                <span>
                  <strong>Camera speed</strong>
                  <small>{(moveMs / 1000).toFixed(1)}s per move</small>
                </span>
                <input
                  type="range"
                  min={MOVE_MS_MIN}
                  max={MOVE_MS_MAX}
                  step={50}
                  value={speed}
                  disabled={!animateCamera}
                  onChange={(e) => setMoveMs(MOVE_MS_MAX + MOVE_MS_MIN - Number(e.target.value))}
                />
                <span className="settings-scale">
                  <small>slow</small>
                  <small>fast</small>
                </span>
              </label>
            </section>

            <section className="settings-group">
              <h3>Guide</h3>
              <label className="settings-row" title="Reduced: she shrinks into a small token but stays clickable.">
                <span>
                  <strong>Reduced size</strong>
                  <small>{collapsed ? "On: compact and out of the way." : "Off: full-size companion."}</small>
                </span>
                <input
                  type="checkbox"
                  className="switch"
                  checked={collapsed}
                  aria-label="Reduced guide size"
                  onChange={(e) => useAssistantStore.setState({ collapsed: e.target.checked })}
                />
              </label>
              <label className="settings-row" title="Silence: she stops speaking on her own and leaves the screen. Use the call-back tab to bring her back.">
                <span>
                  <strong>Silence guide</strong>
                  <small>{muted ? "She is quiet and away." : "She can speak and react."}</small>
                </span>
                <input
                  type="checkbox"
                  className="switch"
                  checked={muted}
                  aria-label="Silence guide"
                  onChange={(e) => (e.target.checked ? useAssistantStore.getState().mute() : useAssistantStore.setState({ muted: false }))}
                />
              </label>
              <label
                className={`settings-row settings-row--stack ${clippyMode ? "is-disabled" : ""}`}
                title="Discreet: she only speaks when you ask. Balanced: hints at key moments. Talkative: a hint in every room."
              >
                <span>
                  <strong>How talkative</strong>
                  <small>{clippyMode ? "Clippy mode is on, so she is always talkative." : INTRUSION_LEVELS[INTRUSION_LEVELS.indexOf(intrusion)]}</small>
                </span>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={1}
                  value={INTRUSION_LEVELS.indexOf(intrusion)}
                  disabled={clippyMode}
                  aria-label="Guide talkativeness"
                  onChange={(e) => useAssistantStore.setState({ intrusion: INTRUSION_LEVELS[Number(e.target.value)] })}
                />
                <span className="settings-scale">
                  <small>discreet</small>
                  <small>balanced</small>
                  <small>talkative</small>
                </span>
              </label>
              <label className="settings-row" title="Bonus: deliberately insistent, like an old Clippy. She guides the exhibits of every room you visit.">
                <span>
                  <strong>Clippy mode</strong>
                  <small>{clippyMode ? "On: shows each room's exhibits as you enter." : "Off: follows the slider above."}</small>
                </span>
                <input
                  type="checkbox"
                  className="switch"
                  checked={clippyMode}
                  aria-label="Clippy mode"
                  onChange={(e) => useAssistantStore.setState({ clippyMode: e.target.checked })}
                />
              </label>
            </section>

            <section className="settings-group">
              <h3>Progress</h3>
              <button className="settings-danger" onClick={() => useCollectionStore.getState().reset()}>
                Reset sticker collection
              </button>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
