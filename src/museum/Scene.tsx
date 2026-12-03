"use client";
import { useEffect, useMemo, useState } from "react";
import { EditorPanel } from "@/editor/EditorPanel";
import { useEditorDrag } from "@/editor/useEditorDrag";
import { useEditorStore } from "@/store/editorStore";
import { useLayoutStore } from "@/store/layoutStore";
import { MOVE_MS, useViewStore } from "@/store/viewStore";
import { Hud } from "./components/Hud";
import { InspectPanel } from "./components/InspectPanel";
import { NavArrows } from "./components/NavArrows";
import { SpaceView } from "./components/SpaceView";
import { isRoom } from "./types";
import { buildNavGraph, hallNodeId } from "./waypoints";

/** Camera constants. Perspective must match the stage's CSS perspective. */
export const PERSPECTIVE = 800;
export const EYE_HEIGHT = 165;
export const PITCH = -10; // look slightly down so floor arrows are visible
/** Rooms further than this many slots from the visitor are not rendered. */
const RENDER_SLOT_RADIUS = 2;

export default function Scene() {
  const [mounted, setMounted] = useState(false);
  const layout = useLayoutStore((s) => s.layout);
  const nodeId = useViewStore((s) => s.nodeId);
  const yaw = useViewStore((s) => s.yaw);
  const editing = useEditorStore((s) => s.enabled);
  const dragging = useEditorStore((s) => s.draggingId !== null);

  const graph = useMemo(() => buildNavGraph(layout), [layout]);

  useEffect(() => {
    setMounted(true);
    const qs = new URLSearchParams(window.location.search);
    if (process.env.NODE_ENV === "development" && qs.has("edit")) useEditorStore.getState().setEnabled(true);
  }, []);

  // If the layout changes under us (editor), make sure we still stand on a valid node.
  useEffect(() => {
    if (!graph[nodeId]) useViewStore.setState({ nodeId: hallNodeId(0) });
  }, [graph, nodeId]);

  useEditorDrag();

  const node = graph[nodeId] ?? graph[hallNodeId(0)];
  if (!mounted || !node) return <div className="stage" />;

  const currentSlot = isRoom(spaceOf(layout, node.spaceId)) ? (spaceOf(layout, node.spaceId) as { slot: number }).slot : slotOfHall(node.id);
  const visibleRooms = layout.rooms.filter((r) => Math.abs(r.slot - currentSlot) <= RENDER_SLOT_RADIUS);

  const camera = `translateZ(${PERSPECTIVE}px) rotateX(${PITCH}deg) rotateY(${-yaw}deg) translate3d(${-node.x}px, ${EYE_HEIGHT}px, ${-node.z}px)`;

  return (
    <div className={`museum ${editing ? "is-editing" : ""} ${dragging ? "is-dragging" : ""}`}>
      <div className="stage" style={{ perspective: PERSPECTIVE }}>
        <div className="world" style={{ transform: camera, transitionDuration: `${MOVE_MS}ms` }}>
          <SpaceView layout={layout} space={layout.hallway} />
          {visibleRooms.map((r) => (
            <SpaceView key={r.id} layout={layout} space={r} />
          ))}
          <NavArrows graph={graph} />
        </div>
      </div>
      <Hud layout={layout} graph={graph} />
      {editing ? <EditorPanel currentSpaceId={node.spaceId} /> : <InspectPanel />}
    </div>
  );
}

const spaceOf = (layout: ReturnType<typeof useLayoutStore.getState>["layout"], id: string) =>
  id === layout.hallway.id ? layout.hallway : layout.rooms.find((r) => r.id === id)!;

const slotOfHall = (nodeId: string) => Number(nodeId.replace("hall-", "")) || 0;
