// Chat controller: sending, streaming, stopping, retrying, editing and versioning. Pure functions over the data store.
import { uid } from "./store";
import {
  data, getChat, getMessages, patchChat, patchMessage, setMessages, createChat, touchChat, copyChat,
  type Attachment, type Message, type Snapshot,
} from "./data";
import { buildSystem, makeImage, oneShot, streamChat } from "./ai";
import { ApiError, disconnect, isLimited, markLimited, providerChat, prepareBackups, route } from "./providers";
import { AUTO_ID, clampEffort, fastModel, getModel, isThinking, preferred, searchModel, type ModelDef } from "./models";
import { toast, setStream, ui } from "./ui";
import { getGpt } from "../data/catalog";
import { fallbackTitle, titleCase } from "./time";
import { isLoaded, isLocalId, localChat } from "./local";

const running = new Map<string, AbortController>();
export const isRunning = (chatId: string) => running.has(chatId);

export function stopStream(chatId: string) {
  running.get(chatId)?.abort();
}

// ---------- helpers ----------
function toApi(history: Message[]): any[] {
  const out: any[] = [];
  for (const m of history) {
    if (m.role === "assistant") {
      const text = m.content || (m.generated ? `[Generated an image for the prompt: ${m.generated.prompt}]` : "");
      if (text && !m.error) out.push({ role: "assistant", content: text });
      continue;
    }
    const parts: any[] = [];
    let text = m.content;
    for (const a of m.attachments || []) {
      if (a.kind === "image" && a.url) parts.push({ type: "image_url", image_url: { url: a.url } });
      else if (a.kind === "pdf" && a.puterPath) parts.push({ type: "file", puter_path: a.puterPath });
      else if (a.text) text += `\n\n[Attached file: ${a.name}]\n${a.text}`;
      else if (a.kind !== "image") text += `\n\n[Attached file: ${a.name} (contents unavailable)]`;
    }
    out.push({ role: "user", content: parts.length ? [{ type: "text", text }, ...parts] : text });
  }
  return out;
}

const IMAGE_WORDS = /\b(image|picture|photo|logo|poster|illustration|draw|sketch|paint|render|icon|wallpaper|artwork|mockup)\b/i;
const EDIT_START = /^\s*(make|change|add|remove|turn|use|now|but|and make|can you make|replace|swap)\b/i;

async function wantsImage(text: string): Promise<boolean> {
  if (!IMAGE_WORDS.test(text)) return false;
  const guess = () => /\b(draw|create|generate|make|design|paint|render)\b/i.test(text);
  if (isLimited("puter")) return guess();
  try {
    const r = await oneShot(
      [
        { role: "system", content: "Decide whether the user's message asks you to create, draw, generate or design a new image, logo, picture, poster or illustration (or edit one you made). Reply with exactly YES or NO." },
        { role: "user", content: text },
      ],
      fastModel(),
    );
    return /^yes/i.test(r);
  } catch {
    return guess();
  }
}

const snap = (m: Message): Snapshot => ({ model: m.model, effort: m.effort, content: m.content, generated: m.generated, reasoning: m.reasoning, thoughtSeconds: m.thoughtSeconds, error: m.error, limit: m.limit, keyError: m.keyError, via: m.via, createdAt: m.createdAt, feedback: m.feedback });

// ---------- sending ----------
export async function sendMessage(chatId: string, o: { text: string; attachments?: Attachment[]; tools?: string[] }) {
  const now = Date.now();
  const user: Message = { id: uid("m"), chatId, role: "user", content: o.text, attachments: o.attachments?.length ? o.attachments : undefined, tools: o.tools?.length ? o.tools : undefined, createdAt: now };
  const asst: Message = { id: uid("m"), chatId, role: "assistant", content: "", createdAt: now + 1 };
  // First message without a Puter session: ask for a temporary account. This has to start inside the click,
  // or the browser blocks Puter's window.
  const auth = (window as any).puter?.auth;
  const session = auth?.isSignedIn && !auth.isSignedIn() && !isLocalId(getChat(chatId)?.model) && route(getModel(getChat(chatId)?.model)) === "puter"
    ? Promise.race([Promise.resolve(auth.signIn({ attempt_temp_user_creation: true })).catch(() => {}), new Promise((r) => setTimeout(r, 60_000))])
    : undefined;
  setMessages(chatId, (ms) => [...ms, user, asst]);
  touchChat(chatId);
  await session;
  await runAssistant(chatId, asst.id);
}

const SEARCH_TOOLS = ["search", "research", "shopping"];
const NO_WEB = "You can't browse the web in this reply. If the question needs current information, say that you couldn't search, and don't invent sources or links.";

/** `force` names the service to use, for "continue with …". */
export async function runAssistant(chatId: string, msgId: string, force?: string) {
  const chat = getChat(chatId);
  if (!chat || running.has(chatId)) return;
  const all = getMessages(chatId);
  const idx = all.findIndex((m) => m.id === msgId);
  const history = all.slice(0, idx);
  const userMsg = [...history].reverse().find((m) => m.role === "user");
  if (!userMsg) return;
  const tools = userMsg.tools || [];
  const ctrl = new AbortController();
  running.set(chatId, ctrl);
  setStream(chatId, { chatId, msgId, phase: "waiting" });
  patchMessage(chatId, msgId, { error: undefined, limit: undefined, keyError: undefined, via: undefined });
  let service = "puter";
  const t0 = Date.now();
  let acc = "";
  let reasoning = "";
  let thoughtSeconds: number | undefined;
  let failed = false;

  try {
    const prevImage = [...history].reverse().find((m) => m.role === "assistant" && m.generated?.status === "done");
    const explicitImage = tools.includes("image");
    // A local chat never calls a cloud service, not even to ask whether a picture is wanted.
    const onDevice = isLocalId(chat.model);
    const image = !onDevice && (explicitImage || (await wantsImage(userMsg.content)));

    if (image) {
      setStream(chatId, { chatId, msgId, phase: "image" });
      let prompt = userMsg.content;
      if (prevImage?.generated && (EDIT_START.test(prompt) || (!explicitImage && prompt.length < 120 && !IMAGE_WORDS.test(prompt.replace(/\b(image|picture)\b/gi, ""))))) prompt = `${prevImage.generated.prompt}\n\nApply this change: ${prompt}`;
      const wide = /\b(wide|landscape|banner|panoramic|cover photo)\b/i.test(prompt);
      if (wide) prompt += "\n\nWide landscape composition, 3:2 aspect ratio.";
      patchMessage(chatId, msgId, { generated: { prompt: userMsg.content, wide, status: "creating" }, content: "" });
      try {
        const url = await makeImage(prompt);
        patchMessage(chatId, msgId, { generated: { prompt: userMsg.content, wide, status: "done", url } });
      } catch (e: any) {
        const limited = e instanceof ApiError && e.kind === "limit";
        if (limited) markLimited("puter", e.retryAfter || 3600_000);
        const error = limited ? "Oop - Your usage limit in Puter was hit. Images can only be made through Puter, so try again later." : e.message || "Image generation failed";
        patchMessage(chatId, msgId, { generated: limited ? undefined : { prompt: userMsg.content, wide, status: "error" }, error });
        failed = true;
      }
    } else {
      const gpt = getGpt(chat.gptId);
      const st = data.get();
      const searchy = tools.some((t) => ["search", "research", "shopping"].includes(t));
      let model = getModel(chat.model);
      service = onDevice ? "local" : force || route(model);
      const puterReply = service === "puter";
      if (puterReply && searchy && model.company !== "openai") model = searchModel();
      const forced = tools.includes("thinking") || tools.includes("research");
      let effort = clampEffort(model, chat.effort || (chat.thinking ? "high" : "auto"));
      if (forced && !isThinking(effort)) effort = clampEffort(model, "high");
      const thinking = isThinking(effort);
      const hint = thinking && (!model.native || !puterReply) ? EFFORT_HINTS[effort] || EFFORT_HINTS.high : "";
      const system = buildSystem({ model: model.name, chat, settings: st.settings, memories: st.memories, temp: !!chat.temp, gptInstructions: gpt?.instructions, tools: puterReply ? tools : tools.filter((t) => !SEARCH_TOOLS.includes(t)) });
      const extra = [onDevice ? "" : hint, !puterReply && searchy ? NO_WEB : ""].filter(Boolean);
      const messages = [{ role: "system", content: [system, ...extra].join("\n\n") }, ...toApi(history)];
      patchMessage(chatId, msgId, { model: model.id, effort });
      if (thinking) setStream(chatId, { chatId, msgId, phase: "thinking" });
      const onReasoning = (t: string) => {
        reasoning += t;
        if (ui.get().streams[chatId]?.phase !== "thinking" && !acc) setStream(chatId, { chatId, msgId, phase: "thinking" });
        patchMessage(chatId, msgId, { reasoning });
      };
      const onText = (t: string) => {
        if (!acc) {
          if (reasoning || thinking) thoughtSeconds = Math.max(1, Math.round((Date.now() - t0) / 1000));
          setStream(chatId, { chatId, msgId, phase: "answering" });
        }
        acc += t;
        patchMessage(chatId, msgId, thoughtSeconds ? { content: acc, thoughtSeconds } : { content: acc });
      };
      if (onDevice) {
        if (!isLoaded(model.id)) toast("Getting the model ready on your device…", { tone: "dark" });
        await localChat(model.id, { messages, effort, signal: ctrl.signal, onReasoning, onText });
      } else if (puterReply) {
        const ask = (model: ModelDef) => streamChat({
          model: model.id,
          messages,
          effort: model.native && effort !== "auto" ? effort : undefined,
          summaries: model.summaries && effort !== "none",
          webSearch: searchy && model.company === "openai",
          signal: ctrl.signal,
          onEffortRejected() {
            patchMessage(chatId, msgId, { effort: "auto" });
            toast("This model didn’t accept that effort level, so it used its default.");
          },
          onReasoning,
          onText,
        });
        try {
          await ask(model);
        } catch (e) {
          // "Auto" must not be stuck on a model that fails: try the dependable default once.
          const spare = preferred("gpt-6.1-terra", "gpt-6-luna");
          if ((chat.model && chat.model !== AUTO_ID) || acc || ctrl.signal.aborted || e instanceof ApiError || spare.id === model.id) throw e;
          effort = clampEffort(spare, effort);
          messages[0] = { role: "system", content: messages[0].content.replace(`You are ${model.name}`, `You are ${spare.name}`) };
          patchMessage(chatId, msgId, { model: spare.id, effort });
          await ask(spare);
        }
      } else {
        await providerChat(service, model, {
          messages,
          effort,
          signal: ctrl.signal,
          onReasoning,
          onText,
          onModel: (id) => patchMessage(chatId, msgId, { via: { provider: service, model: id } }),
        });
      }
    }
  } catch (e: any) {
    if (!ctrl.signal.aborted) {
      failed = true;
      const patch: Partial<Message> = { error: e?.message || "Something went wrong while generating the response.", content: acc, reasoning: reasoning || undefined };
      if (e instanceof ApiError && e.kind === "limit") {
        markLimited(service, e.retryAfter || 600_000);
        await prepareBackups(getModel(getMessages(chatId).find((m) => m.id === msgId)?.model));
        patch.limit = service;
      } else if (e instanceof ApiError && e.kind === "auth" && service !== "puter") {
        disconnect(service);
        patch.keyError = service;
      }
      patchMessage(chatId, msgId, patch);
    }
  } finally {
    running.delete(chatId);
    setStream(chatId, null);
  }

  if (reasoning && !thoughtSeconds) patchMessage(chatId, msgId, { thoughtSeconds: Math.max(1, Math.round((Date.now() - t0) / 1000)) });
  touchChat(chatId);
  const c = getChat(chatId);
  if (c && c.title === "New chat") {
    const first = getMessages(chatId).find((m) => m.role === "user")?.content || "";
    if (failed || ctrl.signal.aborted && !acc) patchChat(chatId, { title: fallbackTitle(first), titleFresh: Date.now() });
    else if (isLocalId(c.model) || isLimited("puter")) patchChat(chatId, { title: fallbackTitle(first), titleFresh: Date.now() });
    else generateTitle(chatId, first, acc || getMessages(chatId).find((m) => m.id === msgId)?.generated?.prompt || "");
  }
}

const EFFORT_HINTS: Record<string, string> = {
  low: "Think briefly before answering, then give the answer.",
  medium: "Reason through the problem step by step before answering, and check the result.",
  high: "Take your time: reason very carefully, consider alternatives and edge cases, and verify the result before answering.",
};

async function generateTitle(chatId: string, firstUser: string, reply: string) {
  let title = "";
  try {
    const t = await oneShot(
      [
        { role: "system", content: "Write a 3-6 word Title Case title for this conversation. No quotes and no trailing punctuation. Reply with the title only." },
        { role: "user", content: `User: ${firstUser.slice(0, 400)}\n\nAssistant: ${reply.slice(0, 600)}` },
      ],
      fastModel(),
    );
    title = t.replace(/["“”'`*#]/g, "").replace(/[.!?:;,\s]+$/, "").split("\n")[0].trim();
    if (title.split(/\s+/).length > 9 || !title) title = "";
    else title = titleCase(title);
  } catch {}
  patchChat(chatId, { title: title || fallbackTitle(firstUser), titleFresh: Date.now() });
}

// ---------- retry / regenerate / edit ----------
export async function retryAssistant(chatId: string, msgId: string, force?: string) {
  patchMessage(chatId, msgId, { error: undefined, content: "", generated: undefined, reasoning: undefined, thoughtSeconds: undefined });
  await runAssistant(chatId, msgId, force);
}

export async function regenerate(chatId: string, msgId: string) {
  const m = getMessages(chatId).find((x) => x.id === msgId);
  if (!m || running.has(chatId)) return;
  const versions = m.versions ? [...m.versions] : [snap(m)];
  const cur = m.versionIndex ?? 0;
  versions[cur] = snap(m);
  versions.push({ content: "", createdAt: Date.now() });
  patchMessage(chatId, msgId, { versions, versionIndex: versions.length - 1, content: "", generated: undefined, reasoning: undefined, thoughtSeconds: undefined, error: undefined, limit: undefined, keyError: undefined, via: undefined, feedback: null, createdAt: Date.now() });
  await runAssistant(chatId, msgId);
}

export function switchAssistantVersion(chatId: string, msgId: string, to: number) {
  const m = getMessages(chatId).find((x) => x.id === msgId);
  if (!m?.versions || to < 0 || to >= m.versions.length) return;
  const versions = [...m.versions];
  versions[m.versionIndex ?? 0] = snap(m);
  const v = versions[to];
  patchMessage(chatId, msgId, { versions, versionIndex: to, content: v.content, generated: v.generated, reasoning: v.reasoning, thoughtSeconds: v.thoughtSeconds, error: v.error, limit: v.limit, keyError: v.keyError, via: v.via, feedback: v.feedback ?? null });
}

export async function editMessage(chatId: string, msgId: string, text: string, attachments?: Attachment[]) {
  if (running.has(chatId)) return;
  const ms = getMessages(chatId);
  const i = ms.findIndex((m) => m.id === msgId);
  if (i < 0) return;
  const m = ms[i];
  const tail = ms.slice(i + 1);
  const versions = m.versions ? [...m.versions] : [{ content: m.content, attachments: m.attachments, createdAt: m.createdAt, tail: [] as Message[] }];
  const cur = m.versionIndex ?? 0;
  versions[cur] = { ...versions[cur], content: m.content, attachments: m.attachments, tail };
  versions.push({ content: text, attachments, createdAt: Date.now(), tail: [] });
  const asst: Message = { id: uid("m"), chatId, role: "assistant", content: "", createdAt: Date.now() + 1 };
  setMessages(chatId, (all) => [...all.slice(0, i), { ...m, content: text, attachments, versions, versionIndex: versions.length - 1 }, asst]);
  touchChat(chatId);
  await runAssistant(chatId, asst.id);
}

export function switchUserVersion(chatId: string, msgId: string, to: number) {
  const ms = getMessages(chatId);
  const i = ms.findIndex((m) => m.id === msgId);
  const m = ms[i];
  if (!m?.versions || to < 0 || to >= m.versions.length || running.has(chatId)) return;
  const versions = [...m.versions];
  versions[m.versionIndex ?? 0] = { ...versions[m.versionIndex ?? 0], content: m.content, attachments: m.attachments, tail: ms.slice(i + 1) };
  const v = versions[to];
  setMessages(chatId, (all) => [...all.slice(0, i), { ...m, content: v.content, attachments: v.attachments, versions, versionIndex: to }, ...(v.tail || [])]);
}

export function branchChat(chatId: string, msgId: string): string {
  return copyChat(chatId, msgId, "Branch · ");
}

export { createChat };
