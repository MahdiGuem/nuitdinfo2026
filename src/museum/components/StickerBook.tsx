"use client";
import { useEffect, useMemo, type CSSProperties } from "react";
import { useBookStore } from "@/store/bookStore";
import { useCollectionStore } from "@/store/collectionStore";
import { REWARD_STICKERS } from "@/data/rewards";
import { isRoom, type Layout } from "../types";

interface Entry {
  sticker: { id: string; asset: string; rot?: number; name?: string };
  where: string;
}

/** All stickers in visiting order: hallway first, then rooms by era, then mini-game rewards. */
function useEntries(layout: Layout): Entry[] {
  return useMemo(() => {
    const rooms = [...layout.rooms].sort((a, b) => (isRoom(a) && isRoom(b) ? a.years[0] - b.years[0] : 0));
    const placed = [layout.hallway, ...rooms].flatMap((space) => space.stickers.map((sticker) => ({ sticker, where: space.name })));
    return [...placed, ...REWARD_STICKERS.map((r) => ({ sticker: r, where: r.where }))];
  }, [layout]);
}

/**
 * Closed book in the corner (sticker count on the cover). Hover peeks it open,
 * click opens the full spread. Collecting a sticker opens it and sticks the new one in.
 */
export function StickerBook({ layout }: { layout: Layout }) {
  const entries = useEntries(layout);
  const collected = useCollectionStore((s) => s.stickers);
  const { open, closing, freshId, show, close } = useBookStore();
  const found = entries.filter((e) => collected.includes(e.sticker.id)).length;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button className="book-closed" onClick={() => show()} aria-label={`Sticker book, ${found} of ${entries.length} found`}>
        <span className="book-closed__pages" />
        <span className="book-closed__cover">
          <span className="book-closed__count">
            {found}
            <small>/{entries.length}</small>
          </span>
          <span className="book-closed__label">Stickers</span>
        </span>
      </button>

      {open && (
        <div className={`book-overlay ${closing ? "is-closing" : ""}`} onClick={close}>
          <div
            className={`book-open ${closing ? "is-closing" : ""}`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Sticker book"
          >
            {/* The left page is a two-sided leaf: the blue cover outside, the intro page inside.
                It starts closed over the right page and swings open on the spine. */}
            <div className="book-leaf">
            <section className="book-page book-page--left">
              <h2>Sticker Book</h2>
              <p className="book-page__sub">Souvenirs from 2046, before the memories fade.</p>
              <div className="book-progress">
                <span>
                  {found} / {entries.length}
                </span>
                <div className="book-progress__bar">
                  <div style={{ width: `${entries.length ? (found / entries.length) * 100 : 0}%` }} />
                </div>
              </div>
              <p className="book-page__hint">
                {found === entries.length
                  ? "Complete! You found every sticker."
                  : "Stickers hide on the walls of the rooms and the hall. Catch the penguin for a bonus one."}
              </p>
            </section>
            <div className="book-cover" aria-hidden>
              <span className="book-cover__count">
                {found}
                <small>/{entries.length}</small>
              </span>
              <span className="book-cover__label">Stickers</span>
            </div>
            </div>
            <section className="book-page book-page--right">
              <ul className="book-grid">
                {entries.map(({ sticker, where }) => {
                  const has = collected.includes(sticker.id);
                  return (
                    <li
                      key={sticker.id}
                      className={`book-slot ${has ? "is-collected" : ""} ${sticker.id === freshId ? "is-fresh" : ""}`}
                      style={{ "--rot": `${(sticker.rot ?? 0) * 0.6}deg` } as CSSProperties}
                    >
                      <div className="book-slot__art">
                        <img src={sticker.asset} alt="" draggable={false} />
                      </div>
                      <span className="book-slot__where">{has ? (sticker.name ?? where) : where}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
            <button className="book-open__close" onClick={close} aria-label="Close sticker book">
              ×
            </button>
          </div>
        </div>
      )}
    </>
  );
}
