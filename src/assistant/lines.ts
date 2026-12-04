/**
 * Data-driven guide scenarios. Every line is grounded in real museum content;
 * no invented facts, no copyrighted characters. Clippy mode changes tone/frequency,
 * never the essential answers or tours.
 */
import type { AssistantEvent } from "./events";

export type Level = 0 | 1 | 2;
export type LinePose = "smiling" | "talking" | "presenting" | "thinking" | "showing";

export interface ScenarioContext {
  event: AssistantEvent;
  level: Level;
  clippy: boolean;
  roomLabel?: string;
  spaceId?: string;
  previousRoom?: string;
  stickerCount?: number;
  stickerTotal?: number;
  penguinFound?: number;
  penguinTotal?: number;
  exhibitTitle?: string;
  exhibitYear?: number;
  funFact?: string;
  unseenTitle?: string;
  /** The room still has at least one exhibit that isn't smashed. */
  roomIntact?: boolean;
  idleCount?: number;
  eraFrom?: string;
  eraTo?: string;
  actions: { guidedTour: () => void; roomTour: (spaceId: string) => void };
}

export interface ScenarioLine {
  text: string;
  title?: string;
  pose?: LinePose;
  autoHide?: boolean;
  choices?: Array<{ label: string; run: () => void }>;
}

export interface Scenario {
  id: string;
  minLevel: Level;
  triggers: AssistantEvent["type"][];
  cooldownMs: number;
  /** Wait before speaking, so a partner's essential line is not overwritten. */
  delayMs?: number;
  clippyOnly?: boolean;
  build: (ctx: ScenarioContext) => ScenarioLine | null;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "welcome",
    minLevel: 0,
    triggers: ["greeting"],
    cooldownMs: 0,
    build: ({ clippy }) => ({
      text: clippy
        ? "It looks like you're trying to explore a museum! I will HELP!"
        : "Welcome to 2046! I'm your guide. Click me if you need anything.",
      pose: "smiling",
    }),
  },
  {
    id: "room-invite",
    minLevel: 1,
    triggers: ["room-entered"],
    cooldownMs: 10000,
    build: ({ clippy, level, roomLabel, spaceId, previousRoom, exhibitTitle, exhibitYear, funFact, roomIntact, actions }) => {
      if (!roomIntact) return { text: `${roomLabel}… there's nothing left to see in here.`, pose: "thinking", autoHide: true };
      const base = clippy
        ? `Ooh, ${roomLabel}! Let me show you EVERY exhibit in here!`
        : `You're in ${roomLabel}. Want me to talk you through it?`;
      const fact = level >= 2 && exhibitTitle ? ` Did you know? ${exhibitTitle}${exhibitYear ? ` (${exhibitYear})` : ""} — ${funFact ?? "a real exhibit in this room."}` : "";
      const jump = previousRoom ? ` We jumped from ${previousRoom}.` : "";
      return {
        text: `${base}${jump}${fact}`,
        pose: "showing",
        autoHide: !clippy,
        choices: [
          ...(spaceId ? [{ label: "Show me this room's exhibits", run: () => actions.roomTour(spaceId) }] : []),
          { label: "Guided tour", run: actions.guidedTour },
        ],
      };
    },
  },
  {
    id: "sticker-cheer",
    minLevel: 1,
    triggers: ["sticker-collected"],
    cooldownMs: 8000,
    build: ({ clippy, stickerCount, stickerTotal }) => ({
      text: clippy ? `WOW! Another sticker! ${stickerCount}/${stickerTotal} memories saved! YOU'RE DOING IT!` : `Another memory saved — ${stickerCount} of ${stickerTotal} stickers.`,
      pose: "presenting",
      autoHide: true,
    }),
  },
  {
    id: "idle-nudge",
    minLevel: 2,
    triggers: ["idle"],
    cooldownMs: 12000,
    build: ({ clippy, unseenTitle, idleCount, roomLabel, spaceId, roomIntact, actions }) => {
      if (!clippy) {
        return {
          text: unseenTitle ? `Your memories are fading… you haven't seen ${unseenTitle} yet.` : "Still here? Collect the remaining stickers before the memories fade.",
          pose: "thinking",
          autoHide: true,
        };
      }
      const n = idleCount ?? 0;
      const text =
        n === 0 ? "Still there? I can wait. I can wait FOREVER."
        : n === 1 ? "Don't worry, I'll keep talking."
        : unseenTitle ? `Did you see ${unseenTitle}? No? LET'S GO!`
        : `There's more in ${roomLabel ?? "this museum"}. Let's go!`;
      return {
        text,
        pose: "showing",
        autoHide: true,
        choices: spaceId && roomIntact && n > 1 ? [{ label: "Show me this room's exhibits", run: () => actions.roomTour(spaceId) }] : undefined,
      };
    },
  },
  {
    id: "book-return",
    minLevel: 1,
    triggers: ["book-closed"],
    cooldownMs: 12000,
    build: ({ clippy, actions }) => ({
      text: clippy ? "Stickers sorted! That was PRODUCTIVE! More?" : "Stickers sorted? Shall we keep exploring?",
      pose: "smiling",
      autoHide: true,
      choices: [{ label: "Guided tour", run: actions.guidedTour }],
    }),
  },
  {
    id: "penguin-started",
    minLevel: 2,
    triggers: ["penguin-started"],
    cooldownMs: 15000,
    delayMs: 1200,
    build: ({ clippy }) => ({
      text: clippy ? "A PENGUIN in a museum of the future? OF COURSE. I will HELP!" : "A penguin on the loose — that's a new kind of exhibit.",
      pose: "showing",
      autoHide: true,
    }),
  },
  {
    id: "penguin-found",
    minLevel: 2,
    triggers: ["penguin-found"],
    cooldownMs: 9000,
    delayMs: 900,
    build: ({ clippy, penguinFound, penguinTotal }) => ({
      text: clippy
        ? `We're getting him! Again! AGAIN! ${penguinFound}/${penguinTotal}!`
        : `Caught him — ${penguinFound}/${penguinTotal}. He's quick for a flightless bird.`,
      pose: "presenting",
      autoHide: true,
    }),
  },
  {
    id: "returned",
    minLevel: 0,
    triggers: ["returned"],
    cooldownMs: 0,
    build: ({ clippy }) => ({ text: clippy ? "I knew you'd come back." : "I'm back! Click me whenever you need me.", pose: "smiling" }),
  },
];
