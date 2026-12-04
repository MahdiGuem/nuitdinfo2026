"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { exhibitBubble, guidedTour, takeMeSomewhere, talk } from "@/assistant/actions";
import { SPRITES, effectiveIntrusion, useAssistantStore, type Bubble, type Pose } from "@/store/assistantStore";
import { startTour } from "@/assistant/actions";
import { EXHIBITS } from "@/data/exhibits";
import { useLayoutStore } from "@/store/layoutStore";
import { allSpaces } from "@/museum/geometry";
import type { MuseumObject } from "@/museum/types";
import { useViewStore } from "@/store/viewStore";
import type { NavGraph } from "../waypoints";

const TYPE_MS = 22;
const a = useAssistantStore.getState;

/**
 * Guide mascot (bottom-left). Click her for the orb menu; she presents exhibits in close-up
 * instead of the details card. Muted: she leaves the screen, a small tab calls her back.
 */
export function Assistant({ graph }: { graph: NavGraph }) {
  const muted = useAssistantStore((s) => s.muted);
  const clippyMode = useAssistantStore((s) => s.clippyMode);
  const orbsOpen = useAssistantStore((s) => s.orbsOpen);
  const bubble = useAssistantStore((s) => s.bubble);
  const thinking = useAssistantStore((s) => s.thinking);
  const lineId = useAssistantStore((s) => s.lineId);
  const [shown, setShown] = useState(0);

  usePresentExhibits();
  useGreeting();
  useRoomHints(graph);

  // Typewriter, unless the visitor asked for reduced motion: show the whole line instantly.
  const text = bubble?.text ?? "";
  useEffect(() => {
    setShown(0);
    if (!text) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(text.length);
      return;
    }
    const t = setInterval(() => setShown((n) => (n >= text.length ? (clearInterval(t), n) : n + 1)), TYPE_MS);
    return () => clearInterval(t);
  }, [lineId, text]);
  const typing = !!bubble && shown < text.length;

  // Plain lines go away by themselves after a reading pause.
  const autoHide = bubble && (bubble.autoHide ?? (!bubble.choices && !bubble.input));
  useEffect(() => {
    if (!autoHide || typing || thinking) return;
    const t = setTimeout(() => a().hush(), 2500 + text.length * 35);
    return () => clearTimeout(t);
  }, [autoHide, typing, thinking, lineId, text]);

  const pose: Pose = thinking ? "thinking" : typing ? "talking" : (bubble?.pose ?? "smiling");

  const pick = (run: () => void) => {
    a().setOrbs(false);
    run();
  };
  const orbs = [
    { key: "go", label: "Take me somewhere", icon: ICONS.pin, run: () => takeMeSomewhere(graph) },
    { key: "talk", label: "Talk", icon: ICONS.chat, run: talk },
    { key: "tour", label: "Guided tour", icon: ICONS.flag, run: () => guidedTour(graph) },
  ];

  return (
    <div className="assistant-layer">
      {/* Clicking anywhere else folds the orbs back. */}
      {orbsOpen && <div className="assistant-catcher" onPointerDown={() => a().setOrbs(false)} />}

      <div className={`assistant ${muted ? "is-away" : ""} ${orbsOpen ? "is-menu" : ""}`} aria-hidden={muted}>
        <button className="assistant__body" onClick={() => a().setOrbs(!orbsOpen)} aria-label="Your guide" tabIndex={muted ? -1 : 0}>
          <Sprite pose={pose} talking={typing} />
        </button>

        <div className={`assistant__orbs ${orbsOpen ? "is-open" : ""}`}>
          {orbs.map((o, i) => (
            <button key={o.key} className={`orb orb--${i}`} onClick={() => pick(o.run)} tabIndex={orbsOpen ? 0 : -1}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={o.icon} />
              </svg>
              <span className="orb__label">{o.label}</span>
            </button>
          ))}
          <button className="orb orb--mute" onClick={() => a().mute()} tabIndex={orbsOpen ? 0 : -1} aria-label="Mute the guide">
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d={ICONS.mute} />
            </svg>
            <span className="orb__label">Mute</span>
          </button>
        </div>

        {bubble && !orbsOpen && <SpeechBubble key={lineId} bubble={bubble} shown={shown} typing={typing} thinking={thinking} skip={() => setShown(text.length)} />}
      </div>

      <button className={`assistant-callback ${muted ? "is-visible" : ""}`} onClick={() => a().callBack()} aria-label="Call the guide back" tabIndex={muted ? 0 : -1}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d={ICONS.chat} />
        </svg>
      </button>
    </div>
  );
}

function SpeechBubble({ bubble, shown, typing, thinking, skip }: { bubble: Bubble; shown: number; typing: boolean; thinking: boolean; skip: () => void }) {
  const [value, setValue] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value.trim()) bubble.input?.submit(value.trim());
  };
  return (
    <div className="assistant__bubble" onClick={typing ? skip : undefined}>
      <button className="assistant__hush" onClick={() => a().hush()} aria-label="Close">
        ×
      </button>
      {bubble.title && <strong className="assistant__title">{bubble.title}</strong>}
      <p aria-live="polite">
        {bubble.text.slice(0, shown)}
        {thinking && !typing && <span className="assistant__dots" aria-label="thinking" />}
      </p>
      {!typing && bubble.choices && (
        <div className="assistant__choices">
          {bubble.choices.map((c) => (
            <button key={c.label} onClick={c.run}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      {!typing && bubble.input && (
        <>
          {bubble.input.suggestions && (
            <div className="assistant__choices">
              {bubble.input.suggestions.map((s) => (
                <button key={s} onClick={() => bubble.input!.submit(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <form className="assistant__ask" onSubmit={submit}>
            <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder={bubble.input.placeholder} />
            <button type="submit" aria-label="Send" disabled={!value.trim()}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={ICONS.send} />
              </svg>
            </button>
          </form>
        </>
      )}
    </div>
  );
}

/** All poses stacked (preloaded, instant swaps). A drawn placeholder stands in for missing art. */
function Sprite({ pose, talking }: { pose: Pose; talking: boolean }) {
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  return (
    <div className={`sprite ${talking ? "is-talking" : ""}`}>
      {(Object.keys(SPRITES) as Pose[]).map((p) =>
        missing[p] ? null : (
          <img
            key={p}
            src={SPRITES[p]}
            alt=""
            draggable={false}
            className={p === pose ? "is-active" : ""}
            onError={() => setMissing((m) => ({ ...m, [p]: true }))}
          />
        ),
      )}
      {missing[pose] && (
        <div className={`sprite__placeholder sprite__placeholder--${pose}`}>
          <span className="sprite__eyes" />
          <span className="sprite__mouth" />
          <small>{pose}</small>
        </div>
      )}
    </div>
  );
}

/** Close-up on an exhibit (outside a tour): she presents it. Leaving the close-up closes the bubble. */
function usePresentExhibits() {
  const inspectedId = useViewStore((s) => (s.focus ? s.inspectedId : null));
  useEffect(() => {
    const st = a();
    if (st.tour) return;
    if (!inspectedId) return st.hush("exhibit");
    const b = exhibitBubble(inspectedId);
    if (b) st.say(b);
  }, [inspectedId]);
}

/** Talkative / Clippy mode: a gentle hint on entering a room. Discreet mode stays quiet. */
function useRoomHints(graph: NavGraph) {
  const nodeId = useViewStore((s) => s.nodeId);
  const last = useRef("");
  useEffect(() => {
    if (!nodeId || last.current === nodeId) return;
    last.current = nodeId;
    if (effectiveIntrusion() !== "talkative" || a().tour || a().muted) return;
    const node = graph[nodeId];
    if (!node || node.id.startsWith("hall-")) return;
    const clippy = a().clippyMode;
    const text = clippy
      ? `Ooh, ${node.label}! Let me show you EVERY exhibit in here!`
      : `You're in ${node.label}. Want me to talk you through it?`;
    const choice = clippy
      ? {
          label: "Show me this room's exhibits",
          run: () => {
            const stops = roomStops(node.spaceId);
            if (stops.length) startTour(graph, { intro: `Here's everything in ${node.label}.`, stops });
          },
        }
      : { label: "Guided tour", run: () => guidedTour(graph) };
    // Clippy's room guide stays until the visitor acts on it.
    a().say({ text, tag: "hint", priority: "hint", autoHide: !clippy, choices: [choice] });
  }, [nodeId, graph]);
}

/** Real exhibits in one room, deduped, as a room-local tour. */
function roomStops(spaceId: string) {
  const layout = useLayoutStore.getState().layout;
  const space = allSpaces(layout).find((s) => s.id === spaceId);
  if (!space) return [];
  const seen = new Set<string>();
  const stops: Array<{ objectId: string; line: string }> = [];
  for (const object of space.objects as MuseumObject[]) {
    const ex = EXHIBITS[object.exhibit];
    if (!ex || seen.has(ex.id)) continue;
    seen.add(ex.id);
    stops.push({ objectId: object.id, line: `${ex.title} (${ex.year}). ${ex.tagline} ${ex.description}`.trim() });
  }
  return stops;
}

function useGreeting() {
  useEffect(() => {
    const t = setTimeout(() => {
      if (!a().bubble) {
        a().say({
          text: a().clippyMode
            ? "Welcome to 2046! I'm your guide, and I will be talking all night!"
            : "Welcome to 2046! I'm your guide. Click me if you need anything.",
        });
      }
    }, 900);
    return () => clearTimeout(t);
  }, []);
}

const ICONS = {
  pin: "M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z",
  chat: "M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
  flag: "M5 2h2v20H5V2Zm3 1h11l-2.5 4.5L19 12H8V3Z",
  mute: "M3 9h4l5-4v14l-5-4H3V9Zm13.6.2 1.4-1.4 2 2 2-2 1.4 1.4-2 2 2 2-1.4 1.4-2-2-2 2-1.4-1.4 2-2-2-2Z",
  send: "M3 20.5 21 12 3 3.5 3 10l12 2-12 2v6.5Z",
};
