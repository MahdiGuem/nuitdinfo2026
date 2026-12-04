"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { exhibitBubble, guidedTour, takeMeSomewhere, talk } from "@/assistant/actions";
import { INTRUSION_LEVELS, SPRITES, useAssistantStore, type Bubble, type Pose } from "@/store/assistantStore";
import { emitAssistantEvent, subscribeAssistantEvents, type AssistantEvent } from "@/assistant/events";
import { startTour } from "@/assistant/actions";
import { EXHIBITS } from "@/data/exhibits";
import { useLayoutStore } from "@/store/layoutStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useBookStore } from "@/store/bookStore";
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
  const collapsed = useAssistantStore((s) => s.collapsed);
  const orbsOpen = useAssistantStore((s) => s.orbsOpen);
  const bubble = useAssistantStore((s) => s.bubble);
  const thinking = useAssistantStore((s) => s.thinking);
  const lineId = useAssistantStore((s) => s.lineId);
  const [shown, setShown] = useState(0);

  usePresentExhibits();
  useGreeting();
  useGuideEvents(graph);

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

      <div className={`assistant ${muted ? "is-away" : ""} ${orbsOpen ? "is-menu" : ""} ${collapsed ? "is-compact" : ""} ${clippyMode ? "is-clippy" : ""}`} aria-hidden={muted}>
        <button className="assistant__body" onClick={() => a().setOrbs(!orbsOpen)} aria-label="Your guide" tabIndex={muted ? -1 : 0}>
          <Sprite pose={pose} talking={typing} />
          {clippyMode && <span className="assistant__clippy" aria-hidden="true">📎</span>}
        </button>
        <button
          className="assistant__expand"
          onClick={() => useAssistantStore.setState({ collapsed: !collapsed })}
          aria-label={collapsed ? "Expand guide" : "Reduce guide"}
          title={collapsed ? "Expand guide" : "Reduce guide"}
        >
          {collapsed ? "+" : "–"}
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
    if (b) {
      st.say(b);
      emitAssistantEvent({ type: "exhibit-focused", objectId: inspectedId });
    }
  }, [inspectedId]);
}

/** One subscriber turns real app events into graded, fun interventions. */
function useGuideEvents(graph: NavGraph) {
  const seen = useRef<Set<string>>(new Set());
  const clippyMode = useAssistantStore((s) => s.clippyMode);

  useEffect(() => {
    const handle = (event: AssistantEvent) => {
      const st = a();
      if (st.muted) return;
      if (useBookStore.getState().open) return;
      if (st.tour && event.type !== "exhibit-focused") return;
      const level = INTRUSION_LEVELS.indexOf(st.clippyMode ? "talkative" : st.intrusion);

      switch (event.type) {
        case "greeting":
          a().say({
            text: st.clippyMode
              ? "📎 It looks like you're trying to explore a museum! I will HELP!"
              : "Welcome to 2046! I'm your guide. Click me if you need anything.",
          });
          break;
        case "room-entered": {
          if (level < 1) break;
          const choice = st.clippyMode
            ? {
                label: "Show me this room's exhibits",
                run: () => {
                  const stops = roomStops(event.spaceId);
                  if (stops.length) startTour(graph, { intro: `Here's everything in ${event.label}.`, stops });
                },
              }
            : { label: "Guided tour", run: () => guidedTour(graph) };
          a().say({
            text: st.clippyMode
              ? `Ooh, ${event.label}! Let me show you EVERY exhibit in here!`
              : `You're in ${event.label}. Want me to talk you through it?`,
            tag: "hint",
            priority: "hint",
            autoHide: !st.clippyMode,
            choices: [choice],
          });
          break;
        }
        case "exhibit-focused":
          seen.current.add(event.objectId);
          break;
        case "sticker-collected":
          a().say({
            text: st.clippyMode
              ? `📎 WOW! ${event.count}/${event.total} stickers! You're DOING IT!`
              : `Another memory saved — ${event.count} of ${event.total} stickers.`,
            tag: "hint",
            priority: "hint",
            autoHide: true,
          });
          break;
        case "idle": {
          if (level < 2) break;
          const next = firstUnseenExhibit(seen.current);
          a().say({
            text: next
              ? `Your memories are fading… you haven't seen ${next} yet.`
              : "Still here? Collect the remaining stickers before the memories fade.",
            tag: "hint",
            priority: "hint",
            autoHide: true,
          });
          break;
        }
        default:
          break;
      }
    };
    return subscribeAssistantEvents(handle);
  }, [graph]);

  // Emit room + sticker + idle events from real store changes.
  useEffect(() => {
    const offView = useViewStore.subscribe((s, prev) => {
      if (s.nodeId === prev.nodeId) return;
      const node = graph[s.nodeId];
      if (node && !node.id.startsWith("hall-")) {
        emitAssistantEvent({ type: "room-entered", label: node.label, spaceId: node.spaceId });
      }
    });
    const layout = useLayoutStore.getState().layout;
    const total = allSpaces(layout).flatMap((space) => space.stickers).length;
    const offCollection = useCollectionStore.subscribe((s, prev) => {
      if (s.stickers.length > prev.stickers.length) {
        emitAssistantEvent({ type: "sticker-collected", count: s.stickers.length, total });
      }
    });
    return () => { offView(); offCollection(); };
  }, [graph]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => emitAssistantEvent({ type: "idle" }), clippyMode ? 12000 : 25000);
    };
    const events = ["pointermove", "keydown", "wheel", "touchstart"];
    reset();
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)); };
  }, [clippyMode]);
}

/** First real exhibition the visitor has not opened yet, for grounded idle nudges. */
function firstUnseenExhibit(seen: Set<string>): string | null {
  for (const ex of Object.values(EXHIBITS).sort((a, b) => a.year - b.year)) {
    if (!seen.has(ex.id)) return `${ex.title} (${ex.year})`;
  }
  return null;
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
      if (!a().bubble) emitAssistantEvent({ type: "greeting" });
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
