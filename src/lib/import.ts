import { mergeChats, type Chat, type Message } from "./data";
import { DEFAULT_MODEL } from "./models";

/** Reads conversations.json from a ChatGPT data export. Only the visible branch and its text are kept. */
export function importChatGPT(json: string): number {
  const list = JSON.parse(json);
  if (!Array.isArray(list)) throw new Error("That isn't a ChatGPT conversations.json file.");
  const chats: Chat[] = [];
  const messages: Record<string, Message[]> = {};
  for (const c of list) {
    const id = "gpt-" + (c.conversation_id || c.id);
    const path: any[] = [];
    const seen = new Set<string>();
    for (let n = c.current_node; n && c.mapping?.[n] && !seen.has(n); n = c.mapping[n].parent) {
      seen.add(n);
      path.unshift(c.mapping[n].message);
    }
    const at = Math.round((c.create_time || Date.now() / 1000) * 1000);
    const ms: Message[] = [];
    for (const m of path) {
      const role = m?.author?.role;
      if ((role !== "user" && role !== "assistant") || m.metadata?.is_visually_hidden_from_conversation) continue;
      if (role === "assistant" && m.recipient && m.recipient !== "all") continue;
      const text = (m.content?.parts || []).filter((p: unknown) => typeof p === "string").join("\n").trim();
      if (!text) continue;
      const last = ms[ms.length - 1];
      if (last && last.role === role) last.content += "\n\n" + text;
      else ms.push({ id: `${id}-${ms.length}`, chatId: id, role, content: text, createdAt: at + ms.length });
    }
    if (!ms.length) continue;
    messages[id] = ms;
    chats.push({ id, title: c.title || "Imported chat", model: DEFAULT_MODEL, pinned: false, archived: false, createdAt: at, updatedAt: Math.round((c.update_time || at / 1000) * 1000) });
  }
  return mergeChats(chats, messages);
}
