"use client";
import { useEffect, useRef, useState } from "react";
import { playIntro } from "@/story/story";

/** Background art of the opening scene. */
const SCENE = "/intro_bg.svg";

/** Opening scene: the art, the title and Start. Start plays the intro (bars, the hand rises, the guide appears). */
export function TitleScreen() {
  const [leaving, setLeaving] = useState(false);
  const start = useRef<HTMLButtonElement>(null);

  useEffect(() => start.current?.focus(), []);

  const go = () => {
    if (leaving) return;
    setLeaving(true);
    // Fade the title out, then hand over to the intro scene.
    setTimeout(() => void playIntro(), 600);
  };

  return (
    <div className={`title-screen ${leaving ? "is-leaving" : ""}`} style={{ backgroundImage: `url(${SCENE})` }}>
      <div className="title-screen__card">
        <div className="title-screen__text">
          <p className="title-screen__kicker">A digital museum of memories</p>
          <h1>Museum of Humanity&apos;s Successes</h1>
          <p className="title-screen__years">2026 – 2046</p>
        </div>
        <button ref={start} className="title-screen__start" onClick={go}>
          Start
        </button>
      </div>
    </div>
  );
}
