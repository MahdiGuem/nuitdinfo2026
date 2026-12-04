"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { closeProduct, endCinematic, enterRoom, playReveal, PRODUCT_OBJECT, productShift, ROOM_ID, setGraph, UNLOCK_STICKER } from "@/decathlon/cinematic";
import { allDestroyed } from "@/break/targets";
import { useAssistantStore } from "@/store/assistantStore";
import { useBreakStore } from "@/store/breakStore";
import { useLayoutStore } from "@/store/layoutStore";
import { useCollectionStore } from "@/store/collectionStore";
import { useDecathlonStore, type Product } from "@/store/decathlonStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useViewStore } from "@/store/viewStore";
import { playFinale, skipIntro } from "@/story/story";
import type { NavGraph } from "../../waypoints";
import { ProductPanel } from "./ProductPanel";

/** Spotlight radius per product (screen px). */
const SPOT_R: Record<Product, number> = { socks: 250, bike: 360 };

/**
 * Director of the cinematic layer and the secret Decathlon room: starts the reveal when the sticker is picked
 * up, plays the dark-room intro on a first visit, maps close-ups of the products to their hologram panels, and
 * draws the black bars, the darkness with its spotlight, the subtitles and Skip.
 */
export function Decathlon({ graph }: { graph: NavGraph }) {
  const phase = useDecathlonStore((s) => s.phase);
  const spotOn = useDecathlonStore((s) => s.spot);
  const subtitle = useDecathlonStore((s) => s.subtitle);
  const captionOnly = useDecathlonStore((s) => s.captionOnly);
  const calm = useSettingsStore((s) => s.calm);
  const muted = useAssistantStore((s) => s.muted);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    setGraph(graph);
  }, [graph]);

  // Picking up the sticker reveals the room (once).
  useEffect(
    () =>
      useCollectionStore.subscribe((st, prev) => {
        const got = st.stickers.includes(UNLOCK_STICKER) && !prev.stickers.includes(UNLOCK_STICKER);
        if (got && !useDecathlonStore.getState().seen) setTimeout(() => void playReveal(), 900);
      }),
    [],
  );

  // The last destroyable memory smashed: the finale.
  useEffect(
    () =>
      useBreakStore.subscribe((st, prev) => {
        if (st.smashed > prev.smashed && allDestroyed(useLayoutStore.getState().layout)) void playFinale();
      }),
    [],
  );

  // First visit without the reveal (e.g. after a reload): the dark room still waits for them.
  // Close-ups of the products open their panels; walking away closes them.
  useEffect(
    () =>
      useViewStore.subscribe((v, prev) => {
        const dec = useDecathlonStore.getState();
        if (v.nodeId !== prev.nodeId && v.nodeId === `${ROOM_ID}-0` && !dec.seen && dec.phase === "off") void enterRoom();
        if (v.focus === prev.focus && v.inspectedId === prev.inspectedId) return;
        if (dec.phase !== "off") return; // the script drives the panels
        const product = (Object.keys(PRODUCT_OBJECT) as Product[]).find((p) => v.focus && PRODUCT_OBJECT[p] === v.inspectedId);
        if (product && dec.panel !== product) dec.set({ panel: product });
        if (!v.focus && dec.panel) dec.set({ panel: null, spot: null });
      }),
    [],
  );

  // Esc skips the scene playing; otherwise it closes an open product panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const dec = useDecathlonStore.getState();
      if (dec.phase !== "off") return skip();
      if (dec.panel) closeProduct();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const measure = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const on = phase !== "off";
  const dark = phase === "dark" || phase === "socks" || phase === "bike";
  const shift = size.w ? productShift() : 0;
  const spot: CSSProperties = {
    ["--spot-x" as string]: `${size.w / 2 - shift}px`,
    ["--spot-y" as string]: `${size.w >= 760 ? size.h / 2 : size.h * 0.3}px`,
    ["--spot-r" as string]: `${dark && spotOn ? SPOT_R[spotOn] : 0}px`,
  };

  return (
    <>
      <div className={`dec-dark ${dark ? "is-on" : ""} ${calm ? "is-calm" : ""}`} style={spot} aria-hidden>
        <div className="dec-dark__beam" />
      </div>
      <div className={`cine-bars ${on ? "is-on" : ""}`}>
        <div className="cine-bars__top" />
        <div className="cine-bars__bottom">
          {on && subtitle && (captionOnly || muted || calm) && (
            <p className="cine-bars__subtitle" aria-live="polite">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {on && (
        <button className="cine-skip" onClick={skip}>
          Skip <kbd>Esc</kbd>
        </button>
      )}
      <ProductPanel />
    </>
  );
}

function skip() {
  if (useDecathlonStore.getState().phase === "intro") skipIntro();
  else endCinematic();
}
