/**
 * The assistant's "brains": placeholders to be replaced by the real implementation
 * (AI chat for "Talk", tour planning for "Guided tour").
 * Keep these signatures; the assistant UI only depends on them.
 */
import { getExhibit } from "@/data/exhibits";
import { allSpaces } from "@/museum/geometry";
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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "Talk": answer a free-form question. PLACEHOLDER. */
export async function askAssistant(question: string, ctx: AssistantContext): Promise<string> {
  await wait(900);
  const about = ctx.exhibitId ? getExhibit(ctx.exhibitId)?.title : null;
  return `Placeholder text: soon I'll really answer "${question}"${about ? ` about ${about}` : ""}.`;
}

/**
 * "Guided tour": turn the visitor's wish into a list of stops. PLACEHOLDER:
 * exhibits whose text mentions one of the words, else everything, in chronological order.
 */
export async function planTour(request: string, layout: Layout): Promise<TourPlan> {
  await wait(1200);
  const words = request.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  const all = allSpaces(layout)
    .flatMap((s) => s.objects)
    .map((o) => ({ o, ex: getExhibit(o.exhibit) }))
    .filter((x) => x.ex)
    .sort((a, b) => a.ex!.year - b.ex!.year);
  const text = (x: (typeof all)[number]) => `${x.ex!.title} ${x.ex!.tagline} ${x.ex!.description}`.toLowerCase();
  const matching = all.filter((x) => words.some((w) => text(x).includes(w)));
  const picked = (matching.length ? matching : all).slice(0, 4);
  return {
    intro: matching.length
      ? `Placeholder text: I found ${picked.length} stop${picked.length > 1 ? "s" : ""} for you. Follow me!`
      : "Placeholder text: let me show you a few highlights. Follow me!",
    stops: picked.map((x) => ({ objectId: x.o.id })),
  };
}
