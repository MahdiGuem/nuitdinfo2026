# Museum of Humanity's Successes (2026–2046)

**Nuit de l'Info 2026 · team Jupiter** (Mahdi Guemri, Mohamed Hajji)

The Curator made a brief trip to 2046 and stored what he saw in a digital museum before the memories fade.
Walk the rooms (one per year), collect the stickers, and find out what the guide is really here for.
Next.js 16 + TypeScript, everything 3D is plain CSS (no WebGL).

## Run it

```powershell
npm install
npm run dev        # http://localhost:3000
```

Optional keys go in `.env.local` (and in Vercel → Settings → Environment Variables):

| Variable | What for |
|---|---|
| `GEMINI_API_KEY` | AI answers from the guide (*Talk*) and the Decathlon room. Free key from Google AI Studio. Without it the museum still works. |
| `MCP_API_KEY` | Password for MCP clients. Any long random string. Required for MCP. |
| `MCP_PUBLIC_URL` | Deployed site URL, e.g. `https://your-app.vercel.app`. Required for MCP on Vercel. |

## Controls

- **Arrow pad / arrow keys:** ↑ walk, ↓ step back, ←/→ turn. Faded arrows: you can't go that way.
- **Tap an exhibit** to turn it, **press and hold** to walk up to it and read about it. Click anywhere to step back.
- **Sticker book:** bottom right. **Settings** (gear, top right): text size, beginner/expert details, calm mode, reset.
- **The guide** sits in your left hand. Click her for *Take me somewhere*, *Talk* or *Guided tour*.

Progress is saved in the browser. To replay a challenge from scratch: **Settings → Reset stickers and story**.

## Challenges: how to reach each one

### Le pingouin prend la page ! (penguin)

1. Walk to the **2045** room (third door on the left).
2. Click the **penguin statue**. He jumps off his stand and runs away through the museum.
3. Find him where he hides and click him. The guide gives hints. **Catch him 3 times** to win the Pengu sticker.
4. After winning, the penguin button (top right) replays the chase.

### Decathlon (secret room)

1. Find the sticker in the **2036** room (second door on the left, sticker on the back wall).
2. Picking it up starts the scene: the guide remembers the logo and walks you to a **door that wasn't there before**.
3. Inside, the room is dark: a spotlight shows the **RS 100 socks**, then the **GRVL AF gravel bike** (the guide rides it).
4. Product panels: pick a colour and size, switch tabs, and *Listen* to have them read aloud.
   Beginner/expert wording and text size are in Settings.

### Casse-site (smash the museum)

1. Collect **all 7 stickers**: one in the hallway, one in each room except 2045, plus the Pengu sticker from the penguin chase.
2. The guide remembers why she is here, and the **bat** appears at the top right.
3. Take the bat and click exhibits: first hit cracks, second smashes, third breaks the stand.
   The penguin and the Decathlon products are protected.
4. Smash all **5** remaining exhibits to get the ending and the end screen.
5. **Settings → Repair the museum** puts everything back.

### IA qu'à demander (MCP)

An AI client (Claude, Cursor, VS Code, OpenCode…) can read the museum and drive your visit live.

1. Set `MCP_API_KEY` in `.env.local` and start the site.
2. Add a remote MCP server in your client:
   - URL: `http://localhost:3000/api/mcp` (deployed: `https://<your-app>/api/mcp`)
   - Header: `Authorization: Bearer <MCP_API_KEY>`

   Claude Desktop config example:
   ```json
   {
     "mcpServers": {
       "museum": {
         "url": "http://localhost:3000/api/mcp",
         "headers": { "Authorization": "Bearer <MCP_API_KEY>" }
       }
     }
   }
   ```
   OpenCode is preconfigured in `.opencode/opencode.json`: export `MCP_API_KEY` in your shell, then run `opencode`.
3. Open the museum, click **MCP** (top right) and **Copy** your visitor id. Give it to the AI when asked.
4. Ask, for example: *"Take me to the 2046 room, open the crash ship close-up and tell me what it is."*

What the AI can do: list rooms, search and read exhibits, walk you to a room, open an exhibit, run or stop a guided tour,
read your progress, play the penguin chase, and (once every sticker is collected) use the bat or repair the museum.
Full tool list and security notes: [MCP.md](MCP.md).

Test without a client:

```powershell
npx @modelcontextprotocol/inspector --cli --url http://localhost:3000/api/mcp --header "Authorization: Bearer <MCP_API_KEY>" --method tools/list
```

## Editing the museum

- **Placement editor:** `http://localhost:3000/?edit=1` (dev only). Drag exhibits and stickers, then **Save**. It writes `src/data/museum.layout.json`; commit that file.
- **Layout:** `src/data/museum.layout.json`. Rooms are years along a hallway; placements are local to a wall or the floor. Schema in `src/museum/types.ts`.
- **Exhibit text:** `src/data/exhibits/<id>.json`, registered in `src/data/exhibits/index.ts`.
- **Images:** exhibit pictures in `public/objects/`, sticker art in `public/stickers/`. Both show up in the editor.

## Code map

```
src/museum/      3D scene: geometry, navigation, camera, components (HUD, sticker book, guide, settings…)
src/assistant/   the guide: actions, tours, walking
src/story/       intro, sticker ending and finale scenes
src/decathlon/   secret room cinematic + product data
src/break/       smash mode
src/penguin/     penguin chase
src/mcp/         MCP server tools (endpoint: src/app/api/mcp)
src/ai/          Gemini provider, tour planner
src/store/       zustand stores
src/editor/      ?edit=1 placement editor
```

Type-check before committing: `npm run typecheck`.
