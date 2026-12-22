import { DEFAULT_NAME } from "./data";
// Thin wrapper over Puter.js (loaded from https://js.puter.com/v2/). Puter gives the browser access to Claude, GPT and
// Gemini models with no API key: the signed-in Puter user pays for their own usage ("user-pays" model).
import { ApiError, isLimitError } from "./providers";
import { IMAGE_MODELS, TRANSCRIBE_MODEL, fastModel } from "./models";
import type { Chat, Memory, Settings } from "./data";

export function puter(): any {
  const p = (window as any).puter;
  if (!p?.ai) throw new Error("Puter.js did not load. Check your connection and reload the page.");
  return p;
}

export interface StreamOpts {
  summaries?: boolean;
  onEffortRejected?: () => void;
  model: string;
  messages: any[];
  effort?: string;
  webSearch?: boolean;
  signal?: AbortSignal;
  onText(t: string): void;
  onReasoning(t: string): void;
}

function errMessage(e: any): string {
  if (!e) return "Unknown error";
  if (typeof e === "string") return e;
  return e.message || e.error?.message || e.msg || (e.code ? String(e.code) : JSON.stringify(e).slice(0, 200));
}

/** Keeps the fact that a usage limit was hit, which a plain message would lose. */
function puterError(e: any): Error {
  const msg = errMessage(e);
  const code = String(e?.code ?? e?.error?.code ?? "");
  const status = Number(e?.status ?? e?.statusCode ?? e?.error?.status) || undefined;
  return isLimitError(status, `${code} ${msg}`) ? new ApiError(msg, "limit", 3600_000) : new Error(msg);
}

function contentToText(c: any): string {
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return c.map((p) => (typeof p === "string" ? p : p?.text || "")).join("");
  return "";
}

/** Streams a chat completion. Retries once without optional parameters if the model rejects them before any output. */
export async function streamChat(o: StreamOpts): Promise<void> {
  const p = puter();
  let attempt = 0;
  for (;;) {
    const opts: any = { model: o.model, stream: true };
    if (attempt === 0 && o.effort) opts.reasoning_effort = o.effort;
    // OpenAI models only send their reasoning back when a summary is requested.
    if (attempt === 0 && o.summaries) opts.reasoning = { summary: "auto" };
    if (attempt === 0 && o.webSearch) opts.tools = [{ type: "web_search" }];
    if (o.signal) opts.signal = o.signal;
    let got = false;
    try {
      const resp = await p.ai.chat(o.messages, opts);
      if (resp && typeof resp[Symbol.asyncIterator] === "function") {
        for await (const part of resp) {
          if (o.signal?.aborted) return;
          if (!part) continue;
          if (part.type === "error") throw part.message ? part : new Error("The model returned an error.");
          if (part.type === "reasoning" && part.reasoning) {
            got = true;
            o.onReasoning(part.reasoning);
          } else if ((part.type === "text" || part.type === undefined) && part.text) {
            got = true;
            o.onText(part.text);
          }
        }
      } else {
        const text = contentToText(resp?.message?.content ?? resp);
        if (resp?.message?.reasoning) o.onReasoning(String(resp.message.reasoning));
        if (text) o.onText(text);
        got = !!text;
      }
      if (!got && !o.signal?.aborted) throw new Error("The model returned an empty response.");
      return;
    } catch (e: any) {
      if (o.signal?.aborted) return;
      const err = puterError(e);
      if (err instanceof ApiError) throw err;
      const optionError = /reasoning|effort|thinking|summary|unsupported|bad.?request|invalid|web_search|tool/i.test(errMessage(e));
      if (!got && attempt === 0 && optionError && (o.effort || o.summaries || o.webSearch)) {
        attempt++;
        if (o.effort) o.onEffortRejected?.();
        continue;
      }
      throw err;
    }
  }
}

export async function oneShot(messages: any[], model = fastModel()): Promise<string> {
  const r = await puter().ai.chat(messages, { model });
  if (r?.type === "error") throw new Error(r.message);
  return contentToText(r?.message?.content ?? r).trim();
}

export async function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

export async function makeImage(prompt: string): Promise<string> {
  const p = puter();
  let lastErr: any;
  for (const model of IMAGE_MODELS) {
    try {
      const img: HTMLImageElement = await p.ai.txt2img(prompt, { model });
      let src = img.src;
      if (src.startsWith("blob:") || src.startsWith("http")) {
        try {
          src = await blobToDataURL(await (await fetch(src)).blob());
        } catch {
          /* keep remote url */
        }
      }
      return src;
    } catch (e) {
      lastErr = e;
    }
  }
  throw puterError(lastErr);
}

export async function transcribe(blob: Blob): Promise<string> {
  const r = await puter().ai.speech2txt(blob, { model: TRANSCRIBE_MODEL });
  return (typeof r === "string" ? r : r?.text || "").trim();
}

// ---------- system prompt ----------
const TOOL_HINTS: Record<string, string> = {
  research: "The user asked for deep research: produce a thorough, well-structured report with headings, a short summary first, and cite sources.",
  search: "Search the web for current information.",
  shopping: "The user is doing shopping research: compare a few strong options with pros, cons and approximate prices, ideally in a table, and cite sources.",
  study: "Study and learn mode: teach step by step, check understanding with short questions, and avoid dumping the final answer at once.",
  agent: "Agent mode: break the task into steps, state your plan briefly, and then carry it out as far as you can in text.",
  canvas: "Canvas mode: when the user wants a document or code, write it in full in one clean fenced block or well-structured sections.",
};

export function buildSystem(o: { chat?: Chat; settings: Settings; memories: Memory[]; temp: boolean; gptInstructions?: string; tools: string[]; now?: Date }) {
  const now = o.now || new Date();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  let s = `You are Aquari, a helpful assistant. Current date: ${date}, ${time} in ${tz}. Answer in Markdown and use headings, lists, tables and fenced code blocks with a language tag when they help. Write maths with \\( \\) for inline and \\[ \\] for display, and treat "$" as plain currency. `;
  if (!o.temp) {
    const st = o.settings;
    const lines: string[] = [];
    if (o.gptInstructions) lines.push(o.gptInstructions);
    if (st.baseStyle && st.baseStyle !== "Default") lines.push(`Base style and tone: ${st.baseStyle}.`);
    const traits: [string, string][] = [["warmth", st.warm], ["enthusiasm", st.enthusiastic], ["use of headers and lists", st.headers], ["use of emoji", st.emoji]];
    for (const [k, v] of traits) if (v && v !== "Default") lines.push(`Use ${v.toLowerCase()} ${k}.`);
    if (st.customInstructions.trim()) lines.push(`Custom instructions from the user:\n${st.customInstructions.trim()}`);
    const about: string[] = [];
    if (st.occupation) about.push(`Occupation: ${st.occupation}.`);
    if (st.about) about.push(`More about the user: ${st.about}`);
    if (about.length) lines.push(about.join(" "));
    const called = st.nickname || (st.name !== DEFAULT_NAME ? st.name.trim().split(/\s+/)[0] : "");
    if (called) lines.push(`The user's name is ${called}. Do not start answers with their name, and use it at most once in a long conversation, only when it adds warmth.`);
    if (st.referenceMemories && o.memories.length) lines.push("Saved memories about the user:\n" + o.memories.map((m) => `- ${m.text}`).join("\n"));
    if (lines.length) s += "\n\n" + lines.join("\n\n");
  }
  for (const t of o.tools) if (TOOL_HINTS[t]) s += "\n\n" + TOOL_HINTS[t];
  if (o.tools.some((t) => ["search", "research", "shopping"].includes(t)))
    s += `\n\nCite sources right after the sentence they support as a Markdown link whose text is the bare domain, for example [example.com](https://example.com/page). Finish with a short "Sources" list.`;
  return s;
}
