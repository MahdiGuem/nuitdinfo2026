# Museum MCP server — "IA qu'à demander"

An MCP (Model Context Protocol) server built into the museum site. An AI client can read the
**real** exhibition catalogue and layout, and can **act** on a visitor's open browser tab:
walk to a room, open an exhibit close-up, start or stop the guided tour.

Endpoint (same Next.js app as the site):

```
http://localhost:3000/api/mcp          # local
https://<your-vercel-app>/api/mcp      # deployed
```

The server uses the official TypeScript SDK v2 (`@modelcontextprotocol/server`) over
**Streamable HTTP**, stateless per request. It speaks the 2026-07-28 protocol and also
serves older clients using the classic `initialize` handshake.

---

## 1. Environment

Add to `.env.local` locally and to Vercel project settings in production (never commit):

| Variable | Meaning |
|---|---|
| `MCP_API_KEY` | Bearer token clients must send. Required — the endpoint refuses to start without it. |
| `MCP_PUBLIC_URL` | Public site URL, used to build fallback deep links and to allow the Host header. Example: `https://museum-2046.vercel.app`. |
| `MCP_ALLOWED_HOSTS` | Optional comma-separated extra Host names. |

---

## 2. Connect a client

### OpenCode (this repo includes `.opencode/opencode.json`)

Export the same key in the shell that starts OpenCode, then check the connection:

```powershell
$env:MCP_API_KEY = "local-mcp-demo-key-2026"
opencode mcp list
```

The project config declares:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "museum": {
        "type": "remote",
        "url": "http://127.0.0.1:3000/api/mcp",
        "oauth": false,
        "headers": { "Authorization": "Bearer {env:MCP_API_KEY}" },
        "codemode": false
      }
    }
  }
}
```

For deployment, change `url` to `https://<your-vercel-app>/api/mcp`. Under Code Mode the tools
are also reachable as `tools.museum.<tool>(...)`.

OpenCode resolves `{env:MCP_API_KEY}` in its background service, so export the key **before**
starting OpenCode. The config uses `127.0.0.1` rather than `localhost`: some OpenCode builds
resolve `localhost` to IPv6 while Next dev binds IPv4.

### Claude Desktop / Claude web

Add a custom connector with the URL above and the Bearer token. In Claude web:
Settings → Connectors → Add custom connector. In Claude Desktop, use the MCP config file:

```json
{
  "mcpServers": {
    "museum": {
      "url": "http://localhost:3000/api/mcp",
      "headers": { "Authorization": "Bearer local-mcp-demo-key-2026" }
    }
  }
}
```

### Cursor / VS Code

Add a remote MCP server with the same URL and `Authorization: Bearer <MCP_API_KEY>` header.

### MCP Inspector (CLI)

```sh
npx @modelcontextprotocol/inspector --cli \
  --url http://localhost:3000/api/mcp \
  --header "Authorization: Bearer local-mcp-demo-key-2026" \
  --method tools/list
```

Run the Inspector UI with `npx @modelcontextprotocol/inspector` and paste the URL and header
in the connection form.

---

## 3. Visitor id — how acting tools reach a browser

Read tools work without a visitor. Acting tools need `visitor_id`, a random id generated per
browser tab and shown by the **MCP** button at the top right of the museum.

1. Open the museum in a browser tab.
2. Click **MCP** → **Copy** next to the visitor id.
3. Tell your AI client that id (or let it ask for it), then ask for an action.

The tab publishes a small presence snapshot (room, open exhibit, sticker count) every 1.2 s
and drains queued commands. Commands expire after 90 s and the queue holds at most 8 items.
Each acting tool also returns a `?mcp=` deep link that performs the same action if polling is
unavailable (e.g. a serverless instance boundary).

---

## 4. Tools

Names and descriptions are defined once in `src/ai/tools.ts` and reused here, so the guide
and external AI clients see the same vocabulary.

| Tool | Kind | Arguments | Result |
|---|---|---|---|
| `museum_list_rooms` | read | — | Real era rooms, year ranges, exhibit ids |
| `museum_search_exhibits` | read | `query?`, `yearMin?`, `yearMax?`, `roomId?`, `limit≤20` | Matching real exhibits + room |
| `museum_get_exhibit` | read | `exhibitId` | Real title, year, tagline, description, fun fact |
| `museum_get_context` | read | `visitor_id` | Visitor's room, open exhibit, sticker progress, broken count, penguin phase/found |
| `museum_plan_tour` | action (plan only) | `yearMin?`, `yearMax?`, `maxStops≤12`, `focusExhibitIds[]` | Deterministic tour plan over real layout objects |
| `museum_navigate_to_room` | **acting** | `visitor_id`, `roomId` | Walks the visitor to the room viewpoint |
| `museum_focus_exhibit` | **acting** | `visitor_id`, `objectId` | Opens a close-up + details card |
| `museum_guided_tour` | **acting** | `visitor_id`, `yearMin?`, `yearMax?`, `maxStops?` | Starts a real guided tour in the browser |
| `museum_unfocus` | acting | `visitor_id` | Steps back from a close-up |
| `museum_stop_tour` | acting | `visitor_id` | Stops the active tour |
| `museum_break_exhibit` | **acting (destructive)** | `visitor_id`, `objectId`, `confirm: "BREAK"` | Hits one real exhibit once: cracked → smashed → mount smashed |
| `museum_repair_museum` | acting | `visitor_id` | Repairs every exhibit and puts the bat away |
| `museum_set_break_mode` | acting | `visitor_id`, `active` | Hands the visitor the bat (or takes it back) |
| `museum_release_penguin` | **acting** | `visitor_id`, `objectId?` | Releases the penguin from his stand (or in front of the visitor) to start the chase |
| `museum_catch_penguin` | **acting** | `visitor_id` | Catches him once while he is hiding (retries briefly if he is still running); three catches win the sticker |
| `museum_stop_penguin` | acting | `visitor_id` | Ends the chase and puts him back |

Tools have `readOnlyHint` / `destructiveHint` / `idempotentHint` annotations. No tool writes
files, deletes progress, runs shell commands or fetches arbitrary URLs. Breaking an exhibit is
explicitly confirmed with `confirm: "BREAK"`, is limited to real non-game objects, and is fully
reversible with `museum_repair_museum`. The bat tools unlock only once every sticker is collected. The penguin and the Decathlon products are protected.

---

## 5. Example prompts

Read-only:

> What inventions from 2028 to 2040 can I visit, and which room holds the quantum PC?

Acting (after pasting the visitor id):

> Take me to the 2046 room, open the crash ship close-up and tell me what it is.

> Give me a three-stop energy tour, then stop it when I say so.

Playful acting prompts:

> Crack the deep core drill once with the bat, then repair the whole museum.

> Release the penguin, wait until he hides, catch him, and tell me the score.

---

## 6. Security

- **Authentication**: `Authorization: Bearer $MCP_API_KEY`, compared in constant time.
  Missing key → `503`; wrong key → `401`.
- **Rate limit**: 120 calls / minute per token.
- **Host/Origin**: Host allowlist always; Origin checked on loopback to block DNS rebinding.
- **Input validation**: strict zod schemas, bounded lengths/ranges, ids checked against the
  real layout and exhibit catalogue before any action.
- **Injection resistance**: tool results are structured data from local JSON. Visitor text is
  never echoed into tool descriptions or prompts; there is no `eval`, shell, filesystem or
  outbound fetch in any tool.
- **Limited destructive tools**: only `museum_break_exhibit` damages anything, it needs `confirm: "BREAK"`,
  and `museum_repair_museum` undoes it. No tool resets progress.

---

## 7. Deployment

Nothing separate to deploy: push to `main` and Vercel builds the same Next.js app.
`/api/mcp` becomes a serverless function. The SDK handler is stateless per request, so it
scales horizontally. `/api/mcp/commands` is the only stateful surface; its in-memory queue is
per instance and paired with the deep-link fallback described above.
