"use client";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { EditorPanel } from "@/editor/EditorPanel";
import { useEditorDrag } from "@/editor/useEditorDrag";
import { useAssistantStore } from "@/store/assistantStore";
import { useBreakStore } from "@/store/breakStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useDecathlonStore } from "@/store/decathlonStore";
import { useEditorStore } from "@/store/editorStore";
import { useLayoutStore } from "@/store/layoutStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useViewStore } from "@/store/viewStore";
import { Assistant } from "./components/Assistant";
import { BreakMode } from "./components/BreakMode";
import { Decathlon } from "./components/decathlon/Decathlon";
import { TitleScreen } from "./components/TitleScreen";
import { EndScreen } from "./components/EndScreen";
import { ROOM_ID } from "@/decathlon/cinematic";
import { RightHand } from "./components/Hands";
import { Hud } from "./components/Hud";
import { Penguin } from "./components/Penguin";
import { McpBridge } from "./components/McpBridge";
import { InspectPanel } from "./components/InspectPanel";
import { SpaceView } from "./components/SpaceView";
import { StickerBook } from "./components/StickerBook";
import { EYE_HEIGHT, PERSPECTIVE, PITCH } from "./camera";
import { HoldRing } from "./components/HoldRing";
import { playLayout } from "./geometry";
import { isRoom } from "./types";
import { buildNavGraph, hallNodeId } from "./waypoints";

/** Rooms further than this many slots from the visitor are not rendered. */
const RENDER_SLOT_RADIUS = 2;

export default function Scene() {
  const [mounted, setMounted] = useState(false);
  const fullLayout = useLayoutStore((s) => s.layout);
  const stickers = useCollectionStore((s) => s.stickers);
  const nodeId = useViewStore((s) => s.nodeId);
  const yaw = useViewStore((s) => s.yaw);
  const focus = useViewStore((s) => s.focus);
  const editing = useEditorStore((s) => s.enabled);
  const dragging = useEditorStore((s) => s.draggingId !== null);
  const muted = useAssistantStore((s) => s.muted);
  const breaking = useBreakStore((s) => s.active) && !editing;
  const moveMs = useSettingsStore((s) => (s.animateCamera ? s.moveMs : 0));
  const textScale = useSettingsStore((s) => s.textScale);
  const calm = useSettingsStore((s) => s.calm);
  const cinematic = useDecathlonStore((s) => s.phase !== "off") && !editing;
  const started = useDecathlonStore((s) => s.started) || editing;
  // Until the spotlight finds the socks on the first visit, the Decathlon room is pitch black (even seen from the hall).
  const roomDark = useDecathlonStore((s) => !s.seen && !s.spot) && !editing;

  // Secret rooms join the museum once their sticker is collected (all of them in the editor).
  const layout = useMemo(() => {
    const play = playLayout(fullLayout, (id) => editing || stickers.includes(id));
    if (!roomDark) return play;
    return { ...play, rooms: play.rooms.map((r) => (r.id === ROOM_ID ? { ...r, theme: DARK_ROOM, objects: [] } : r)) };
  }, [fullLayout, stickers, editing, roomDark]);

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

  // Standing at the node, or close-up on an exhibit (level gaze at its height).
  // Same transform function list either way, so the CSS transition interpolates smoothly.
  const cam = focus ? { x: focus.x, z: focus.z, eye: focus.eye, pitch: 0 } : { x: node.x, z: node.z, eye: EYE_HEIGHT, pitch: PITCH };
  const camera = `translateZ(${PERSPECTIVE}px) rotateX(${cam.pitch}deg) rotateY(${-yaw}deg) translate3d(${-cam.x}px, ${cam.eye}px, ${-cam.z}px)`;

  return (
    <div className={`museum ${editing ? "is-editing" : ""} ${dragging ? "is-dragging" : ""} ${focus ? "is-focused" : ""} ${breaking ? "is-breaking" : ""} ${cinematic ? "is-cinematic" : ""} ${started ? "" : "is-prestart"} ${calm ? "is-calm" : ""}`} style={{ "--text-scale": textScale } as CSSProperties}>
      <div className="stage" style={{ perspective: PERSPECTIVE }}>
        <div className="world" style={{ transform: camera, transitionDuration: `${moveMs}ms` }}>
          <SpaceView layout={layout} space={layout.hallway} />
          {visibleRooms.map((r) => (
            <SpaceView key={r.id} layout={layout} space={r} />
          ))}
          {!editing && <Penguin graph={graph} />}
        </div>
      </div>
      {/* While close-up: clicking anywhere walks back to the room viewpoint. */}
      {focus && <div className="focus-catcher" onClick={() => useViewStore.getState().unfocus()} />}
      <Hud graph={graph} />
      <HoldRing />
      {/* The guide presents exhibits in close-up; the details card is the fallback while she's muted. */}
      {editing ? <EditorPanel currentSpaceId={node.spaceId} /> : (
        <>
          {muted && <InspectPanel />}
          <Assistant graph={graph} />
          <BreakMode />
          <Decathlon graph={graph} />
          <RightHand />
        </>
      )}
      <StickerBook layout={fullLayout} />
      {!editing && <McpBridge graph={graph} />}
      {!started && <TitleScreen />}
      <EndScreen />
    </div>
  );
}

const DARK_ROOM = { wall: "#050507", wallTrim: "#08080c", floor: "#020203", ceiling: "#000000", accent: "#111111" };

const spaceOf = (layout: ReturnType<typeof useLayoutStore.getState>["layout"], id: string) =>
  id === layout.hallway.id ? layout.hallway : layout.rooms.find((r) => r.id === id)!;

const slotOfHall = (nodeId: string) => Number(nodeId.replace("hall-", "")) || 0;
