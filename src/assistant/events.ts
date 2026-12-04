/**
 * Tiny typed event bus for the guide's UNSOLICITED reactions.
 * No new dependency; the Assistant subscribes once and maps events to hints by intrusion level.
 */
export type AssistantEvent =
  | { type: "greeting" }
  | { type: "room-entered"; label: string; spaceId: string }
  | { type: "exhibit-focused"; objectId: string }
  | { type: "sticker-collected"; count: number; total: number }
  | { type: "idle"; count: number }
  | { type: "era-jump"; from: string; to: string }
  | { type: "book-closed" }
  | { type: "tour-start" }
  | { type: "tour-end" }
  | { type: "returned" };

type Listener = (event: AssistantEvent) => void;
const listeners = new Set<Listener>();

export function emitAssistantEvent(event: AssistantEvent): void {
  listeners.forEach((fn) => fn(event));
}

export function subscribeAssistantEvents(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
