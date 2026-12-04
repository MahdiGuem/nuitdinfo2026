/**
 * SERVER ONLY. Bounded in-memory bridge between MCP tool calls and an open museum tab.
 * A tab registers itself by polling /api/mcp/commands; commands expire with it.
 * On Vercel this is per-instance, which is why every acting tool also returns a deep link.
 */
import type { MuseumCommand, VisitorSnapshot } from "./commands";

interface Entry {
  commands: MuseumCommand[];
  snapshot?: VisitorSnapshot;
  expiresAt: number;
}

const TTL_MS = 90_000;
const MAX_QUEUED = 8;

const globalStore = globalThis as typeof globalThis & { __museumMcpQueue?: Map<string, Entry> };
const store: Map<string, Entry> = globalStore.__museumMcpQueue ?? (globalStore.__museumMcpQueue = new Map());

function purge(): void {
  const now = Date.now();
  for (const [id, entry] of store) if (entry.expiresAt < now) store.delete(id);
}

export function publishVisitor(id: string, snapshot: VisitorSnapshot): void {
  purge();
  const entry = store.get(id) ?? { commands: [], expiresAt: 0 };
  entry.snapshot = snapshot;
  entry.expiresAt = Date.now() + TTL_MS;
  store.set(id, entry);
}

export function isVisitorLive(id: string): boolean {
  purge();
  return store.has(id);
}

export function enqueue(id: string, command: MuseumCommand): boolean {
  purge();
  const entry = store.get(id);
  if (!entry || entry.commands.length >= MAX_QUEUED) return false;
  entry.commands.push(command);
  return true;
}

export function drain(id: string): MuseumCommand[] {
  purge();
  const entry = store.get(id);
  if (!entry) return [];
  const commands = entry.commands;
  entry.commands = [];
  entry.expiresAt = Date.now() + TTL_MS;
  return commands;
}

export function getVisitor(id: string): VisitorSnapshot | undefined {
  purge();
  return store.get(id)?.snapshot;
}
