/**
 * Tiny scripting kit for the cinematic scenes (intro, Decathlon reveal, ending):
 * one scene plays at a time, each `await` checks the scene is still the current one, and Skip / Esc ends it.
 */
import { wait } from "@/assistant/travel";
import { useAssistantStore, type Bubble } from "@/store/assistantStore";
import { useDecathlonStore, type DecPhase } from "@/store/decathlonStore";

const D = useDecathlonStore.getState;
let token = 0;

/** Start a new scene (cancels the one playing). Returns its token. */
export function beginScene(phase: DecPhase): number {
  D().set({ phase });
  return ++token;
}

/** The scene with this token is still the one playing. */
export const alive = (t: number) => t === token;

export const setPhase = (p: DecPhase) => D().set({ phase: p });

/**
 * A line from the guide: in her speech bubble, mirrored in the subtitle bar
 * (shown when she is muted, in calm mode, or when `caption` keeps the line out of her bubble).
 */
export function line(text: string, extra: Partial<Bubble> = {}, caption = false) {
  D().set({ subtitle: text, captionOnly: caption });
  const a = useAssistantStore.getState();
  if (caption) return a.hush();
  if (!a.muted) a.say({ text, priority: "essential", autoHide: false, tag: "story", ...extra });
}

/** Reading time for a line, so the script waits for the typewriter. */
export const readMs = (text: string) => 1000 + text.length * 48;

/** Say a line and wait until it has been read. Resolves false if the scene was skipped meanwhile. */
export async function say(t: number, text: string, extra: Partial<Bubble> = {}, caption = false): Promise<boolean> {
  line(text, extra, caption);
  await wait(readMs(text));
  return alive(t);
}

/** Wait, then tell whether the scene is still playing. */
export async function pause(t: number, ms: number): Promise<boolean> {
  await wait(ms);
  return alive(t);
}

/** End the current scene: bars away, guide back on the hand, everything explorable. */
export function endScene() {
  token++;
  const wasOn = D().phase !== "off";
  D().set({ phase: "off", subtitle: "", captionOnly: false, riding: false, guideHidden: false, handDown: false, spot: null });
  if (wasOn) useAssistantStore.getState().hush("story");
}

/** Resolves once no scene is playing. */
export function sceneFree(): Promise<void> {
  if (D().phase === "off") return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useDecathlonStore.subscribe((s) => {
      if (s.phase !== "off") return;
      stop();
      resolve();
    });
  });
}
