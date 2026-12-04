"use client";
import { useEffect, useState } from "react";
import { INTRUSION_LEVELS, useAssistantStore } from "@/store/assistantStore";
import { useBreakStore } from "@/store/breakStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useDecathlonStore } from "@/store/decathlonStore";
import { MOVE_MS_MAX, MOVE_MS_MIN, TEXT_SCALE_MAX, TEXT_SCALE_MIN, useSettingsStore, type ReaderLevel } from "@/store/settingsStore";

/** Gear button that opens a full-screen settings menu. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const { moveMs, animateCamera, setMoveMs, setAnimateCamera, readerLevel, calm, textScale, setReading } = useSettingsStore();
  const intrusion = useAssistantStore((s) => s.intrusion);
  const clippyMode = useAssistantStore((s) => s.clippyMode);
  const muted = useAssistantStore((s) => s.muted);
  const broken = useBreakStore((s) => Object.keys(s.damage).length);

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
              <h3>Reading</h3>
              <div className="settings-row">
                <span>
                  <strong>Product details</strong>
                  <small>{readerLevel === "beginner" ? "Plain words: what each feature changes for you." : "Full specs: components, numbers, catalogue text."}</small>
                </span>
                <span className="settings-seg" role="radiogroup" aria-label="Product details">
                  {(["beginner", "expert"] as ReaderLevel[]).map((l) => (
                    <button key={l} role="radio" aria-checked={readerLevel === l} className={readerLevel === l ? "is-on" : ""} onClick={() => setReading({ readerLevel: l })}>
                      {l === "beginner" ? "Beginner" : "Expert"}
                    </button>
                  ))}
                </span>
              </div>
              <label className="settings-row settings-row--stack">
                <span>
                  <strong>Text size</strong>
                  <small>{Math.round(textScale * 100)}% · speech bubbles, cards, panels and subtitles</small>
                </span>
                <input
                  type="range"
                  min={TEXT_SCALE_MIN}
                  max={TEXT_SCALE_MAX}
                  step={0.1}
                  value={textScale}
                  onChange={(e) => setReading({ textScale: Number(e.target.value) })}
                />
                <span className="settings-scale">
                  <small>A</small>
                  <small style={{ fontSize: "1.3em" }}>A</small>
                </span>
              </label>
              <label className="settings-row">
                <span>
                  <strong>Calm mode</strong>
                  <small>Less motion, solid high-contrast panels, subtitles always on.</small>
                </span>
                <input type="checkbox" className="switch" checked={calm} onChange={(e) => setReading({ calm: e.target.checked })} />
              </label>
            </section>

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
              <label className="settings-row" title="Silence: she stops speaking on her own and leaves the screen. Click the closed left hand to bring her back.">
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
              <label className="settings-row" title="Bonus mode: she talks much more often and insists on helping. Turn it on to compare with the calm setting.">
                <span>
                  <strong>Clippy mode</strong>
                  <small>{clippyMode ? "On: extra, frequent tips." : "Off: follows the slider above."}</small>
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
              <h3>Museum</h3>
              <div className="settings-row">
                <span>
                  <strong>Repair the museum</strong>
                  <small>{broken ? `${broken} damaged object${broken > 1 ? "s" : ""}` : "Nothing is broken."}</small>
                </span>
                <button className="settings-action" disabled={!broken} onClick={() => { useBreakStore.getState().repairAll(); useDecathlonStore.getState().set({ ended: false }); }}>
                  Fix everything
                </button>
              </div>
            </section>

            <section className="settings-group">
              <h3>Progress</h3>
              <button
                className="settings-danger"
                onClick={() => {
                  useCollectionStore.getState().reset();
                  useDecathlonStore.getState().set({ seen: false, endingSeen: false });
                }}
              >
                Reset stickers and story
              </button>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
