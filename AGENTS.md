# AGENTS.md — Museum of Humanity's Successes (2006–2046)

Nuit de l'Info 2026, 2-person team. A visitor makes a brief trip to 2046 and walks through a
**CSS-3D museum** of smart and surprising inventions from 2006–2046 before the memories fade.
Flow: walk the museum → inspect exhibits with a guide mascot → collect stickers and snapshots →
generate a final visitor catalogue. Deployed on Vercel.

## Challenges we are targeting

| Challenge | Where it plugs in |
|---|---|
| **Casse-site** (brick-breaker twist) | Separate mini-game. It can use page/DOM elements as bricks. |
| **Description Produit Caméléon** (adaptive descriptions) | `src/museum/components/InspectPanel.tsx` + exhibit JSON (add description variants) |
| **Faire revenir une mascotte d'antan** (helpful, non-annoying guide) | New HUD-level component. React to `useViewStore` (node, inspectedId). |
| _Sticker book / final catalogue_ | `src/museum/components/StickerBook.tsx` (+ `collectionStore`) |
| **IA qu'à demander** | Inspect panel / mascot ("ask about this exhibit") |
| **Le pingouin prend la page !** (mini-game using DOM elements) | Separate mini-game over the page |

## Commands

```powershell
npm run dev         # http://localhost:3000   (editor: http://localhost:3000/?edit=1)
npm run typecheck   # tsc --noEmit — run before every commit
npm run build
```

Stack: Next.js 16 (App Router, `src/app`), React 19, TypeScript 5 (strict), zustand 5. No Tailwind:
plain CSS in `src/app/globals.css`. No WebGL/three.js. Everything 3D is CSS transforms.

## Architecture

```
src/data/museum.layout.json   THE source of truth for geometry + placements (the editor writes it)
src/data/exhibits/*.json      exhibit content {id,title,year,tagline,description}; register in exhibits/index.ts
src/museum/types.ts           layout schema (read this first)
src/museum/geometry.ts        pure math: space poses, surface transforms, door openings, wall pieces
src/museum/waypoints.ts       nav graph DERIVED from layout (hallway slot nodes + room viewpoints)
src/museum/unproject.ts       screen point → surface coords (ray/plane through the composed CSS matrix)
src/museum/Scene.tsx          camera transform (node view or exhibit close-up), room culling, mounts HUD/editor
src/museum/camera.ts          PERSPECTIVE / EYE_HEIGHT / PITCH
src/museum/focus.ts           close-up camera placement in front of an exhibit
src/museum/hold.ts            press-and-hold gesture (tap = turn the object, hold = close-up + details card)
src/museum/components/        Surface, SpaceView, ExhibitObject, StickerView, Box, Hud (arrow pad), InspectPanel,
                              StickerBook, SettingsMenu, HoldRing
src/assistant/api.ts          assistant "brains" PLACEHOLDERS: askAssistant (Talk), planTour (Guided tour). Replace these, keep signatures
src/assistant/actions.ts      orb actions (takeMeSomewhere, talk, guidedTour), exhibitBubble, startTour/endTour (tour runner)
src/assistant/travel.ts       pathBetween (BFS on the nav graph), walkTo (step-by-step walk, interruptible)
src/museum/components/Assistant.tsx  guide mascot: sprite poses, speech bubble (typewriter/choices/input), orb menu, mute + call-back tab
src/editor/                   ?edit=1 placement editor (dev only)
src/store/                    zustand: layoutStore (editable layout), viewStore (camera/UI), settingsStore (gear menu, persisted),
                              bookStore (sticker book open/fresh sticker), assistantStore (bubble, pose, orbs, tour; `muted` persisted),
                              collectionStore (persisted to localStorage), editorStore
src/app/api/dev/              dev-only routes: POST layout (writes the JSON), GET sticker assets
public/stickers/              sticker art (auto-listed in the editor)
public/assistant/             guide sprites: smiling, talking, presenting, thinking, showing (.png; paths in assistantStore SPRITES;
                              a drawn placeholder shows while a file is missing)
public/objects/               exhibit pictures (`MuseumObject.asset`; transparent PNG cut-outs work best)
```

### Layout model (do not break these rules)

- **Rooms are eras.** Each room has `years: [from, to]`. An exhibit goes in the room whose range holds its
  `year`; the editor warns otherwise. Rooms are ordered chronologically along the hallway.
- The hallway is split into `slots`; a room sits at `side: "left" | "right"` of a `slot`. Room `size.w`
  (along the hallway) must be ≤ `hallway.slotWidth`.
- **All placements are local to a surface**: `{ surface: back|front|left|right|floor, x, y }` in px (≈ cm).
  Never store world coordinates. Walls: origin top-left as seen from inside, y down. Floor: x right
  (seen from the door), y from back wall (0) to door (d).
- Wall objects = framed planes (`frame: false` for cut-out PNGs). Floor objects use `mount: table | pedestal | stand`.
  `asset` shows a picture instead of the placeholder card. Keep `w/h` at the image aspect ratio.
- `Sticker.behind = <wall object id>` hides a sticker behind a frame; clicking the frame lifts it.
- Doors, waypoints and nav arrows are **generated**. Don't hand-author them. Extra standing points go in
  `room.viewpoints`.
- Layout and content are separate on purpose (fewer merge conflicts between the two of us).

### 3D conventions

- World frame: x right, **y down**, z toward the viewer. Floor is `y = 0`. The hallway starts at `z = 0` and runs to −z.
- Space-local frame: entrance at `z = 0`, the space extends to −z by its depth.
- Yaw follows CSS `rotateY`: `rotateY(yaw)` maps forward (−z) to the facing direction; + turns left.
  `viewStore.yaw` is **unwrapped** (continuous) so transitions take the short way. Use `angleDelta`.
- Camera = one transform on `.world`: `translateZ(P) rotateX(PITCH) rotateY(-yaw) translate3d(-x, EYE, -z)`.
  `PERSPECTIVE` in `camera.ts` must match the stage CSS perspective.
- Floor-local frame (children of the floor surface): X right, Y toward the door, **Z up**. See `Box.tsx`
  for building solids.

## Gotchas we already hit

- **Never use `event.offsetX/offsetY` on 3D elements.** Chrome returns wrong values under `perspective`.
  Use `screenToElement()` / `pointOnSurface()` from `unproject.ts`.
- Don't mix React `background` and `backgroundColor` in one style object (the colour gets wiped). Use one.
- Coplanar or near-coplanar planes z-fight. Items get a
  small `translateZ`.
- Every 3D container needs `transform-style: preserve-3d`. Faces use `backface-visibility: hidden`
  (normals must point inward for room walls).
- Client state (localStorage) causes hydration mismatches. `Scene` renders only after mount; keep new
  stateful UI client-only too.
- Editor/API routes are guarded by `NODE_ENV === "development"`. Vercel's filesystem is read-only.

## Conventions

- TypeScript strict; path alias `@/*` → `src/*`. Keep geometry/math pure (no React) in `src/museum/*.ts`.
- Cross-component state goes in a zustand store; read it with `useStore.getState()` inside event handlers.
- UI highlight colour is **blue** (`--accent: #3a86ff`). Editor selection is cyan (`--select`). Per-room
  `theme.accent` only tints that room's placeholder artwork.
- Placeholder exhibit text says "Placeholder text:". Replace it rather than inventing more filler.
- Verify visual changes in the browser (dev server), not only with the type-check.

## Git

- Remote: `https://github.com/MahdiGuem/nuitdinfo20226.git`, branch `main`.
- **No `Co-Authored-By` / AI attribution trailers in commit messages.**

### Commits

- **One-line, simple, clear** commit messages. No body needed.
- **Conventional Commits** format: `<type>(<scope>): <short summary>`. Imperative, lowercase, no trailing period.
- `<type>` ∈ `feat`, `fix`, `refactor`, `docs`, `style`, `test`, `chore`, `perf`, `build`, `ci`; `<scope>` = touched area.
- Examples: `feat(assistant): answer exhibit questions`, `feat(tour): plan real stops from layout`, `fix(mcp): validate sticker id`.
- Commit `museum.layout.json` after saving from the editor. Don't commit `.next/`, `node_modules/`,
  `next-env.d.ts`, `*.tsbuildinfo`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
