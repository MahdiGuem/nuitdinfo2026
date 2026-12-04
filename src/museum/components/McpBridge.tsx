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
import { focusFor } from "@/museum/focus";
import type { MuseumObject } from "@/museum/types";
import { closeUpShift, useAssistantStore } from "@/store/assistantStore";
import { useBookStore } from "@/store/bookStore";
import { useCollectionStore } from "@/store/collectionStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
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
