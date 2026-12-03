"use client";
import { useEffect, useMemo } from "react";
import { useCollectionStore } from "@/store/collectionStore";
import { useEditorStore } from "@/store/editorStore";
import { useViewStore } from "@/store/viewStore";
import { allSpaces, angleDelta, yawTowards } from "../geometry";
import type { Layout } from "../types";
import type { NavGraph, NavNode } from "../waypoints";

/** Links that are off-screen get a chip on the screen edge. */
const IN_VIEW_DEG = 35;

export function Hud({ layout, graph }: { layout: Layout; graph: NavGraph }) {
  const nodeId = useViewStore((s) => s.nodeId);
  const yaw = useViewStore((s) => s.yaw);
  const moving = useViewStore((s) => s.moving);
  const turn = useViewStore((s) => s.turn);
  const collected = useCollectionStore((s) => s.stickers);
  const editing = useEditorStore((s) => s.enabled);
  const node = graph[nodeId];

  const allStickers = useMemo(() => allSpaces(layout).flatMap((s) => s.stickers), [layout]);
  const found = allStickers.filter((s) => collected.includes(s.id));

  const links = (node?.links ?? []).map((id) => {
    const to = graph[id];
    return { to, rel: angleDelta(yaw, yawTowards(node, to)) };
  });

  useKeyboard(node, graph);

  return (
    <div className="hud">
      <header className="hud__title">
        <strong>Museum of Humanity&apos;s Successes</strong>
        <span>2006 – 2046 · {node?.label}</span>
      </header>

      <div className="hud__collection" title="Stickers found">
        <div className="hud__stickers">
          {found.map((s) => (
            <img key={s.id} src={s.asset} alt="" />
          ))}
        </div>
        <span>
          {found.length}/{allStickers.length}
        </span>
        {found.length > 0 && !editing && (
          <button className="hud__reset" onClick={() => useCollectionStore.getState().reset()} title="Reset collection">
            ↺
          </button>
        )}
      </div>

      {!moving &&
        links
          .filter((l) => Math.abs(l.rel) > IN_VIEW_DEG)
          .map(({ to, rel }) => {
            const where = Math.abs(rel) > 135 ? "behind" : rel > 0 ? "left" : "right";
            return (
              <button
                key={to.id}
                className={`hud__edge hud__edge--${where}`}
                onClick={() => useViewStore.getState().goTo(node, to)}
              >
                {where === "left" ? "← " : where === "right" ? "" : "↓ "}
                {to.label}
                {where === "right" ? " →" : ""}
              </button>
            );
          })}

      <nav className="hud__turn">
        <button onClick={() => turn(90)} aria-label="Turn left">
          ⟲
        </button>
        <button onClick={() => turn(180)} aria-label="Turn around">
          ⤾
        </button>
        <button onClick={() => turn(-90)} aria-label="Turn right">
          ⟳
        </button>
      </nav>
    </div>
  );
}

function useKeyboard(node: NavNode | undefined, graph: NavGraph) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!node || (e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      const v = useViewStore.getState();
      switch (e.key) {
        case "ArrowLeft":
        case "a":
        case "q":
          v.turn(90);
          break;
        case "ArrowRight":
        case "d":
          v.turn(-90);
          break;
        case "ArrowDown":
        case "s":
          v.turn(180);
          break;
        case "ArrowUp":
        case "w":
        case "z": {
          const best = node.links
            .map((id) => ({ to: graph[id], rel: Math.abs(angleDelta(v.yaw, yawTowards(node, graph[id]))) }))
            .sort((a, b) => a.rel - b.rel)[0];
          if (best && best.rel < 50) v.goTo(node, best.to);
          break;
        }
        case "Escape":
          v.inspect(null);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [node, graph]);
}
