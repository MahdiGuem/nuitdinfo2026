/**
 * Direct control hook for the penguin game. The live Game registers itself here,
 * so external drivers (e.g. the MCP bridge) can try a catch without relying on
 * a DOM click — break mode's click interceptor would otherwise swallow it.
 */
export type CatchHook = () => boolean;

let hook: CatchHook | null = null;

export function registerCatchHook(next: CatchHook | null): void {
  hook = next;
}

/** Returns true when the penguin was actually caught this time. */
export function catchPenguin(): boolean {
  return hook?.() ?? false;
}
