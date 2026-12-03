"use client";
import { useViewStore } from "@/store/viewStore";
import { yawTowards } from "../geometry";
import type { NavGraph } from "../waypoints";

/** Chevrons lying on the floor around the current node, one per link. Lives in world space. */
export function NavArrows({ graph }: { graph: NavGraph }) {
  const nodeId = useViewStore((s) => s.nodeId);
  const moving = useViewStore((s) => s.moving);
  const node = graph[nodeId];
  if (!node) return null;

  return (
    <div className={`nav-arrows ${moving ? "is-hidden" : ""}`}>
      {node.links.map((id) => {
        const to = graph[id];
        const yaw = yawTowards(node, to);
        // Far enough ahead to be on screen (camera looks slightly down), never past the target.
        const full = Math.hypot(to.x - node.x, to.z - node.z);
        const dist = Math.min(Math.max(full * 0.6, 340), 420, full);
        return (
          <div
            key={id}
            className="nav-arrow-anchor"
            style={{ transform: `translate3d(${node.x}px, -10px, ${node.z}px) rotateY(${yaw}deg) translateZ(${-dist}px)` }}
          >
            <button
              className="nav-arrow"
              aria-label={`Go to ${to.label}`}
              onClick={() => useViewStore.getState().goTo(node, to)}
            >
              <svg viewBox="0 0 100 100" aria-hidden>
                <path d="M50 8 L92 58 L68 58 L68 92 L32 92 L32 58 L8 58 Z" />
              </svg>
              {to.spaceId !== node.spaceId && <span>{to.label}</span>}
            </button>
          </div>
        );
      })}
    </div>
  );
}
