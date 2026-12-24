// Public chat links with no server storage: the chat's text is compressed into the part of the link after "#",
// which browsers never send to the server. Attachments and pictures aren't included.
import { mergeChats, type Chat, type Message } from "./data";
import { DEFAULT_MODEL } from "./models";
import { uid } from "./store";

export const MAX_LINK = 60_000;
const MAX_TEXT = 2_000_000;

export interface Shared {
  title: string;
  messages: { role: "user" | "assistant"; content: string }[];
}

async function pipe(bytes: Uint8Array, through: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(through).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_TEXT) throw new Error("Too large");
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer());
}

export async function shareLink(title: string, messages: Message[]): Promise<string> {
  const body = { v: 1, t: title, m: messages.filter((m) => m.content).map((m) => [m.role === "user" ? 0 : 1, m.content]) };
  const zipped = await pipe(new TextEncoder().encode(JSON.stringify(body)), new CompressionStream("gzip"));
  let bin = "";
  for (const b of zipped) bin += String.fromCharCode(b);
  return `${location.origin}/share/link#${btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

export async function readShare(hash: string): Promise<Shared> {
  if (!hash || hash.length > MAX_LINK * 2) throw new Error("Bad link");
  const bin = atob(hash.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/"));
  const j = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream("gzip"))));
  if (j.v !== 1 || !Array.isArray(j.m)) throw new Error("Bad link");
  return { title: String(j.t || "Shared chat").slice(0, 200), messages: j.m.map(([r, c]: [number, string]) => ({ role: r === 0 ? "user" : "assistant", content: String(c) })) };
}

/** Copies a shared chat into this browser's history and returns its id. */
export function keepShared(s: Shared): string {
  const id = uid("c");
  const now = Date.now();
  const chat: Chat = { id, title: s.title, model: DEFAULT_MODEL, pinned: false, archived: false, createdAt: now, updatedAt: now };
  mergeChats([chat], { [id]: s.messages.map((m, i) => ({ id: uid("m"), chatId: id, role: m.role, content: m.content, createdAt: now + i })) });
  return id;
}
