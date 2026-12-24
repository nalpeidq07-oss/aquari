import { createStore, uid, useStore } from "./store";
import { dbGet, dbSet } from "./db";
import { DEFAULT_MODEL, type Effort } from "./models";
import { fallbackTitle } from "./time";

export interface Attachment {
  id: string;
  name: string;
  kind: "image" | "pdf" | "doc" | "sheet" | "text";
  mime?: string;
  size: number;
  url?: string; // data URL for images
  text?: string; // extracted text for txt/md/csv/docx
  puterPath?: string; // PDFs are uploaded to the Puter filesystem and read by the model from there
  progress?: number; // upload progress 0..1 (transient)
}
export interface Generated {
  prompt: string;
  url?: string;
  wide?: boolean;
  status: "creating" | "done" | "error";
}
export interface Snapshot {
  content: string;
  generated?: Generated;
  reasoning?: string;
  thoughtSeconds?: number;
  model?: string;
  effort?: Effort;
  error?: string;
  limit?: string;
  keyError?: string;
  via?: { provider: string; model: string };
  createdAt: number;
  feedback?: "up" | "down" | null;
  // user versions only:
  attachments?: Attachment[];
  tail?: Message[];
}
export interface Message {
  id: string;
  chatId: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
  generated?: Generated;
  reasoning?: string;
  thoughtSeconds?: number;
  model?: string;
  effort?: Effort;
  feedback?: "up" | "down" | null;
  error?: string;
  limit?: string; // id of the service whose usage limit was hit
  keyError?: string; // id of the service that rejected its key
  via?: { provider: string; model: string }; // answered by a fallback service
  tools?: string[];
  createdAt: number;
  versions?: Snapshot[];
  versionIndex?: number;
}
export interface Chat {
  id: string;
  title: string;
  model: string;
  thinking?: boolean;
  effort?: Effort;
  projectId?: string | null;
  gptId?: string | null;
  pinned: boolean;
  archived: boolean;
  sharedAt?: number | null;
  createdAt: number;
  updatedAt: number;
  temp?: boolean;
  titleFresh?: number;
}
export interface Project {
  id: string;
  name: string;
  color: string;
  icon: string;
  createdAt: number;
  sources: { id: string; name: string; kind: "pdf" | "doc" | "sheet" | "text"; size: number }[];
}
export interface Memory {
  id: string;
  text: string;
  createdAt: number;
}
export interface FeedbackRow {
  id: string;
  chatId: string;
  msgId: string;
  kind: "up" | "down";
  reason?: string;
  details?: string;
  createdAt: number;
}
export const DEFAULT_NAME = "Guest";
export const firstName = (n: string) => n.split(/\s+/)[0];
export const initialsOf = (n: string) => {
  const w = n.split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] || "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase() || "?";
};
export const handleOf = (n: string) => n.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "") || "user";

export interface Settings {
  name: string;
  language: string;
  spokenLanguage: string;
  voice: string;
  showAdditionalModels: boolean;
  mfaCardDismissed: boolean;
  authenticator: boolean;
  baseStyle: string;
  warm: string;
  enthusiastic: string;
  headers: string;
  emoji: string;
  customInstructions: string;
  nickname: string;
  occupation: string;
  about: string;
  referenceMemories: boolean;
  referenceHistory: boolean;
  improveModel: boolean;
  apps: Record<string, boolean>;
  notifications: Record<string, string[]>;
  plan: string;
}

export const DEFAULT_SETTINGS: Settings = {
  name: DEFAULT_NAME,
  language: "Auto-detect",
  spokenLanguage: "Auto-detect",
  voice: "Spruce",
  showAdditionalModels: false,
  mfaCardDismissed: false,
  authenticator: false,
  baseStyle: "Default",
  warm: "Default",
  enthusiastic: "Default",
  headers: "Default",
  emoji: "Default",
  customInstructions: "",
  nickname: "",
  occupation: "",
  about: "",
  referenceMemories: true,
  referenceHistory: true,
  improveModel: true,
  apps: { "Google Drive": true, GitHub: false, Figma: true, Notion: false },
  notifications: { Responses: ["Push"], "Group chats": ["Push"], Tasks: ["Push", "Email"], Projects: ["Email"], Recommendations: ["Push", "Email"], Usage: ["Push", "Email"] },
  plan: "Plus",
};

export interface Data {
  ready: boolean;
  chats: Chat[];
  messages: Record<string, Message[]>;
  projects: Project[];
  memories: Memory[];
  settings: Settings;
  feedback: FeedbackRow[];
}

export const data = createStore<Data>(
  { ready: false, chats: [], messages: {}, projects: [], memories: [], settings: DEFAULT_SETTINGS, feedback: [] },
  { sync: false },
);
export const useData = <R,>(sel: (d: Data) => R) => useStore(data, sel);
export const userName = (s: Settings) => s.name.trim() || "You";
export const useUserName = () => useData((d) => userName(d.settings));

// ---------- persistence ----------
let saveTimer: any;
async function save() {
  clearTimeout(saveTimer);
  const d = data.get();
  const chats = d.chats.filter((c) => !c.temp);
  const keep = new Set(chats.map((c) => c.id));
  const messages: Record<string, Message[]> = {};
  for (const id of keep) messages[id] = (d.messages[id] || []).map(clean);
  await dbSet("state", { v: 1, cleaned: true, chats, messages, projects: d.projects, memories: d.memories, settings: d.settings, feedback: d.feedback });
}
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
}
/** Write pending changes now, before the page navigates away. */
export const flush = () => save();
function clean(m: Message): Message {
  if (m.attachments?.some((a) => a.progress != null)) return { ...m, attachments: m.attachments.map(({ progress, ...a }) => a) };
  return m;
}

/** One-time cleanup of the demo content from earlier builds. A demo chat the user added messages to is kept. */
function removeExamples(saved: any) {
  const messages = { ...saved.messages };
  const chats = saved.chats.filter((c: Chat) => {
    const demo = /^s(0[1-9]|1[0-6])$/.test(c.id) && (messages[c.id] || []).every((m: Message) => m.id.startsWith(c.id + "-m"));
    if (demo) delete messages[c.id];
    return !demo;
  });
  const settings = { ...saved.settings };
  if (settings.nickname === "Riley") settings.nickname = "";
  if (settings.occupation === "Product designer") settings.occupation = "";
  if (settings.about === "I live in Portland, ride a bike to work, and cook a lot on weekends.") settings.about = "";
  return { ...saved, chats, messages, settings, memories: (saved.memories || []).filter((m: Memory) => !/^mem[0-5]$/.test(m.id)) };
}

/** Earlier builds gave everyone three sample projects. Drop the ones the user never touched. */
const SAMPLES: Record<string, string> = { "p-lisbon": "Lisbon trip", "p-thesis": "Thesis: urban heat", "p-coffee": "Coffee cart side hustle" };
function removeSampleProjects(saved: any) {
  const projects = (saved.projects || []).filter((p: Project) => {
    const untouched = SAMPLES[p.id] === p.name && p.sources.every((s) => /^p[stc][12]$/.test(s.id));
    return !untouched || saved.chats.some((c: Chat) => c.projectId === p.id);
  });
  return { ...saved, projects };
}

export async function initData() {
  const saved = await dbGet("state");
  if (saved && saved.v === 1) {
    const s = removeSampleProjects(saved.cleaned ? saved : removeExamples(saved));
    const settings = { ...DEFAULT_SETTINGS, ...s.settings };
    if (settings.name === "Riley Morgan") settings.name = DEFAULT_NAME;
    data.set({ ...s, settings, ready: true });
    if (!saved.cleaned || s.projects.length !== saved.projects?.length) persist();
  } else {
    data.set({ ready: true, chats: [], messages: {}, projects: [], memories: [], settings: DEFAULT_SETTINGS, feedback: [] });
    persist();
  }
}

const upd = (fn: (d: Data) => Partial<Data>) => {
  data.set((d) => ({ ...d, ...fn(d) }));
  persist();
};

// ---------- chats ----------
export function createChat(init: Partial<Chat> = {}): Chat {
  const now = Date.now();
  const chat: Chat = { id: uid("c"), title: "New chat", model: DEFAULT_MODEL, pinned: false, archived: false, createdAt: now, updatedAt: now, ...init };
  upd((d) => ({ chats: [chat, ...d.chats], messages: { ...d.messages, [chat.id]: [] } }));
  return chat;
}
export function patchChat(id: string, p: Partial<Chat>) {
  upd((d) => ({ chats: d.chats.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
}
export function touchChat(id: string) {
  patchChat(id, { updatedAt: Date.now() });
}
export function deleteChat(id: string) {
  upd((d) => {
    const messages = { ...d.messages };
    delete messages[id];
    return { chats: d.chats.filter((c) => c.id !== id), messages };
  });
}
export function archiveChat(id: string, v = true) {
  patchChat(id, { archived: v });
}
export function togglePin(id: string) {
  const c = data.get().chats.find((x) => x.id === id);
  if (c) patchChat(id, { pinned: !c.pinned });
}
export function renameChat(id: string, title: string) {
  title = title.trim();
  if (title) patchChat(id, { title });
}
export function setMessages(chatId: string, fn: (m: Message[]) => Message[]) {
  upd((d) => ({ messages: { ...d.messages, [chatId]: fn(d.messages[chatId] || []) } }));
}
export function patchMessage(chatId: string, msgId: string, p: Partial<Message>) {
  setMessages(chatId, (ms) => ms.map((m) => (m.id === msgId ? { ...m, ...p } : m)));
}
export function getChat(id?: string | null) {
  return id ? data.get().chats.find((c) => c.id === id) : undefined;
}
export function getMessages(id: string) {
  return data.get().messages[id] || [];
}

export function copyChat(chatId: string, upTo?: string, titlePrefix = ""): string {
  const src = getChat(chatId);
  if (!src) return "";
  let ms = getMessages(chatId);
  if (upTo) ms = ms.slice(0, ms.findIndex((m) => m.id === upTo) + 1);
  const id = uid("c");
  const now = Date.now();
  const copy: Chat = { ...src, id, title: titlePrefix + src.title, pinned: false, archived: false, sharedAt: null, createdAt: now, updatedAt: now, temp: false };
  const msgs = ms.map((m) => ({ ...m, id: uid("m"), chatId: id }));
  upd((d) => ({ chats: [copy, ...d.chats], messages: { ...d.messages, [id]: msgs } }));
  return id;
}

export function archiveAll() {
  upd((d) => ({ chats: d.chats.map((c) => (c.pinned || c.temp ? c : { ...c, archived: true })) }));
}
export function deleteAllChats() {
  upd((d) => ({ chats: d.chats.filter((c) => c.temp), messages: Object.fromEntries(Object.entries(d.messages).filter(([id]) => d.chats.find((c) => c.id === id)?.temp)) }));
}

// ---------- projects ----------
export function createProject(p: { name: string; color: string; icon: string }): Project {
  const proj: Project = { id: uid("p"), createdAt: Date.now(), sources: [], ...p };
  upd((d) => ({ projects: [...d.projects, proj] }));
  return proj;
}

// ---------- memories / settings / feedback ----------
export function deleteMemory(id: string) {
  upd((d) => ({ memories: d.memories.filter((m) => m.id !== id) }));
}
export function setSettings(p: Partial<Settings>) {
  upd((d) => ({ settings: { ...d.settings, ...p } }));
}
export function addFeedback(f: Omit<FeedbackRow, "id" | "createdAt">) {
  upd((d) => ({ feedback: [...d.feedback, { ...f, id: uid("f"), createdAt: Date.now() }] }));
}

export function exportJSON() {
  const d = data.get();
  const chats = d.chats.filter((c) => !c.temp).map((c) => ({ ...c, messages: (d.messages[c.id] || []).map((m) => ({ role: m.role, content: m.content, createdAt: m.createdAt, attachments: m.attachments?.map((a) => ({ name: a.name, size: a.size })), image: m.generated?.url?.startsWith("data:") ? "(embedded image)" : m.generated?.url })) }));
  return JSON.stringify({ exportedAt: new Date().toISOString(), user: { name: userName(d.settings) }, settings: d.settings, projects: d.projects, memories: d.memories, chats }, null, 2);
}

// ---------- import and backup ----------
/** Adds chats (and their messages) that aren't here yet. Nothing existing is changed. Returns how many were added. */
export function mergeChats(chats: Chat[], messages: Record<string, Message[]>, projects: Project[] = [], memories: Memory[] = []): number {
  const d = data.get();
  const fresh = <T extends { id: string }>(have: T[], add: T[]) => add.filter((x) => !have.some((y) => y.id === x.id));
  const added = fresh(d.chats, chats);
  upd((d) => ({
    chats: [...d.chats, ...added].sort((a, b) => b.updatedAt - a.updatedAt),
    messages: { ...d.messages, ...Object.fromEntries(added.map((c) => [c.id, messages[c.id] || []])) },
    projects: [...d.projects, ...fresh(d.projects, projects)],
    memories: [...d.memories, ...fresh(d.memories, memories)],
  }));
  return added.length;
}
export function backupJSON() {
  const d = data.get();
  const chats = d.chats.filter((c) => !c.temp);
  return JSON.stringify({ aquariBackup: 1, chats, messages: Object.fromEntries(chats.map((c) => [c.id, d.messages[c.id] || []])), projects: d.projects, memories: d.memories });
}

// ---------- derived ----------
export function titleFromFirstMessage(text: string) {
  return fallbackTitle(text);
}

export function libraryImages() {
  const d = data.get();
  const out: { id: string; url: string; prompt: string; chatId: string; createdAt: number }[] = [];
  for (const c of d.chats) {
    if (c.temp) continue;
    for (const m of d.messages[c.id] || []) if (m.generated?.status === "done" && m.generated.url) out.push({ id: m.id, url: m.generated.url, prompt: m.generated.prompt, chatId: c.id, createdAt: m.createdAt });
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}
