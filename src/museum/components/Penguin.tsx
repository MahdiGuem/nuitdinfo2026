"use client";
import { useEffect, useRef } from "react";
import { nearestNode, pathBetween } from "@/assistant/travel";
import { emitAssistantEvent } from "@/assistant/events";
import { registerCatchHook, setPenguinPosition } from "@/penguin/control";
import { hidingSpots, PENGU_H, PENGU_W, type HideSpot } from "@/penguin/spots";
import { useAssistantStore } from "@/store/assistantStore";
import { useBookStore } from "@/store/bookStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useLayoutStore } from "@/store/layoutStore";
import { PENGU_FINDS_TO_WIN, PENGU_STICKER_ID, usePenguinStore } from "@/store/penguinStore";
import { useViewStore } from "@/store/viewStore";
import { handGesture } from "./Hands";
import type { NavGraph } from "../waypoints";

const SPEED = 420; // px/s
const FPS = 9; // sprite frames per second while running
const HINT_AFTER_MS = 20000;
const JUMP_MS = 650;

type Dir = "front" | "back" | "side";
const sprite = (dir: Dir, frame: number) => `/pengu/${dir}${frame}.svg`;
const ALL_SPRITES = (["front", "back", "side"] as Dir[]).flatMap((d) => [1, 2, 3].map((f) => sprite(d, f)));

interface Pt {
  x: number;
  z: number;
}

/**
 * Penguin mini-game: a billboard sprite that lives in the world (inside `.world`, so walls hide him).
 * He runs through rooms and the hallway along the nav graph, hides behind an exhibit or beside a door,
 * and jumps off again when clicked. Found 3 times: the visitor wins a sticker.
 */
export function Penguin({ graph }: { graph: NavGraph }) {
  const active = usePenguinStore((s) => s.phase !== "off");
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const game = useRef<Game | null>(null);
  const graphRef = useRef(graph);
  graphRef.current = graph;

  useEffect(() => {
    if (!active || !root.current || !body.current || !img.current) return;
    const g = new Game(root.current, body.current, img.current, () => graphRef.current);
    game.current = g;
    return () => {
      g.dispose();
      game.current = null;
    };
  }, [active]);

  if (!active) return null;
  return (
    <div className="pengu" ref={root} onClick={() => game.current?.click()}>
      <div className="pengu__body" ref={body} style={{ width: PENGU_W, height: PENGU_H, left: -PENGU_W / 2, top: -PENGU_H }}>
        <img ref={img} src={sprite("front", 1)} alt="Penguin" draggable={false} />
      </div>
    </div>
  );
}

/** The running/hiding loop. Imperative on purpose: it updates styles every frame without re-rendering. */
class Game {
  private pos: Pt;
  private spaceId: string;
  private route: Pt[] = [];
  private spot: HideSpot | null = null;
  private mode: "run" | "hide" | "jump" | "party" = "run";
  private dir: Dir = "front";
  private flip = false;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private src = "";

  constructor(
    private root: HTMLDivElement,
    private body: HTMLDivElement,
    private img: HTMLImageElement,
    private graph: () => NavGraph,
  ) {
    ALL_SPRITES.forEach((s) => (new Image().src = s));

    // Jump off his exhibit stand (or pop up in front of the visitor), then run off through a couple of rooms.
    const origin = usePenguinStore.getState().origin;
    if (origin) {
      this.pos = { x: origin.x, z: origin.z };
      this.spaceId = origin.spaceId;
    } else {
      const v = useViewStore.getState();
      const here = this.graph()[v.nodeId];
      const a = (v.yaw * Math.PI) / 180;
      this.pos = { x: (here?.x ?? 0) - Math.sin(a) * 260, z: (here?.z ?? 0) - Math.cos(a) * 260 };
      this.spaceId = here?.spaceId ?? useLayoutStore.getState().layout.hallway.id;
    }
    say("Oh no! It escaped again. We have to catch it!", "showing");
    emitAssistantEvent({ type: "penguin-started" });
    this.runToNewSpot(2);
    this.raf = requestAnimationFrame(this.tick);
    registerCatchHook(() => this.click());
  }

  dispose() {
    registerCatchHook(null);
    setPenguinPosition(null);
    cancelAnimationFrame(this.raf);
    this.timers.forEach(clearTimeout);
  }

  click(): boolean {
    if (this.mode !== "hide") return false;
    handGesture("poke");
    const found = usePenguinStore.getState().found + 1;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    usePenguinStore.setState({ found, hidingIn: null });
    emitAssistantEvent({ type: "penguin-found", found, total: PENGU_FINDS_TO_WIN });

    if (found >= PENGU_FINDS_TO_WIN) {
      usePenguinStore.setState({ phase: "won" });
      emitAssistantEvent({ type: "penguin-won" });
      this.mode = "party";
      this.body.classList.add("is-partying");
      // The sticker is a one-time reward: replays just end the chase.
      const firstWin = !useCollectionStore.getState().has(PENGU_STICKER_ID);
      if (firstWin) useCollectionStore.getState().collect(PENGU_STICKER_ID);
      say(
        firstWin
          ? "You caught him three times! He's back on his stand, and he left you a sticker."
          : "Caught him again! Back to his stand he goes.",
        "presenting",
      );
      this.later(2200, () => {
        if (firstWin) useBookStore.getState().show(PENGU_STICKER_ID);
        usePenguinStore.getState().stop();
      });
      return true;
    }

    say(found === 1 ? "Found him! He's off again…" : `Found him again! ${found}/${PENGU_FINDS_TO_WIN}. One more time!`, "presenting");
    this.mode = "jump";
    this.body.classList.add("is-jumping");
    this.later(JUMP_MS, () => {
      this.body.classList.remove("is-jumping");
      this.runToNewSpot(Math.random() < 0.5 ? 1 : 0);
    });
    return true;
  }

  private later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, ms));
  }

  /** Plan a run: through `detours` random rooms, then to a hiding spot he wasn't at. */
  private runToNewSpot(detours: number) {
    const layout = useLayoutStore.getState().layout;
    const graph = this.graph();
    const spots = hidingSpots(layout).filter((s) => s.id !== this.spot?.id);
    if (!spots.length) return;
    const spot = pick(spots);

    const roomNodes = layout.rooms.map((r) => `${r.id}-0`).filter((id) => graph[id]);
    const stops = [...Array(detours)].map(() => pick(roomNodes));
    stops.push(nearestNode(graph, spot.spaceId, spot.x, spot.z) ?? `${spot.spaceId}-0`);

    let at = nearestNode(graph, this.spaceId, this.pos.x, this.pos.z);
    const route: Pt[] = [];
    if (at) route.push(graph[at]);
    for (const stop of stops) {
      if (!at) break;
      for (const id of pathBetween(graph, at, stop)) route.push(graph[id]);
      at = stop;
    }
    route.push(spot);

    this.route = route.map((p) => ({ x: p.x, z: p.z }));
    this.spot = spot;
    this.spaceId = spot.spaceId;
    this.mode = "run";
    usePenguinStore.setState({ phase: "running", hidingIn: null });
  }

  private arrive() {
    this.mode = "hide";
    usePenguinStore.setState({ phase: "hiding", hidingIn: this.spaceId });
    this.later(HINT_AFTER_MS, () => {
      const layout = useLayoutStore.getState().layout;
      const room = layout.rooms.find((r) => r.id === this.spaceId);
      say(`Psst… I think I saw him sneak into ${room ? `the ${room.name} room` : "a room"}.`, "showing");
    });
  }

  private tick = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.t += dt;
    const yaw = useViewStore.getState().yaw;

    let frame = 1;
    if (this.mode === "run") {
      const target = this.route[0];
      if (!target) this.arrive();
      else {
        const dx = target.x - this.pos.x;
        const dz = target.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        const step = SPEED * dt;
        if (dist <= step) {
          this.pos = { ...target };
          this.route.shift();
        } else {
          this.pos = { x: this.pos.x + (dx / dist) * step, z: this.pos.z + (dz / dist) * step };
        }
        if (dist > 1) this.face(dx, dz, yaw);
      }
      frame = (Math.floor(this.t * FPS) % 3) + 1;
    } else {
      // Hiding / jumping / celebrating: facing the visitor.
      this.dir = "front";
      this.flip = false;
      frame = this.mode === "hide" ? 1 : (Math.floor(this.t * FPS) % 3) + 1;
    }

    const src = sprite(this.dir, frame);
    if (src !== this.src) this.img.src = this.src = src;
    this.img.style.transform = this.flip ? "scaleX(-1)" : "";
    // Billboard: always turned toward the camera.
    this.root.style.transform = `translate3d(${this.pos.x}px, 0px, ${this.pos.z}px) rotateY(${yaw}deg)`;
    this.root.classList.toggle("is-hiding", this.mode === "hide");
    setPenguinPosition({ x: this.pos.x, z: this.pos.z, spaceId: this.spaceId });
    this.raf = requestAnimationFrame(this.tick);
  };

  /** Pick front/back/side from the run direction as seen by the camera. Side art faces left; right = mirrored. */
  private face(dx: number, dz: number, yaw: number) {
    const a = (yaw * Math.PI) / 180;
    const fwd = dx * -Math.sin(a) + dz * -Math.cos(a); // away from the camera
    const side = dx * Math.cos(a) + dz * -Math.sin(a); // to the camera's right
    if (Math.abs(fwd) > Math.abs(side) * 1.2) {
      this.dir = fwd > 0 ? "back" : "front";
      this.flip = false;
    } else {
      this.dir = "side";
      this.flip = side > 0;
    }
  }
}

const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

function say(text: string, pose: "showing" | "presenting") {
  useAssistantStore.getState().say({ text, pose });
}
