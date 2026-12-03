/**
 * The Guide assistant's "brains". These two functions are the ONLY API the UI calls;
 * signatures are kept exactly as agreed with the partner UI.
 *
 * Real data: EXHIBITS + museum.layout.json via src/ai/*. AI is optional —
 * everything still works (answer + tour) with no key, no network, no invented facts.
 */
import { TourIntentOutput } from "@/ai/tools";
import { buildMuseumContext } from "@/ai/context";
import { buildTourPlan, parseTourIntentLocally } from "@/ai/tourPlanner";
import { useCollectionStore } from "@/store/collectionStore";
import { useLayoutStore } from "@/store/layoutStore";
import { useViewStore } from "@/store/viewStore";
import type { Layout } from "@/museum/types";

/** What the visitor is doing when they ask something. */
export interface AssistantContext {
  /** Nav node the visitor stands on. */
  nodeId: string;
  /** Layout object being looked at in close-up, if any. */
  objectId: string | null;
  /** Its exhibit content id, if any. */
  exhibitId: string | null;
}

/** One stop of a guided tour: a layout object (exhibit) to walk to and present. */
export interface TourStop {
  objectId: string;
  /** What the assistant says there. Defaults to the exhibit's tagline + description. */
  line?: string;
}

export interface TourPlan {
  /** Said before setting off. */
  intro: string;
  stops: TourStop[];
}

/** Honest, non-fabricating fallback: the AI answer is the only real answer. */
const UNAVAILABLE = "I can't answer that right now. Please try again in a moment.";

/** "Talk": answer a free-form question, grounded in the real museum. */
export async function askAssistant(question: string, ctx: AssistantContext): Promise<string> {
  const view = useViewStore.getState();
  const layout = useLayoutStore.getState().layout;
  const stickers = useCollectionStore.getState().stickers;
  const museumContext = buildMuseumContext({
    layout,
    nodeId: ctx.nodeId || view.nodeId,
    yaw: view.yaw,
    moving: view.moving,
    inspectedId: ctx.objectId,
    collectedStickerIds: stickers,
    discoveredExhibitIds: [],
    discoveredRoomIds: [],
    editing: false,
  });

  try {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode: "ask",
        question,
        context: museumContext,
        history: [{ kind: ctx.exhibitId ? "exhibit-inspected" : "ask", id: ctx.exhibitId ?? undefined }],
      }),
    });
    if (!res.ok || !res.body) return UNAVAILABLE;
    // Consume the provider stream. No local answer generator: never fabricate.
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let answer = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
      }
      answer += decoder.decode();
    } finally {
      reader.releaseLock?.();
    }
    return answer.trim() || UNAVAILABLE;
  } catch {
    return UNAVAILABLE;
  }
}

/**
 * "Guided tour": turn the visitor's wish into real stops. The AI only parses the
 * request; every stop is an object id from the layout passed in by the UI.
 */
export async function planTour(request: string, layout: Layout): Promise<TourPlan> {
  try {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "tour", question: request }),
    });
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; intent?: unknown };
      const parsed = TourIntentOutput.safeParse(data.intent);
      if (parsed.success) {
        const i = parsed.data;
        return buildTourPlan(
          { yearMin: i.yearMin, yearMax: i.yearMax, maxStops: i.maxStops, focusExhibitIds: i.focusExhibitIds, reason: i.reason },
          layout,
        );
      }
    }
  } catch {
    // offline / no key -> local parser, same real-data planner
  }
  return buildTourPlan(parseTourIntentLocally(request), layout);
}
