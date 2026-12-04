"use client";
/**
 * Browser half of the MCP bridge. Every tab gets a random visitor id, publishes a
 * small presence snapshot, drains commands queued by an AI client and applies them
 * through the very same actions the guide uses. A `?mcp=` deep link works too.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { buildTourPlan } from "@/ai/tourPlanner";
import { allStickerIds } from "@/data/rewards";
import { endTour, exhibitBubble, startTour } from "@/assistant/actions";
import { nearestNode, wait, walkTo } from "@/assistant/travel";
import { applyBreak } from "@/break/apply";
import {
  decodeCommands,
  MuseumCommandSchema,
  VisitorIdSchema,
  VisitorSnapshotSchema,
  type MuseumCommand,
} from "@/mcp/commands";
import { PERSPECTIVE } from "@/museum/camera";
import { floorToWorld } from "@/museum/geometry";
import { focusFor } from "@/museum/focus";
import { handGesture } from "@/museum/components/Hands";
import { catchPenguin, penguinPosition } from "@/penguin/control";
import type { Layout, MuseumObject, SpaceDef } from "@/museum/types";
import { closeUpShift, useAssistantStore } from "@/store/assistantStore";
import { useBookStore } from "@/store/bookStore";
import { useBreakStore } from "@/store/breakStore";
import { useCollectionStore } from "@/store/collectionStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { isProtected, protectedLine } from "@/break/targets";
import { usePenguinStore } from "@/store/penguinStore";
import { cameraMs } from "@/store/settingsStore";
import { useViewStore } from "@/store/viewStore";
import type { NavGraph } from "../waypoints";

const VISITOR_KEY = "museum-mcp-visitor";
const POLL_MS = 1200;
const DEMO_PROMPT =
  "Using the museum MCP tools, take me to the 2046 room, open the crash ship close-up and tell me what it is.";

function visitorId(): string {
  let id = sessionStorage.getItem(VISITOR_KEY) ?? "";
  if (!VisitorIdSchema.safeParse(id).success) {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    id = Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 24);
    sessionStorage.setItem(VISITOR_KEY, id);
  }
  return id;
}

function snapshot(graph: NavGraph) {
  const view = useViewStore.getState();
  const layout = useLayoutStore.getState().layout;
  const spaceId = graph[view.nodeId]?.spaceId;
  return VisitorSnapshotSchema.parse({
    nodeId: view.nodeId,
    roomId: spaceId && spaceId !== layout.hallway.id ? spaceId : null,
    inspectedId: view.inspectedId,
    // Exact book progress (placed stickers + mini-game rewards); smash mode unlocks at total.
    stickerCount: allStickerIds(layout).filter((id) => useCollectionStore.getState().has(id)).length,
    stickerTotal: allStickerIds(layout).length,
    touring: Boolean(useAssistantStore.getState().tour),
    brokenCount: useBreakStore.getState().smashed,
    penguinPhase: usePenguinStore.getState().phase,
    penguinFound: usePenguinStore.getState().found,
  });
}

/** Smash mode is the reward for a full sticker book, for AI clients too (same rule as the bat button). */
const smashUnlocked = (layout: Layout) => allStickerIds(layout).every((id) => useCollectionStore.getState().has(id));
const SMASH_LOCKED = "Smash mode is locked. Find every sticker first!";

const SETTLE_MS = 120;

async function revealRoom(graph: NavGraph, roomId: string): Promise<boolean> {
  const target = graph[`${roomId}-0`]?.id ?? Object.values(graph).find((node) => node.spaceId === roomId)?.id;
  if (!target) return false;
  const ok = await walkTo(graph, target);
  useViewStore.getState().unfocus();
  await wait(cameraMs() + SETTLE_MS);
  return ok;
}

async function revealObject(
  graph: NavGraph,
  layout: Layout,
  objectId: string,
): Promise<{ object: MuseumObject; space: SpaceDef } | undefined> {
  const found = findItem(layout, objectId);
  if (!found || found.kind !== "object") return undefined;
  const object = found.item as MuseumObject;
  const focus = focusFor(layout, found.space, object, PERSPECTIVE, closeUpShift());
  const node = nearestNode(graph, found.space.id, focus.x, focus.z);
  if (node) await walkTo(graph, node);
  useViewStore.getState().unfocus();
  await wait(cameraMs() + SETTLE_MS);
  return { object, space: found.space };
}

async function revealPenguin(graph: NavGraph): Promise<boolean> {
  const p = penguinPosition();
  if (!p || usePenguinStore.getState().phase === "off") return false;
  const node = nearestNode(graph, p.spaceId, p.x, p.z);
  if (node) await walkTo(graph, node);
  useViewStore.getState().unfocus();
  await wait(cameraMs() + SETTLE_MS);
  return true;
}

export function McpBridge({ graph }: { graph: NavGraph }) {
  const [visitor, setVisitor] = useState("");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");

  const barrierSaid = useRef(0);
  const apply = useCallback(
    async (command: MuseumCommand) => {
      const layout = useLayoutStore.getState().layout;
      const say = useAssistantStore.getState().say;
      switch (command.kind) {
        case "navigate": {
          if (await revealRoom(graph, command.roomId)) {
            say({ text: `An AI asked me to bring you here.`, priority: "essential" });
          }
          return;
        }
        case "focus": {
          const found = findItem(layout, command.objectId);
          if (!found || found.kind !== "object") return;
          const object = found.item as MuseumObject;
          const focus = focusFor(layout, found.space, object, PERSPECTIVE, closeUpShift());
          const target = nearestNode(graph, found.space.id, focus.x, focus.z);
          if (target) await walkTo(graph, target);
          useViewStore.getState().focusOn(object.id, focus);
          await wait(cameraMs());
          useBookStore.getState().close();
          const bubble = exhibitBubble(object.id);
          if (bubble) say(bubble);
          return;
        }
        case "tour": {
          const plan = buildTourPlan(
            {
              yearMin: command.yearMin,
              yearMax: command.yearMax,
              maxStops: command.maxStops,
              focusExhibitIds: [],
              reason: "MCP client request",
            },
            layout,
          );
          startTour(graph, plan);
          return;
        }
        case "stop":
          endTour();
          return;
        case "unfocus":
          useViewStore.getState().unfocus();
          return;
        case "break": {
          if (!smashUnlocked(layout)) return say({ text: SMASH_LOCKED });
          const found = findItem(layout, command.objectId);
          if (!found || found.kind !== "object") return;
          const object = found.item as MuseumObject;
          if (isProtected(object)) {
            say({ text: protectedLine(object) });
            return;
          }
          // Reveal the target in its room first, then hit it like a player swing.
          await revealObject(graph, layout, command.objectId);
          useViewStore.getState().unfocus();
          await wait(cameraMs());
          handGesture("swing");
          const result = applyBreak(command.objectId, barrierSaid);
          if (result.ok && result.kind === "cracked") say({ text: "Crack! That exhibit will need repair." });
          else if (result.ok && result.kind === "mount") say({ text: "Even the stand gave way." });
          // "smashed" already speaks through applyBreak's own reaction.
          return;
        }
        case "repair": {
          const store = useBreakStore.getState();
          store.setActive(false);
          store.repairAll();
          useViewStore.getState().unfocus();
          say({ text: "All better — every exhibit is repaired." });
          return;
        }
        case "break-mode":
          if (command.active && !smashUnlocked(layout)) return say({ text: SMASH_LOCKED });
          if (useBreakStore.getState().active === command.active) return; // already that way: nothing to announce
          useBreakStore.getState().setActive(command.active);
          say({
            text: command.active ? "Bat ready — click an exhibit yourself to hit it." : "Bat put away. The museum is safe again.",
          });
          return;
        case "release-penguin": {
          const penguin = usePenguinStore.getState();
          if (penguin.phase !== "off") {
            say({ text: "The penguin is already loose!" });
            return;
          }
          let origin: { x: number; z: number; spaceId: string } | undefined;
          if (command.objectId) {
            const revealed = await revealObject(graph, layout, command.objectId);
            if (revealed && revealed.object.game === "penguin") {
              const object = revealed.object;
              // Show the stand, then pop him out of it.
              const focus = focusFor(layout, revealed.space, object, PERSPECTIVE, closeUpShift());
              useViewStore.getState().focusOn(object.id, focus);
              await wait(cameraMs());
              if (object.surface === "floor") {
                origin = { ...floorToWorld(layout, revealed.space, object.x, object.y), spaceId: revealed.space.id };
              }
              useViewStore.getState().unfocus();
              await wait(cameraMs());
            }
          }
          penguin.start(origin);
          say({ text: "I let the penguin out! Catch him before he finds a hiding spot." });
          return;
        }
        case "catch-penguin": {
          if (usePenguinStore.getState().phase === "off") {
            say({ text: "There's no penguin chase running right now." });
            return;
          }
          // Walk to where he is hiding so the catch is visible, then try.
          await revealPenguin(graph);
          let caught = false;
          for (let i = 0; i < 4 && !caught; i += 1) {
            const penguin = usePenguinStore.getState();
            if (penguin.phase === "hiding" && penguin.hidingIn) caught = catchPenguin();
            if (!caught) await wait(400);
          }
          if (!caught) say({ text: "He slipped away before I could catch him — ask again when he's hiding." });
          return;
        }
        case "stop-penguin":
          usePenguinStore.getState().stop();
          say({ text: "That's enough — the penguin is back on his stand." });
          return;
      }
    },
    [graph],
  );

  useEffect(() => {
    const id = visitorId();
    setVisitor(id);

    // Deep link: /?mcp=<base64 commands> executes once, then cleans the URL.
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("mcp");
    if (encoded) {
      const commands = decodeCommands(encoded);
      params.delete("mcp");
      params.delete("visitor");
      const query = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
      if (commands) void (async () => { for (const command of commands) await apply(command); })();
    }

    let alive = true;
    let busy = false;
    const poll = async () => {
      if (!alive || busy || document.hidden) return;
      busy = true;
      try {
        const response = await fetch("/api/mcp/commands", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ visitor: id, snapshot: snapshot(graph) }),
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { commands?: unknown };
        const parsed = z.array(MuseumCommandSchema).safeParse(data.commands ?? []);
        if (parsed.success) for (const command of parsed.data) await apply(command);
      } catch {
        // Offline: the page keeps working; the next poll retries.
      } finally {
        busy = false;
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [apply, graph]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const copy = async (value: string, what: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
    } catch {
      setCopied("");
    }
  };

  return (
    <div className="mcp">
      <button
        className="mcp__chip"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label="MCP"
        title="MCP"
      >
        MCP
      </button>
      {open && (
        <div className="settings-screen" role="dialog" aria-label="MCP" onClick={() => setOpen(false)}>
          <div className="settings-screen__inner" onClick={(e) => e.stopPropagation()}>
            <header className="settings-screen__head">
              <h2>MCP</h2>
              <button className="settings-screen__close" onClick={() => setOpen(false)} aria-label="Close">
                ×
              </button>
            </header>

            <section className="settings-group">
              <h3>Your visitor id</h3>
              <div className="settings-row">
                <span>
                  <strong className="mcp__code">{visitor || "…"}</strong>
                  <small>Connect your MCP client, then paste this id when a tool asks for it.</small>
                </span>
                <button className="settings-action" onClick={() => void copy(visitor, "id")} disabled={!visitor}>
                  {copied === "id" ? "Copied" : "Copy"}
                </button>
              </div>
            </section>

            <section className="settings-group">
              <h3>Try asking</h3>
              <div className="settings-row">
                <span>
                  <small className="mcp__prompt">{DEMO_PROMPT}</small>
                </span>
                <button className="settings-action" onClick={() => void copy(DEMO_PROMPT, "prompt")}>
                  {copied === "prompt" ? "Copied" : "Copy"}
                </button>
              </div>
            </section>

            <section className="settings-group">
              <h3>What it can do</h3>
              <div className="settings-row">
                <span>
                  <strong>Drive your visit</strong>
                  <small>Walk you to a room, open an exhibit, find the stickers. You see every move, and the guide says what is happening.</small>
                </span>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
