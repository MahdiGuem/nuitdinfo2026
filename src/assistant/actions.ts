/**
 * What the assistant does: the three orb actions (take me somewhere, talk, guided tour),
 * presenting an exhibit in close-up, and running a tour.
 */
import { isBroken } from "@/break/targets";
import { emitAssistantEvent } from "./events";
import { getExhibit } from "@/data/exhibits";
import { PERSPECTIVE } from "@/museum/camera";
import { focusFor } from "@/museum/focus";
import type { MuseumObject } from "@/museum/types";
import type { NavGraph } from "@/museum/waypoints";
import { hallNodeId } from "@/museum/waypoints";
import { closeUpShift, useAssistantStore, type Bubble, type Choice } from "@/store/assistantStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { cameraMs } from "@/store/settingsStore";
import { useViewStore } from "@/store/viewStore";
import { askAssistant, planTour, type TourPlan } from "./api";
import { nearestNode, wait, walkTo } from "./travel";

const a = useAssistantStore.getState;

/** Speech bubble presenting an exhibit (close-up). */
export function exhibitBubble(objectId: string, line?: string, choices?: Choice[]): Bubble | null {
  const found = findItem(useLayoutStore.getState().layout, objectId);
  if (!found || found.kind !== "object") return null;
  const ex = getExhibit((found.item as MuseumObject).exhibit);
  if (!ex) return null;
  return {
    title: `${ex.title} · ${ex.year}`,
    text: line ?? `${ex.tagline} ${ex.description}`,
    pose: "presenting",
    autoHide: false,
    tag: choices ? "tour" : "exhibit",
    choices,
  };
}

/* ───────── orb 1: take me somewhere ───────── */

export function takeMeSomewhere(graph: NavGraph) {
  const { layout } = useLayoutStore.getState();
  const here = useViewStore.getState().nodeId;
  const places = [
    { id: hallNodeId(0), name: "The entrance" },
    ...[...layout.rooms].sort((x, y) => x.years[0] - y.years[0]).map((r) => ({ id: `${r.id}-0`, name: r.name })),
  ].filter((p) => graph[p.id] && p.id !== here);

  a().say({
    text: "Where would you like to go?",
    pose: "showing",
    choices: places.map((p) => ({
      label: p.name,
      run: async () => {
        a().say({ text: `Follow me!`, pose: "showing", autoHide: false, tag: "walk" });
        const arrived = await walkTo(graph, p.id);
        // Don't overwrite a context hint (e.g. the room's exhibit guide) with a generic arrival line.
        if (arrived && a().bubble?.tag !== "hint") {
          a().say({ text: `Here we are: ${p.name}.`, pose: "presenting", priority: "hint" });
        }
        else a().hush("walk");
      },
    })),
  });
}

/* ───────── orb 2: talk ───────── */

export function talk() {
  a().say({
    text: "What would you like to know?",
    input: {
      placeholder: "Ask me anything…",
      submit: async (question) => {
        a().think();
        const v = useViewStore.getState();
        const found = v.inspectedId ? findItem(useLayoutStore.getState().layout, v.inspectedId) : undefined;
        const exhibitId = found?.kind === "object" ? (found.item as MuseumObject).exhibit : null;
        const answer = await askAssistant(question, { nodeId: v.nodeId, objectId: v.inspectedId, exhibitId });
        a().say({ text: answer, choices: [{ label: "Ask something else", run: talk }] });
      },
    },
  });
}

/* ───────── orb 3: guided tour ───────── */

export function guidedTour(graph: NavGraph) {
  a().say({
    text: "What would you like to see?",
    input: {
      placeholder: "Medicine, energy, the 2030s…",
      suggestions: ["Medicine", "Energy", "Surprise me"],
      submit: async (request) => {
        a().think("Let me put a tour together…");
        const plan = await planTour(request, useLayoutStore.getState().layout);
        startTour(graph, plan);
      },
    },
  });
}

/** Run a planned tour: intro, then walk + present each stop with Next / End buttons. */
export function startTour(graph: NavGraph, plan: TourPlan) {
  if (!plan.stops.length) {
    a().say({ text: "I couldn't find anything for that. Try something else?", choices: [{ label: "Try again", run: () => guidedTour(graph) }] });
    return;
  }
  useAssistantStore.setState({ tour: { stops: plan.stops, index: -1 } });
  emitAssistantEvent({ type: "tour-start" });
  a().say({
    text: plan.intro,
    pose: "showing",
    tag: "tour",
    choices: [
      { label: "Let's go!", run: () => tourStep(graph, 0) },
      { label: "Not now", run: endTour },
    ],
  });
}

export function endTour() {
  useAssistantStore.setState({ tour: null });
  emitAssistantEvent({ type: "tour-end" });
  a().hush("tour");
  useViewStore.getState().unfocus();
}

async function tourStep(graph: NavGraph, index: number) {
  const tour = a().tour;
  if (!tour) return;
  if (index >= tour.stops.length) {
    useAssistantStore.setState({ tour: null });
    emitAssistantEvent({ type: "tour-end" });
    useViewStore.getState().unfocus();
    a().say({ text: "That's the end of the tour. Thanks for following me!", pose: "smiling" });
    return;
  }
  useAssistantStore.setState({ tour: { ...tour, index } });
  const stop = tour.stops[index];
  const { layout } = useLayoutStore.getState();
  const found = findItem(layout, stop.objectId);
  if (!found || found.kind !== "object" || isBroken(stop.objectId)) return tourStep(graph, index + 1);
  const obj = found.item as MuseumObject;

  // Walk to the viewpoint of the exhibit's space nearest to the close-up spot, then step in.
  const focus = focusFor(layout, found.space, obj, PERSPECTIVE, closeUpShift());
  const target = nearestNode(graph, found.space.id, focus.x, focus.z);
  a().say({ text: index === 0 ? "This way!" : "Next stop, this way!", pose: "showing", autoHide: false, tag: "tour", priority: "hint" });
  if (target && !(await walkTo(graph, target))) {
    // The visitor walked off on their own: offer to pick the tour back up.
    if (a().tour?.index === index)
      a().say({
        text: "Want to continue the tour?",
        tag: "tour",
        choices: [
          { label: "Continue", run: () => tourStep(graph, index) },
          { label: "End tour", run: endTour },
        ],
      });
    return;
  }
  if (a().tour?.index !== index) return;
  useViewStore.getState().focusOn(obj.id, focus);
  await wait(cameraMs());

  const last = index === tour.stops.length - 1;
  const bubble = exhibitBubble(obj.id, stop.line, [
    { label: last ? "Finish" : "Next stop", run: () => tourStep(graph, index + 1) },
    { label: "End tour", run: endTour },
  ]);
  if (bubble) a().say({ ...bubble, title: `${index + 1}/${tour.stops.length} · ${bubble.title}` });
}
