/**
 * The Decathlon reveal:
 * sticker picked up → "I remember something…" → walk to the new door → "That wasn't there…"
 * → into the dark room → spotlight on the socks → (visitor moves on) → spotlight on the bike, where the guide
 * shows up as its rider: her own memory, mixed into the Curator's museum → lights on.
 */
import { wait, walkTo } from "@/assistant/travel";
import { useBookStore } from "@/store/bookStore";
import { useDecathlonStore, type Product } from "@/store/decathlonStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";
import { cameraMs } from "@/store/settingsStore";
import { useViewStore } from "@/store/viewStore";
import { PERSPECTIVE } from "@/museum/camera";
import { focusFor } from "@/museum/focus";
import { angleDelta } from "@/museum/geometry";
import type { MuseumObject } from "@/museum/types";
import { hallNodeId, type NavGraph } from "@/museum/waypoints";
import { alive, beginScene, endScene, line, pause, say, setPhase } from "@/story/script";

export const ROOM_ID = "decathlon";
export const UNLOCK_STICKER = "stk-y2036-dec";
export const PRODUCT_OBJECT: Record<Product, string> = { socks: "dec-socks", bike: "dec-bike" };

let graph: NavGraph = {};
/** The scene hands over its live nav graph (it changes when the room unlocks). */
export const setGraph = (g: NavGraph) => (graph = g);

const D = useDecathlonStore.getState;
const secretRoom = () => (useLayoutStore.getState().layout.secretRooms ?? []).find((r) => r.id === ROOM_ID);

/** Sideways shift of a product in close-up, leaving the right side of the screen to its panel. */
export const productShift = () => (typeof window !== "undefined" && window.innerWidth >= 760 ? Math.min(330, window.innerWidth * 0.22) : 0);

/** Close-up on a product (the bike is framed taller, to fit its rider), and optionally open its panel. */
export function presentProduct(p: Product, openPanel = true) {
  const layout = useLayoutStore.getState().layout;
  const found = findItem(layout, PRODUCT_OBJECT[p]);
  if (!found) return;
  const obj = found.item as MuseumObject;
  const framed = p === "bike" ? { ...obj, h: obj.h * 1.45 } : obj;
  useViewStore.getState().focusOn(obj.id, focusFor(layout, found.space, framed, PERSPECTIVE, productShift()));
  D().set({ panel: openPanel ? p : null, spot: p });
}

/** Turn in place to look through the room's door from the hallway. */
function faceRoom() {
  const v = useViewStore.getState();
  v.turn(angleDelta(v.yaw, secretRoom()?.side === "right" ? -90 : 90));
}

/** Full intro, from the moment the sticker is collected. */
export async function playReveal() {
  const t = beginScene("remember");
  D().set({ panel: null, spot: null });
  // Let the sticker land in the book, then close it so the scene is visible.
  if (useBookStore.getState().open) {
    if (!(await pause(t, 1800))) return;
    useBookStore.getState().close();
    if (!(await pause(t, 900))) return;
  }
  if (!(await say(t, "Wait… that logo. I remember something.", { pose: "thinking", mood: "thinking" }))) return;

  line("Follow me.", { mood: "surprised" });
  if (!(await walkTo(graph, hallNodeId(secretRoom()?.slot ?? 3))) || !alive(t)) return;
  faceRoom();
  if (!(await pause(t, cameraMs() + 100))) return;

  setPhase("door");
  if (!(await say(t, "That door… that wasn't there before.", { mood: "surprised", pose: "showing" }))) return;
  await enterRoom(t);
}

/** From the doorway (or on a first visit after a reload): into the dark, then light on the socks. */
export async function enterRoom(t = beginScene("dark")) {
  setPhase("dark");
  line("It's pitch black in here…", { mood: "confused" });
  if (useViewStore.getState().nodeId !== `${ROOM_ID}-0`) {
    if (!(await walkTo(graph, `${ROOM_ID}-0`)) || !alive(t)) return;
  }
  if (!(await pause(t, 1400))) return;

  presentProduct("socks");
  setPhase("socks");
  D().set({ seen: true });
  if (!(await pause(t, cameraMs()))) return;
  line("2036. Decathlon kept the everyday things simple: RS 100 sports socks, three pairs in a lot. Pick a colour, I'll find your size.", {}, true);
}

/** "Next" from the socks: the light moves to the bike, and the guide goes for a ride. */
export async function showBike() {
  const cinematic = D().phase !== "off";
  D().set({ panel: null, spot: null });
  useViewStore.getState().unfocus();
  if (!cinematic) {
    await wait(cameraMs() * 0.6);
    return presentProduct("bike");
  }

  const t = beginScene("bike");
  if (!(await pause(t, cameraMs() * 0.6))) return;
  presentProduct("bike", false);
  if (!(await pause(t, cameraMs() + 600))) return;

  if (!(await say(t, "And this one… hold on.", { mood: "surprised" }))) return;
  D().set({ guideHidden: true });
  if (!(await pause(t, 700))) return;
  D().set({ riding: true });
  if (!(await pause(t, 900))) return;

  const ride = [
    "I know this bike. I used to ride it: gravel roads every Sunday, bags on the fork, mud up to the knees.",
    "But this is the Curator's museum. His trip, his memories… so what is my bike doing in here?",
    "My memories are leaking into his. The longer I guide people through here, the more they mix.",
    "Let me get off before I lose track of whose memory is whose.",
  ];
  for (const text of ride) if (!(await say(t, text, {}, true))) return;

  D().set({ riding: false });
  if (!(await pause(t, 600))) return;
  D().set({ guideHidden: false, panel: "bike" });
  line("The GRVL AF gravel bike. Everything about it is in the panel, sorted in tabs.", {}, true);
}

/** Skip (Esc) or "Turn the lights on": the room stays explorable. */
export function endCinematic() {
  const room = ["remember", "door", "dark", "socks", "bike"].includes(D().phase);
  endScene();
  if (room) D().set({ seen: true });
}

/** Close a product panel (and the close-up). */
export function closeProduct() {
  D().set({ panel: null, spot: null });
  useViewStore.getState().unfocus();
}
