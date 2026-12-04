/**
 * SERVER ONLY. Boundary guards in front of the MCP handler: the SDK deliberately
 * verifies neither the token nor Host/Origin, so we do it here.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import type { AuthInfo } from "@modelcontextprotocol/server";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 120;
const buckets = new Map<string, { count: number; resetAt: number }>();

export function jsonError(status: number, reason: string): Response {
  return Response.json({ error: reason }, { status });
}

function allowedHosts(): Set<string> {
  const hosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
  for (const h of (process.env.MCP_ALLOWED_HOSTS ?? "").split(",")) {
    const host = h.trim().toLowerCase();
    if (host) hosts.add(host);
  }
  if (process.env.MCP_PUBLIC_URL) {
    try {
      hosts.add(new URL(process.env.MCP_PUBLIC_URL).hostname.toLowerCase());
    } catch {
      // A bad public URL never widens the allowlist.
    }
  }
  return hosts;
}

/** Host check always; Origin check on loopback (DNS-rebinding defence). */
export function checkHost(req: Request): Response | undefined {
  const host = (req.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const hosts = allowedHosts();
  if (!host || !hosts.has(host)) return jsonError(403, "host-not-allowed");

  const origin = req.headers.get("origin");
  if (origin && (host === "localhost" || host === "127.0.0.1")) {
    let originHost: string;
    try {
      originHost = new URL(origin).hostname.toLowerCase();
    } catch {
      return jsonError(403, "origin-not-allowed");
    }
    if (!hosts.has(originHost)) return jsonError(403, "origin-not-allowed");
  }
  return undefined;
}

/** Bearer auth + a small fixed-window rate limit. Verified info is passed to the SDK. */
export function authenticate(req: Request): { authInfo: AuthInfo } | Response {
  const key = process.env.MCP_API_KEY;
  if (!key) return jsonError(503, "mcp-api-key-not-configured");

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const got = Buffer.from(token);
  const want = Buffer.from(key);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return jsonError(401, "unauthorized");

  const bucket = createHash("sha256").update(token).digest("hex").slice(0, 16);
  const now = Date.now();
  const state = buckets.get(bucket);
  if (!state || state.resetAt < now) buckets.set(bucket, { count: 1, resetAt: now + RATE_WINDOW_MS });
  else if (++state.count > RATE_MAX) return jsonError(429, "rate-limited");

  return {
    authInfo: {
      token,
      clientId: bucket,
      scopes: ["mcp:tools"],
    },
  };
}
