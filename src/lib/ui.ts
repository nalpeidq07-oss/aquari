import { createStore, uid } from "./store";

// Non-persisted UI state (plus the few values the brief allows in localStorage: theme, accent, sidebar).
export interface ModalEntry {
  id: string;
  type: string;
  props?: any;
}
export interface ToastData {
  id: string;
  text: string;
  tone?: "green" | "dark";
  action?: { label: string; run: () => void };
}
export interface LightboxItem {
  url: string;
  prompt?: string;
  chatId?: string;
}
export interface StreamState {
  chatId: string;
  msgId: string;
  phase: "waiting" | "thinking" | "answering" | "image";
}

const ls = {
  get(k: string, d: string) {
    try {
      return localStorage.getItem(k) ?? d;
    } catch {
      return d;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

export type Theme = "system" | "dark" | "light";
export const ACCENTS: Record<string, string> = {
  default: "#0d0d0d",
  blue: "#0285ff",
  green: "#10a37f",
  yellow: "#d9a400",
  pink: "#e0449b",
  orange: "#f2770d",
  purple: "#7a5af8",
};

export interface UIState {
  theme: Theme;
  accent: string;
  collapsed: boolean;
  drawer: boolean;
  modals: ModalEntry[];
  toast: ToastData | null;
  temp: boolean;
  lightbox: { items: LightboxItem[]; index: number } | null;
  voice: boolean;
  online: boolean;
  streams: Record<string, StreamState>;
  draftTool: string | null; // tool preselected from another page (Library → Image)
  pendingPrompt: string | null;
  emptyHeading: string;
}

const HEADINGS = ["Ready when you are.", "What can I help with?", "Where should we begin?", "What’s on the agenda today?", "Hey, Riley. Ready to dive in?"];
let first = true;
export function nextHeading() {
  if (first) {
    first = false;
    return "What’s on your mind today?";
  }
  return HEADINGS[Math.floor(Math.random() * HEADINGS.length)];
}

export const ui = createStore<UIState>(
  {
    theme: ls.get("cg.theme", "dark") as Theme,
    accent: ls.get("cg.accent", "default"),
    collapsed: ls.get("cg.sidebar", "open") === "closed",
    drawer: false,
    modals: [],
    toast: null,
    temp: false,
    lightbox: null,
    voice: false,
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    streams: {},
    draftTool: null,
    pendingPrompt: null,
    emptyHeading: nextHeading(),
  },
  { sync: true },
);

export function applyTheme() {
  const { theme, accent } = ui.get();
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.accent = accent;
  document.documentElement.style.setProperty("--accent", ACCENTS[accent] || ACCENTS.default);
}

export function setTheme(theme: Theme) {
  ls.set("cg.theme", theme);
  ui.set({ theme });
  applyTheme();
}
export function setAccent(accent: string) {
  ls.set("cg.accent", accent);
  ui.set({ accent });
  applyTheme();
}
export function setCollapsed(collapsed: boolean) {
  ls.set("cg.sidebar", collapsed ? "closed" : "open");
  ui.set({ collapsed });
}

export function openModal(type: string, props?: any) {
  ui.set((s) => ({ ...s, modals: [...s.modals, { id: uid("m"), type, props }] }));
}
export function closeModal(id?: string) {
  ui.set((s) => ({ ...s, modals: id ? s.modals.filter((m) => m.id !== id) : s.modals.slice(0, -1) }));
}
export function closeAllModals() {
  ui.set({ modals: [] });
}

let toastTimer: any;
export function toast(text: string, opts: { tone?: "green" | "dark"; action?: ToastData["action"]; ms?: number } = {}) {
  clearTimeout(toastTimer);
  ui.set({ toast: { id: uid("t"), text, tone: opts.tone || "green", action: opts.action } });
  toastTimer = setTimeout(() => ui.set({ toast: null }), opts.ms ?? 3000);
}

export function openLightbox(items: LightboxItem[], index = 0) {
  ui.set({ lightbox: { items, index } });
}

export function setStream(chatId: string, s: StreamState | null) {
  ui.set((st) => {
    const streams = { ...st.streams };
    if (s) streams[chatId] = s;
    else delete streams[chatId];
    return { ...st, streams };
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => ui.set({ online: true }));
  window.addEventListener("offline", () => ui.set({ online: false }));
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => ui.get().theme === "system" && applyTheme());
}
