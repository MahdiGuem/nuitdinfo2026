/**
 * Bounded, real-data tour planning for the Guide assistant.
 * The AI (when configured) only PARSES the visitor's request into an intent;
 * every stop comes from the layout + exhibit JSON. No invented facts or ids.
 */
import { EXHIBITS, getExhibit, type Exhibit } from "@/data/exhibits";
import { allSpaces } from "@/museum/geometry";
import type { Layout, MuseumObject, RoomDef } from "@/museum/types";
import { TourIntentOutput } from "./tools";
import type { TourPlan } from "@/assistant/api";

export type TourIntent = {
  yearMin: number | null;
  yearMax: number | null;
  maxStops: number;
  focusExhibitIds: string[];
  reason: string;
};

/** No-AI parsing: enough for "from 2006 to 2025", "Medicine", "Surprise me". */
export function parseTourIntentLocally(question: string): TourIntent {
  const years = (question.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number).sort((a, b) => a - b);
  const yearMin = years.length >= 2 ? years[0] : years.length === 1 ? years[0] : null;
  const yearMax = years.length >= 2 ? years[1] : years.length === 1 ? years[0] : null;
  const ids = (question.match(/\b(?:smartphone|mrna-vaccines|live-translation|solar-paint|reforestation-drones|crispr-cure|plastic-eaters|fusion-grid)\b/g) ?? []);
  const words = question.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  const byWord = Object.values(EXHIBITS)
    .filter((e) => words.some((w) => `${e.title} ${e.tagline} ${e.description}`.toLowerCase().includes(w)))
    .map((e) => e.id);
  return {
    yearMin,
    yearMax,
    maxStops: Math.min(12, Math.max(3, Number(question.match(/\b(\d+)\s+(?:stops|exhibits|rooms)\b/i)?.[1] ?? 6))),
    focusExhibitIds: [...new Set([...ids, ...byWord])],
    reason: "parsed locally",
  };
}

export function intentFromAiOutput(output: unknown): TourIntent {
  const parsed = TourIntentOutput.safeParse(output);
  if (!parsed.success) return { yearMin: null, yearMax: null, maxStops: 6, focusExhibitIds: [], reason: "invalid AI output" };
  const d = parsed.data;
  return { yearMin: d.yearMin, yearMax: d.yearMax, maxStops: d.maxStops, focusExhibitIds: d.focusExhibitIds, reason: d.reason };
}

/** Turn a validated intent into the partner's TourPlan, using only real layout objects. */
export function buildTourPlan(intent: TourIntent, layout: Layout): TourPlan {
  let exhibits: Exhibit[] = intent.focusExhibitIds
    .map((id) => getExhibit(id))
    .filter((e): e is Exhibit => Boolean(e));

  if (!exhibits.length) {
    exhibits = Object.values(EXHIBITS)
      .filter((e) => (intent.yearMin === null || e.year >= intent.yearMin) && (intent.yearMax === null || e.year <= intent.yearMax))
      .sort((a, b) => a.year - b.year);
  }
  if (!exhibits.length) {
    exhibits = Object.values(EXHIBITS).sort((a, b) => a.year - b.year).slice(0, intent.maxStops);
  }

  const rooms = layout.rooms.slice().sort((a, b) => a.years[0] - b.years[0]);
  const stops: TourPlan["stops"] = [];
  const seenObjects = new Set<string>();
  const seenExhibits = new Set<string>();

  for (const room of rooms) {
    if (stops.length >= intent.maxStops) break;
    for (const ex of exhibits) {
      if (stops.length >= intent.maxStops) break;
      if (seenExhibits.has(ex.id)) continue;
      const object = firstObjectForExhibit(layout, room, ex.id);
      if (!object || seenObjects.has(object.id)) continue;
      seenObjects.add(object.id);
      seenExhibits.add(ex.id);
      stops.push({ objectId: object.id, line: `${ex.title} (${ex.year}). ${ex.tagline} ${ex.description}`.trim() });
    }
  }

  const range = intent.yearMin !== null && intent.yearMax !== null
    ? ` between ${intent.yearMin} and ${intent.yearMax}`
    : intent.yearMin !== null ? ` from ${intent.yearMin}` : "";
  const intro = stops.length
    ? `I'll guide you through ${stops.length} real exhibition${stops.length === 1 ? "" : "s"}${range}. Follow me — and tell me to stop whenever you like.`
    : "I couldn't find anything for that. Try another era or topic.";
  return { intro, stops };
}

function firstObjectForExhibit(layout: Layout, room: RoomDef, exhibitId: string): MuseumObject | undefined {
  const space = allSpaces(layout).find((s) => s.id === room.id);
  return space?.objects.find((o) => o.exhibit === exhibitId);
}
