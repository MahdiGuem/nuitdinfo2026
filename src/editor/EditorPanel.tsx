"use client";
import { useEffect, useState } from "react";
import { EXHIBITS } from "@/data/exhibits";
import { SURFACES, WALLS, spaceDims } from "@/museum/geometry";
import { isRoom, type Mount, type MuseumObject, type SpaceDef, type Sticker, type SurfaceId } from "@/museum/types";
import { useEditorStore } from "@/store/editorStore";
import { findItem, useLayoutStore } from "@/store/layoutStore";

const BY_YEAR = Object.values(EXHIBITS).sort((a, b) => a.year - b.year);

interface Assets {
  stickers: string[];
  objects: string[];
}

/** Height that keeps an image's aspect ratio at the given width. */
function heightForWidth(src: string, w: number): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(Math.round((w * img.naturalHeight) / (img.naturalWidth || 1)));
    img.onerror = () => resolve(w);
    img.src = src;
  });
}

/** PNG/WebP/SVG are usually cut-outs (transparent): hang them without a frame. Photos get a frame. */
const defaultFrame = (src: string) => !/\.(png|webp|svg|gif|avif)$/i.test(src);

function ImagePicker({ images, value, onChange }: { images: string[]; value?: string; onChange: (v?: string) => void }) {
  return (
    <div className="editor__assets">
      <button className={!value ? "is-on" : ""} onClick={() => onChange(undefined)} title="No image (placeholder card)">
        <span className="editor__none">none</span>
      </button>
      {images.map((a) => (
        <button key={a} className={a === value ? "is-on" : ""} onClick={() => onChange(a)} title={a}>
          <img src={a} alt="" />
        </button>
      ))}
      {images.length === 0 && <span className="editor__hint">Drop PNGs in public/objects/</span>}
    </div>
  );
}

/** Rooms are eras: flag an exhibit whose year falls outside its room's range. */
function EraWarning({ exhibitId, space }: { exhibitId: string; space: SpaceDef }) {
  const year = EXHIBITS[exhibitId]?.year;
  if (!isRoom(space) || year === undefined) return null;
  const [from, to] = space.years;
  if (year >= from && year <= to) return null;
  return (
    <p className="editor__warn">
      ⚠ {year} is outside this room ({from}–{to})
    </p>
  );
}

/**
 * Placement editor (dev only, open with ?edit=1).
 * Drag items on their surfaces, click a surface to drop stickers, then Save → writes museum.layout.json.
 */
export function EditorPanel({ currentSpaceId }: { currentSpaceId: string }) {
  const layout = useLayoutStore((s) => s.layout);
  const dirty = useLayoutStore((s) => s.dirty);
  const { tool, setTool, selectedId, select, stickerAsset, setStickerAsset } = useEditorStore();
  const [assets, setAssets] = useState<Assets>({ stickers: [], objects: [] });
  const [status, setStatus] = useState("");
  const [newExhibit, setNewExhibit] = useState(BY_YEAR[0].id);
  const [newImage, setNewImage] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetch("/api/dev/assets")
      .then((r) => r.json())
      .then((d: Assets) => setAssets(d))
      .catch(() => setAssets({ stickers: [], objects: [] }));
  }, []);

  const space = layout.hallway.id === currentSpaceId ? layout.hallway : layout.rooms.find((r) => r.id === currentSpaceId)!;
  const selected = selectedId ? findItem(layout, selectedId) : undefined;

  const save = async () => {
    setStatus("Saving…");
    const res = await fetch("/api/dev/layout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(layout),
    });
    if (res.ok) {
      useLayoutStore.getState().markSaved();
      setStatus("Saved ✓");
    } else setStatus(`Save failed: ${await res.text()}`);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(layout, null, 2));
    setStatus("JSON copied ✓");
  };

  const addObject = async (where: "wall" | "floor") => {
    const dims = spaceDims(layout, space);
    const w = where === "wall" ? 240 : 150;
    // With an image, height follows the picture's aspect ratio.
    const h = newImage ? await heightForWidth(newImage, w) : where === "wall" ? 170 : 110;
    const image = newImage ? { asset: newImage, ...(where === "wall" ? { frame: defaultFrame(newImage) } : {}) } : {};
    const o: Omit<MuseumObject, "id"> =
      where === "wall"
        ? { exhibit: newExhibit, surface: "back", x: Math.round(dims.w / 2), y: Math.round(dims.h * 0.45), w, h, ...image }
        : { exhibit: newExhibit, surface: "floor", x: Math.round(dims.w / 2), y: Math.round(dims.d / 2), w, h, mount: "table", ...image };
    select(useLayoutStore.getState().addObject(space.id, o));
  };

  return (
    <aside className="editor">
      <header className="editor__head">
        <strong>Editor</strong>
        <span className={`editor__dirty ${dirty ? "is-dirty" : ""}`}>{dirty ? "unsaved" : "saved"}</span>
        <button onClick={save} disabled={!dirty}>
          Save
        </button>
        <button onClick={copy}>Copy JSON</button>
      </header>
      {status && <p className="editor__status">{status}</p>}

      <section>
        <h3>Tool</h3>
        <div className="editor__row">
          <button className={tool === "select" ? "is-on" : ""} onClick={() => setTool("select")}>
            Select / drag
          </button>
          <button className={tool === "place-sticker" ? "is-on" : ""} onClick={() => setTool("place-sticker")}>
            Place sticker
          </button>
        </div>
        {tool === "place-sticker" && (
          <>
            <p className="editor__hint">Click any wall or floor to drop this sticker:</p>
            <div className="editor__assets">
              {assets.stickers.map((a) => (
                <button key={a} className={a === stickerAsset ? "is-on" : ""} onClick={() => setStickerAsset(a)} title={a}>
                  <img src={a} alt="" />
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section>
        <h3>Add exhibit to “{space.name}”</h3>
        <div className="editor__row">
          <select value={newExhibit} onChange={(e) => setNewExhibit(e.target.value)}>
            {BY_YEAR.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.year} · {ex.title}
              </option>
            ))}
          </select>
          <button onClick={() => addObject("wall")}>On wall</button>
          <button onClick={() => addObject("floor")}>On floor</button>
        </div>
        <p className="editor__hint">Image (from public/objects):</p>
        <ImagePicker images={assets.objects} value={newImage} onChange={setNewImage} />
      </section>

      {selected ? (
        <ItemForm key={selected.item.id} found={selected} objectImages={assets.objects} />
      ) : (
        <p className="editor__hint">Select an item to edit it. Drag items to move them (even onto another wall or room).</p>
      )}

      <section>
        <h3>In “{space.name}”</h3>
        <ul className="editor__list">
          {[...space.objects.map((o) => ({ id: o.id, label: `▣ ${o.id}`, s: o.surface })), ...space.stickers.map((s) => ({ id: s.id, label: `● ${s.id}`, s: s.surface }))].map(
            (it) => (
              <li key={it.id}>
                <button className={it.id === selectedId ? "is-on" : ""} onClick={() => select(it.id)}>
                  {it.label} <em>{it.s}</em>
                </button>
              </li>
            ),
          )}
        </ul>
      </section>
      <p className="editor__hint">Keys: ←/→ turn · ↑ walk · Del removes selection.</p>
    </aside>
  );
}

function ItemForm({ found, objectImages }: { found: NonNullable<ReturnType<typeof findItem>>; objectImages: string[] }) {
  const { updateItem, removeItem } = useLayoutStore.getState();
  const { item, kind, space } = found;
  const num = (key: string, label = key) => (
    <label>
      {label}
      <input
        type="number"
        value={(item as unknown as Record<string, number>)[key] ?? 0}
        onChange={(e) => updateItem(item.id, { [key]: Number(e.target.value) })}
      />
    </label>
  );

  const setSurface = (surface: SurfaceId) => updateItem(item.id, { surface });

  return (
    <section className="editor__form">
      <h3>
        {kind === "object" ? "Exhibit" : "Sticker"} <code>{item.id}</code>
      </h3>
      <label>
        surface
        <select value={item.surface} onChange={(e) => setSurface(e.target.value as SurfaceId)}>
          {(kind === "sticker" ? SURFACES : item.surface === "floor" ? (["floor"] as SurfaceId[]) : WALLS).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <div className="editor__grid">
        {num("x")}
        {num("y")}
        {kind === "sticker" ? (
          num("size")
        ) : (
          <>
            <label>
              w
              <input
                type="number"
                value={(item as MuseumObject).w}
                onChange={(e) => {
                  // Images keep their aspect ratio when resized.
                  const o = item as MuseumObject;
                  const w = Number(e.target.value);
                  updateItem(item.id, o.asset && o.w > 0 ? { w, h: Math.round((o.h * w) / o.w) } : { w });
                }}
              />
            </label>
            {num("h")}
          </>
        )}
        {num("rot", "rot°")}
      </div>

      {kind === "object" && (
        <>
          <label>
            exhibit
            <select value={(item as MuseumObject).exhibit} onChange={(e) => updateItem(item.id, { exhibit: e.target.value })}>
              {BY_YEAR.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.year} · {ex.title}
                </option>
              ))}
            </select>
          </label>
          <EraWarning exhibitId={(item as MuseumObject).exhibit} space={space} />
          {item.surface === "floor" && (
            <label>
              mount
              <select value={(item as MuseumObject).mount ?? "table"} onChange={(e) => updateItem(item.id, { mount: e.target.value as Mount })}>
                <option>table</option>
                <option>pedestal</option>
                <option>stand</option>
              </select>
            </label>
          )}
          <label>image</label>
          <ImagePicker
            images={objectImages}
            value={(item as MuseumObject).asset}
            onChange={async (asset) => {
              const o = item as MuseumObject;
              if (!asset) return updateItem(item.id, { asset: undefined, frame: undefined });
              updateItem(item.id, {
                asset,
                h: await heightForWidth(asset, o.w),
                ...(o.surface !== "floor" && o.frame === undefined ? { frame: defaultFrame(asset) } : {}),
              });
            }}
          />
          {item.surface !== "floor" && (item as MuseumObject).asset && (
            <label className="editor__check">
              <input
                type="checkbox"
                checked={(item as MuseumObject).frame !== false}
                onChange={(e) => updateItem(item.id, { frame: e.target.checked })}
              />
              picture frame (off for cut-out PNGs)
            </label>
          )}
        </>
      )}

      {kind === "sticker" && (
        <>
          <label>
            asset
            <input value={(item as Sticker).asset} onChange={(e) => updateItem(item.id, { asset: e.target.value })} />
          </label>
          <label>
            hidden behind
            <select
              value={(item as Sticker).behind ?? ""}
              onChange={(e) => updateItem(item.id, { behind: e.target.value || undefined })}
            >
              <option value="">— nothing —</option>
              {space.objects
                .filter((o) => o.surface === item.surface && o.surface !== "floor")
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id}
                  </option>
                ))}
            </select>
          </label>
        </>
      )}

      <button
        className="editor__danger"
        onClick={() => {
          removeItem(item.id);
          useEditorStore.getState().select(null);
        }}
      >
        Delete
      </button>
    </section>
  );
}
