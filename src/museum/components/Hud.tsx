"use client";
import { useEffect } from "react";
import { inCinematic } from "@/store/decathlonStore";
import { useBookStore } from "@/store/bookStore";
import { useViewStore } from "@/store/viewStore";
import { angleDelta, yawTowards } from "../geometry";
import type { NavGraph, NavNode } from "../waypoints";
import { BreakButton } from "./BreakButton";
import { PenguinButton } from "./PenguinButton";
import { SettingsMenu } from "./SettingsMenu";

/** A link counts as "ahead"/"behind" within this angle of the facing direction. */
const AHEAD_DEG = 50;

/** Where you can walk from here, relative to where you're looking. */
function moves(node: NavNode | undefined, graph: NavGraph, yaw: number) {
  const links = (node?.links ?? []).map((id) => ({ to: graph[id], rel: angleDelta(yaw, yawTowards(node!, graph[id])) }));
  const ahead = links.filter((l) => Math.abs(l.rel) < AHEAD_DEG).sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel))[0]?.to;
  const behind = links.filter((l) => Math.abs(l.rel) > 180 - AHEAD_DEG).sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel))[0]?.to;
  return { ahead, behind };
}

const ARROW = "M50 8 L92 58 L68 58 L68 92 L32 92 L32 58 L8 58 Z";

function PadButton({ dir, enabled, onClick, label }: { dir: "up" | "down" | "left" | "right"; enabled: boolean; onClick: () => void; label: string }) {
  return (
    <button className={`pad__btn pad__btn--${dir}`} disabled={!enabled} onClick={onClick} aria-label={label}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <path d={ARROW} />
      </svg>
    </button>
  );
}

export function Hud({ graph }: { graph: NavGraph }) {
  const nodeId = useViewStore((s) => s.nodeId);
  const yaw = useViewStore((s) => s.yaw);
  const focused = useViewStore((s) => s.focus !== null);
  const node = graph[nodeId];
  const { ahead, behind } = moves(node, graph, yaw);
  const v = useViewStore.getState;

  useKeyboard(node, graph);

  return (
    <div className="hud">
      <SettingsMenu />
      <div className="hud__tools">
        <PenguinButton />
        <BreakButton />
      </div>

      {/* Arrow-key layout: forward on top; turn left, step back, turn right below. Always shown, faded when unavailable. */}
      {/* The pad is tilted back in perspective so the arrows look like they lie on the floor. */}
      <nav className={`pad ${focused ? "is-hidden" : ""}`} aria-label="Movement">
        <div className="pad__floor">
          <PadButton dir="up" label="Walk forward" enabled={!!ahead} onClick={() => ahead && v().goTo(node, ahead)} />
          <PadButton dir="left" label="Turn left" enabled onClick={() => v().turn(90)} />
          <PadButton dir="down" label="Go back" enabled={!!behind} onClick={() => behind && v().goTo(node, behind, v().yaw)} />
          <PadButton dir="right" label="Turn right" enabled onClick={() => v().turn(-90)} />
        </div>
      </nav>
    </div>
  );
}

function useKeyboard(node: NavNode | undefined, graph: NavGraph) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!node || (e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      if (useBookStore.getState().open) return; // the book handles its own keys
      if (inCinematic()) return; // title screen or a scripted scene: the script moves the camera
      const v = useViewStore.getState();
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "q", "d", "w", "z", "s", "Escape"];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      if (v.focus) return v.unfocus(); // any movement key leaves the close-up
      const { ahead, behind } = moves(node, graph, v.yaw);
      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "q":
          return v.turn(90);
        case "ArrowRight":
        case "d":
          return v.turn(-90);
        case "ArrowUp":
        case "w":
        case "z":
          return ahead && v.goTo(node, ahead);
        case "ArrowDown":
        case "s":
          return behind && v.goTo(node, behind, v.yaw);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [node, graph]);
}
