import { useEffect, useSyncExternalStore } from "react";

// Tiny history-API router (no dependency). Deep links work because serve.mjs falls back to index.html.
const listeners = new Set<() => void>();
let snapshot = location.pathname + location.search;

function emit() {
  snapshot = location.pathname + location.search;
  listeners.forEach((l) => l());
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (to === location.pathname + location.search) return;
  if (opts.replace) history.replaceState({}, "", to);
  else history.pushState({}, "", to);
  emit();
}

if (typeof window !== "undefined") window.addEventListener("popstate", emit);

export function useLocation() {
  const s = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => snapshot,
    () => snapshot,
  );
  const i = s.indexOf("?");
  return { pathname: i < 0 ? s : s.slice(0, i), search: i < 0 ? "" : s.slice(i) };
}

export type Route =
  | { name: "home" }
  | { name: "chat"; chatId: string }
  | { name: "library" }
  | { name: "gpts" }
  | { name: "gpt"; gptId: string }
  | { name: "codex" }
  | { name: "project"; projectId: string }
  | { name: "share"; chatId: string }
  | { name: "notfound" };

export function matchRoute(pathname: string): Route {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/") return { name: "home" };
  let m: RegExpMatchArray | null;
  if ((m = p.match(/^\/c\/([^/]+)$/))) return { name: "chat", chatId: m[1] };
  if (p === "/library") return { name: "library" };
  if (p === "/gpts") return { name: "gpts" };
  if ((m = p.match(/^\/g\/([^/]+)$/))) return { name: "gpt", gptId: m[1] };
  if (p === "/codex") return { name: "codex" };
  if ((m = p.match(/^\/project\/([^/]+)$/))) return { name: "project", projectId: m[1] };
  if ((m = p.match(/^\/share\/([^/]+)$/))) return { name: "share", chatId: m[1] };
  return { name: "notfound" };
}

export function useOnEscape(fn: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && fn();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [fn, active]);
}
