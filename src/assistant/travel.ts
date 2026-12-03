/** Walking the visitor somewhere along the nav graph, one viewpoint at a time. */
import type { NavGraph } from "@/museum/waypoints";
import { cameraMs } from "@/store/settingsStore";
import { useViewStore } from "@/store/viewStore";

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Shortest list of node ids from `from` to `to` (excluding `from`), or [] if unreachable/same. */
export function pathBetween(graph: NavGraph, from: string, to: string): string[] {
  if (from === to || !graph[from] || !graph[to]) return [];
  const prev: Record<string, string> = { [from]: from };
  const queue = [from];
  while (queue.length) {
    const id = queue.shift()!;
    if (id === to) break;
    for (const next of graph[id].links) {
      if (!(next in prev)) {
        prev[next] = id;
        queue.push(next);
      }
    }
  }
  if (!(to in prev)) return [];
  const path: string[] = [];
  for (let id = to; id !== from; id = prev[id]) path.unshift(id);
  return path;
}

/** Nav node of a space closest to a world point (hallway objects belong to the nearest slot). */
export function nearestNode(graph: NavGraph, spaceId: string, x: number, z: number): string | undefined {
  let best: string | undefined;
  let bestD = Infinity;
  for (const n of Object.values(graph)) {
    if (n.spaceId !== spaceId) continue;
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) [best, bestD] = [n.id, d];
  }
  return best;
}

let walkToken = 0;

/**
 * Walk to a node step by step. Resolves true on arrival, false if interrupted
 * (the visitor moved by themselves, or another walk started).
 */
export async function walkTo(graph: NavGraph, targetId: string): Promise<boolean> {
  const token = ++walkToken;
  const v = useViewStore.getState;
  if (v().focus) {
    v().unfocus();
    await wait(cameraMs());
  }
  for (const id of pathBetween(graph, v().nodeId, targetId)) {
    if (token !== walkToken) return false;
    v().goTo(graph[v().nodeId], graph[id]);
    await wait(cameraMs() + 60);
    if (v().nodeId !== id) return false; // the visitor took over
  }
  return token === walkToken;
}
