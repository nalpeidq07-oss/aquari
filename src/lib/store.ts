import { useSyncExternalStore } from "react";

export interface Store<T> {
  get(): T;
  set(p: Partial<T> | ((s: T) => T)): void;
  sub(fn: () => void): () => void;
}

/** Minimal external store. Notifications are coalesced to one per animation frame so streaming stays smooth. */
export function createStore<T extends object>(init: T, opts: { sync?: boolean } = {}): Store<T> {
  let s = init;
  const subs = new Set<() => void>();
  let queued = false;
  const flush = () => {
    queued = false;
    subs.forEach((f) => f());
  };
  const emit = () => {
    if (opts.sync || typeof requestAnimationFrame === "undefined") return flush();
    if (queued) return;
    queued = true;
    requestAnimationFrame(flush);
  };
  return {
    get: () => s,
    set(p) {
      s = typeof p === "function" ? (p as (s: T) => T)(s) : { ...s, ...p };
      emit();
    },
    sub(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

/** Selector must return an existing reference (no fresh arrays/objects) or it will loop. */
export function useStore<T extends object, R>(store: Store<T>, sel: (s: T) => R): R {
  return useSyncExternalStore(store.sub, () => sel(store.get()), () => sel(store.get()));
}

export const uid = (p = "") =>
  p + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 16) : Math.random().toString(36).slice(2, 12) + Date.now().toString(36));
