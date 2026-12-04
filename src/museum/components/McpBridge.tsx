"use client";
/**
 * Browser half of the MCP bridge. Every tab gets a random visitor id, publishes a
 * small presence snapshot, drains commands queued by an AI client and applies them
 * through the very same actions the guide uses. A `?mcp=` deep link works too.
 */
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { buildTourPlan } from "@/ai/tourPlanner";
import { listStickers } from "@/ai/museumCorpus";
import { endTour, exhibitBubble, startTour } from "@/assistant/actions";
import { nearestNode, walkTo } from "@/assistant/travel";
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
import { catchPenguin } from "@/penguin/control";
import type { MuseumObject } from "@/museum/types";
import { closeUpShift, useAssistantStore } from "@/store/assistantStore";
import { useBookStore } from "@/store/bookStore";
import { CRACKED, MOUNT_SMASHED, SMASHED, useBreakStore } from "@/store/breakStore";
import { useCollectionStore } from "@/store/collectionStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { usePenguinStore } from "@/store/penguinStore";
import { useViewStore } from "@/store/viewStore";
import type { NavGraph } from "../waypoints";

const VISITOR_KEY = "museum-mcp-visitor";
const POLL_MS = 1200;
const DEMO_PROMPT =
  "Using the museum MCP tools, take me to the 2006–2015 room, open the smartphone close-up and tell me what it is.";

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
    stickerCount: useCollectionStore.getState().stickers.length,
    stickerTotal: listStickers(layout).length,
    touring: Boolean(useAssistantStore.getState().tour),
    brokenCount: useBreakStore.getState().smashed,
    penguinPhase: usePenguinStore.getState().phase,
    penguinFound: usePenguinStore.getState().found,
  });
}

export function McpBridge({ graph }: { graph: NavGraph }) {
  const [visitor, setVisitor] = useState("");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");

  const apply = useCallback(
    async (command: MuseumCommand) => {
      const layout = useLayoutStore.getState().layout;
      const say = useAssistantStore.getState().say;
      switch (command.kind) {
        case "navigate": {
          const target =
            graph[`${command.roomId}-0`]?.id ??
            Object.values(graph).find((node) => node.spaceId === command.roomId)?.id;
          if (!target) return;
          if (await walkTo(graph, target)) {
            say({ text: `An AI asked me to bring you here: ${graph[target].label}.`, priority: "essential" });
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
          const found = findItem(layout, command.objectId);
          if (!found || found.kind !== "object") return;
          const object = found.item as MuseumObject;
          if (object.game) {
            say({ text: "Nope! The penguin exhibit is protected by a barrier." });
            return;
          }
          const store = useBreakStore.getState();
          const level = store.damage[command.objectId] ?? 0;
          const max = object.surface === "floor" ? MOUNT_SMASHED : SMASHED;
          const next = Math.min(level + 1, max);
          if (next <= level) return;
          store.damageTo(command.objectId, next);
          say({
            text:
              next === CRACKED
                ? "Crack! That exhibit will need repair."
                : next === SMASHED
                  ? "Smash! One of a kind… gone."
                  : "Even the stand gave way.",
          });
          return;
        }
        case "repair": {
          const store = useBreakStore.getState();
          store.setActive(false);
          store.repairAll();
          say({ text: "All better — every exhibit is repaired." });
          return;
        }
        case "break-mode":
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
            const found = findItem(layout, command.objectId);
            if (found?.kind === "object") {
              const object = found.item as MuseumObject;
              if (object.surface === "floor") {
                origin = { ...floorToWorld(layout, found.space, object.x, object.y), spaceId: found.space.id };
              }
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
          // He can jump away between the tool call and the catch: retry briefly
          // through the game's direct hook rather than a click break mode swallows.
          let caught = false;
          for (let i = 0; i < 16 && !caught; i += 1) {
            if (usePenguinStore.getState().hidingIn) caught = catchPenguin();
            if (!caught) await new Promise((resolve) => setTimeout(resolve, 400));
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
      {open && (
        <div className="mcp__panel">
          <strong>Let an AI drive your visit</strong>
          <p>Connect your MCP client, then paste this visitor id when a tool asks for it.</p>
          <div className="mcp__row">
            <code>{visitor || "…"}</code>
            <button onClick={() => void copy(visitor, "id")} aria-label="Copy visitor id">
              {copied === "id" ? "Copied" : "Copy"}
            </button>
          </div>
          <p>Try asking:</p>
          <div className="mcp__row">
            <code className="mcp__prompt">{DEMO_PROMPT}</code>
            <button onClick={() => void copy(DEMO_PROMPT, "prompt")} aria-label="Copy demo prompt">
              {copied === "prompt" ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
      <button
        className="mcp__chip"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Connect your AI"
        title="Connect your AI"
      >
        AI
      </button>
    </div>
  );
}
