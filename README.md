# Museum of Humanity's Successes (2006–2046)

Nuit de l'Info 2026. Next.js + TypeScript, CSS 3D (no WebGL).

```powershell
npm install
npm run dev        # http://localhost:3000
```

## How the museum is built

Everything comes from **`src/data/museum.layout.json`**: a hallway split into slots, with rooms on the left/right of each slot.
All placements are **local to a surface** (`back`, `front`, `left`, `right`, `floor`), in pixels (≈ cm).
Move or resize a room and its contents follow it. See `src/museum/types.ts` for the full schema.

| I want to… | Do this |
|---|---|
| Add a room | Rooms are eras. Add an entry to `rooms` with a `years: [from, to]` range and a free `side` + `slot` (raise `hallway.slots` if needed). Doors and waypoints are generated. |
| Add exhibit content | Create `src/data/exhibits/<id>.json` and add one import line in `src/data/exhibits/index.ts`. |
| Place exhibits / stickers | Open **`http://localhost:3000/?edit=1`** (dev only). Drag items, use *Place sticker* to click-drop stickers on any wall or floor, then **Save**: it writes the JSON. Commit it. |
| Hide a sticker behind a frame | In the editor, select the sticker → *hidden behind* → pick a wall object on the same surface. Clicking the frame lifts it. |
| Add sticker art | Drop an SVG/PNG in `public/stickers/`; it shows up in the editor's picker. |
| Use a picture as an exhibit | Drop a PNG/JPG in `public/objects/`. In the editor pick it under *Image* (when adding, or on a selected exhibit). Height follows the aspect ratio. Wall images: untick *picture frame* for cut-out PNGs. |

Controls: the arrow pad at the bottom (or arrow keys): ↑ walk forward, ↓ step back, ←/→ turn. Faded arrows mean you can't go that way.
Tap an exhibit to turn it (reveals what's hidden behind), press and hold to walk up to it and open its details; click anywhere to step back.

## Code map

```
src/museum/
  types.ts        layout schema
  geometry.ts     where spaces/surfaces sit in 3D (pure functions)
  waypoints.ts    navigation graph derived from the layout
  unproject.ts    screen point → surface coords (used by the editor)
  Scene.tsx       camera + render
  components/     Surface, SpaceView, ExhibitObject, StickerView, Hud, InspectPanel, StickerBook, SettingsMenu
src/editor/       ?edit=1 placement editor
src/store/        zustand: layout (editable), view (camera/UI), collection (persisted), editor
src/app/api/dev/  dev-only routes used by the editor (save layout, list stickers)
```

Hook points for the challenges: `InspectPanel.tsx` (adaptive descriptions, mascot, "ask the AI"), `collectionStore.ts` (snapshots → final catalogue).
