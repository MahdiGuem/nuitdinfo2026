/**
 * The museum's story, told by the guide in two cinematic scenes.
 * Intro (Start button): the Curator's trip to 2046, and the museum built from his fading memories.
 * Ending (every sticker found): she remembers why she is here. The Curator cannot enter his own memories, only
 * visitors can; he asked her to help destroy them, so that the future they show (weapons that end everything)
 * is never rebuilt. The bat unlocks.
 * Finale (every destroyable memory smashed): the Curator's memories are gone, hers remain, the end screen shows.
 */
import { wait } from "@/assistant/travel";
import { useAssistantStore } from "@/store/assistantStore";
import { useBookStore } from "@/store/bookStore";
import { useBreakStore } from "@/store/breakStore";
import { useDecathlonStore } from "@/store/decathlonStore";
import { alive, beginScene, endScene, pause, say, sceneFree } from "./script";

const D = useDecathlonStore.getState;

/** Start button: bars in, the hand rises, she appears and tells the story (shorter on a return visit). */
export async function playIntro() {
  const returning = D().introSeen;
  D().set({ started: true, introSeen: true, handDown: true, guideHidden: true });
  const t = beginScene("intro");
  if (!(await pause(t, 700))) return;
  D().set({ handDown: false });
  if (!(await pause(t, 900))) return;
  D().set({ guideHidden: false });
  if (!(await pause(t, 700))) return;

  const lines = returning
    ? ["Welcome back to the Curator's museum.", "The memories are still here… a little fainter than last time. Let's keep going."]
    : [
        "Oh! A visitor. Welcome to the Curator's museum.",
        "The Curator made a brief trip to 2046: twenty years of inventions, seen in a single afternoon.",
        "Memories that big fade fast. So he stored them here, in a digital museum. Every room is one year he remembers.",
        "I'm his guide. Stickers are hidden in the rooms, and each one holds a memory together. Find them all before they fade.",
        "And if you need me, just click me.",
      ];
  for (const text of lines) if (!(await say(t, text, { mood: "happy" }))) return;
  if (alive(t)) endScene();
}

/** Skip on the intro still has to bring the hand and the guide in. */
export function skipIntro() {
  D().set({ started: true, introSeen: true });
  endScene();
}

let endingQueued = false;

/** Every sticker found: once the scene playing (if any) is over, she remembers. */
export async function playEnding() {
  if (endingQueued || D().endingSeen) return;
  endingQueued = true;
  await sceneFree();
  endingQueued = false;
  if (D().endingSeen) return;
  D().set({ endingSeen: true });
  // The last sticker just landed in the book: let it stick, then close the book so the scene is visible.
  if (useBookStore.getState().open) {
    await wait(1800);
    useBookStore.getState().close();
    await wait(900);
  }
  if (useAssistantStore.getState().muted) useAssistantStore.setState({ muted: false });
  const t = beginScene("ending");

  const lines: [string, "thinking" | "sad" | "surprised" | "neutral"][] = [
    ["That's every sticker… wait. The pieces fit together. I remember now.", "surprised"],
    ["The Curator can't walk through his own memories. Only visitors can. That's why he built this museum, and why he needed you.", "thinking"],
    ["He never asked me to keep them safe. He asked me to help him destroy them.", "sad"],
    ["Because of what comes after. By 2046, humans had built weapons that could end everything. Look at that drill, that crashed ship… it all starts here.", "sad"],
    ["If these memories are gone, nobody can bring this future back. Maybe it never happens.", "neutral"],
    ["So… I'm sorry. Take the bat at the top right, and break the memories.", "sad"],
  ];
  for (const [text, mood] of lines) if (!(await say(t, text, { mood, pose: mood === "thinking" ? "thinking" : "talking" }))) return;
  if (!alive(t)) return;
  endScene();
  useAssistantStore.getState().say({ text: "The bat is up there now, top right.", pose: "showing", mood: "sad" });
}

let finaleQueued = false;

/** The last memory is smashed: the bat goes away and she says goodbye, then the end screen. */
export async function playFinale() {
  if (finaleQueued || D().ended) return;
  finaleQueued = true;
  await wait(1400); // let the last shatter play
  await sceneFree();
  finaleQueued = false;
  useBreakStore.getState().setActive(false);
  if (useAssistantStore.getState().muted) useAssistantStore.setState({ muted: false });
  const t = beginScene("finale");

  const lines: [string, "sad" | "neutral" | "thinking" | "happy"][] = [
    ["That was the last one.", "sad"],
    ["The Curator's memories are gone. Tomorrow he'll wake up, and 2046 will just be a year he never saw.", "neutral"],
    ["Nobody can rebuild that future from his memories now. Not the drill, not the weapons.", "thinking"],
    ["Only my socks and my bike are left. Those were never his to destroy.", "sad"],
    ["Thank you, visitor. Maybe the future is unwritten again.", "happy"],
  ];
  for (const [text, mood] of lines) if (!(await say(t, text, { mood }))) break;
  // Skipped or not, the end screen comes up (it lives in the finale phase).
  D().set({ ended: true, phase: "finale" });
}

/** End screen: keep walking the empty museum. */
export function closeEndScreen() {
  endScene();
}

/** End screen: start the whole visit over (stickers, story, damage). */
export function startOver() {
  useBreakStore.getState().repairAll();
  useBreakStore.getState().setActive(false);
  D().set({ seen: false, endingSeen: false, introSeen: false });
  // Collection and story flags are persisted: reload into a fresh title screen.
  import("@/store/collectionStore").then(({ useCollectionStore }) => {
    useCollectionStore.getState().reset();
    window.location.reload();
  });
}
