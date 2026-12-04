"use client";
import { useEffect, useState } from "react";
import type { Mood, Pose } from "@/store/assistantStore";

/**
 * The guide as a hologram: cyan wireframe body (public/c_*.svg) with separate eye and mouth strokes
 * layered on the face, so moods and talking are just combinations of parts.
 * All parts are positioned in the body drawing's own units (194 × 324).
 */
const W = 194;
const H = 324;

const BODY = { base: "/c_base.svg", presenting: "/c_hand_out.svg" } as const;

type Eyes = "happy" | "flat" | "confused" | "angry";
type Mouth = "smile" | "normal" | "open" | "o" | "frown" | "x";

/** Natural size of each part (from its SVG). */
const EYES: Record<Eyes, [number, number]> = { happy: [18, 4], flat: [17, 1], confused: [16, 5], angry: [19, 5] };
const MOUTHS: Record<Mouth, [number, number]> = { smile: [9, 4], normal: [7, 1], open: [10, 4], o: [9, 7], frown: [9, 4], x: [9, 7] };

/** Where the parts sit on the face (center points, body units). Tweak here if the art changes. */
const EYES_AT = { x: 72, y: 25 };
const MOUTH_AT = { x: 73.5, y: 37 };

const FACES: Record<Mood, { eyes: Eyes; mouth: Mouth }> = {
  happy: { eyes: "happy", mouth: "smile" },
  neutral: { eyes: "flat", mouth: "normal" },
  thinking: { eyes: "confused", mouth: "normal" },
  confused: { eyes: "confused", mouth: "o" },
  surprised: { eyes: "happy", mouth: "o" },
  angry: { eyes: "angry", mouth: "frown" },
  sad: { eyes: "confused", mouth: "frown" },
  dizzy: { eyes: "flat", mouth: "x" },
};

/** Mouth shapes cycled while she talks. */
const TALK: Mouth[] = ["open", "normal", "o", "open", "smile", "normal"];

/** Default mood per pose (a bubble can override it). */
const POSE_MOOD: Record<Pose, Mood> = { smiling: "happy", talking: "happy", presenting: "happy", showing: "happy", thinking: "thinking" };

const box = (cx: number, cy: number, [w, h]: [number, number]) => ({
  left: `${((cx - w / 2) / W) * 100}%`,
  top: `${((cy - h / 2) / H) * 100}%`,
  width: `${(w / W) * 100}%`,
  height: `${(Math.max(h, 1) / H) * 100}%`,
});

export function Hologram({ pose, mood, talking, presenting }: { pose: Pose; mood?: Mood; talking: boolean; presenting: boolean }) {
  const face = FACES[mood ?? POSE_MOOD[pose]];
  const [talkFrame, setTalkFrame] = useState(0);
  const [blink, setBlink] = useState(false);

  // Mouth flaps while the line is being typed.
  useEffect(() => {
    if (!talking) return;
    const t = setInterval(() => setTalkFrame((f) => f + 1), 110);
    return () => clearInterval(t);
  }, [talking]);

  // Blink every few seconds.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        setBlink(true);
        t = setTimeout(() => {
          setBlink(false);
          loop();
        }, 130);
      }, 2500 + Math.random() * 3000);
    };
    loop();
    return () => clearTimeout(t);
  }, []);

  const eyes: Eyes = blink ? "flat" : face.eyes;
  const mouth: Mouth = talking ? TALK[talkFrame % TALK.length] : face.mouth;
  const body = presenting || pose === "presenting" || pose === "showing" ? "presenting" : "base";

  return (
    <div className={`holo ${talking ? "is-talking" : ""}`} style={{ aspectRatio: `${W} / ${H}` }}>
      {(Object.keys(BODY) as (keyof typeof BODY)[]).map((k) => (
        <img key={k} className={`holo__body ${k === body ? "is-active" : ""}`} src={BODY[k]} alt="" draggable={false} />
      ))}
      <img className="holo__part" src={`/c_eyes_${eyes}.svg`} alt="" draggable={false} style={box(EYES_AT.x, EYES_AT.y, EYES[eyes])} />
      <img className="holo__part" src={`/c_mouth_${mouth}.svg`} alt="" draggable={false} style={box(MOUTH_AT.x, MOUTH_AT.y, MOUTHS[mouth])} />
    </div>
  );
}

/** Preload every part so swaps never flash. */
export function preloadHologram() {
  [...Object.values(BODY), ...Object.keys(EYES).map((e) => `/c_eyes_${e}.svg`), ...Object.keys(MOUTHS).map((m) => `/c_mouth_${m}.svg`)].forEach(
    (s) => (new Image().src = s),
  );
}
