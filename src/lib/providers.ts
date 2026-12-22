// Free fallback providers. When Puter (or another provider) runs out, Aquari can keep chatting through one of these
// with the user's own account. Keys are kept in localStorage on this device and only sent to the provider they belong to
// (some go through the local proxy in serve.mjs because the provider doesn't allow browser requests).
// Free tiers change often: the model ids below are starting points, and live lists are used where possible.
import { createStore } from "./store";
import type { ModelDef } from "./models";

export interface Provider {
  id: string;
  name: string;
  auth: "oauth" | "key";
  kind: "openai" | "gemini";
  base: string;
  keyUrl: string;
  free: string; // one line shown in Settings and under the key box
  models: string[]; // preferred free models, best first
  list?: string; // live model list
  listOpen?: boolean; // true: any model in the list may be used (not only the ones above)
  needsAccount?: boolean;
  noCors?: boolean; // the provider blocks browser requests, so go straight to the local proxy
}

// Order matters: when two providers are equally good, the earlier one is suggested.
export const PROVIDERS: Provider[] = [
  {
    id: "openrouter", name: "OpenRouter", auth: "oauth", kind: "openai", base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/auth",
    free: "Free models, about 50 requests a day. One-click sign in.",
    models: ["z-ai/glm-5.3:free", "google/gemma-4-31b-it:free", "openrouter/free"], list: "https://openrouter.ai/api/v1/models", listOpen: true,
  },
  {
    id: "google", name: "Google AI Studio", auth: "key", kind: "gemini", base: "https://generativelanguage.googleapis.com/v1beta", keyUrl: "https://aistudio.google.com/apikey",
    free: "Free Gemini Flash and Gemma. Google may use free-tier prompts to improve its products.",
    models: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemma-4-31b-it"],
    list: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
  },
  {
    id: "groq", name: "Groq", auth: "key", kind: "openai", base: "https://api.groq.com/openai/v1", keyUrl: "https://console.groq.com/keys",
    free: "Very fast GPT-OSS and Qwen, with per-minute and daily limits.",
    models: ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"], list: "https://api.groq.com/openai/v1/models",
  },
  {
    id: "zai", name: "Z.ai", auth: "key", kind: "openai", base: "https://api.z.ai/api/paas/v4", keyUrl: "https://z.ai/manage-apikey/apikey-list",
    free: "Free GLM Flash models.",
    models: ["glm-4.7-flash", "glm-4.5-flash"],
  },
  {
    id: "nvidia", name: "NVIDIA", auth: "key", kind: "openai", base: "https://integrate.api.nvidia.com/v1", keyUrl: "https://build.nvidia.com/settings/api-keys", noCors: true,
    free: "Free developer access to Kimi, GLM, Mistral, Nemotron and more, about 40 requests a minute.",
    models: ["moonshotai/kimi-k3.1-pro", "z-ai/glm-5.3-flash", "mistralai/mistral-large-4-1t-a52b", "nvidia/nemotron-3-ultra-550b-a55b"],
    list: "https://integrate.api.nvidia.com/v1/models", listOpen: true,
  },
  {
    id: "cloudflare", name: "Cloudflare Workers AI", auth: "key", kind: "openai", base: "https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1",
    keyUrl: "https://dash.cloudflare.com/profile/api-tokens", noCors: true, needsAccount: true,
    free: "10,000 free neurons a day. Needs an API token and your account ID.",
    models: ["@cf/openai/gpt-oss-120b", "@cf/zai-org/glm-4.7-flash", "@cf/openai/gpt-oss-20b"],
  },
  {
    id: "cohere", name: "Cohere", auth: "key", kind: "openai", base: "https://api.cohere.ai/compatibility/v1", keyUrl: "https://dashboard.cohere.com/api-keys",
    free: "Free trial key for Command models, with a monthly cap. Not for commercial use.",
    models: ["command-a-03-2025"],
  },
  {
    id: "vercel", name: "Vercel AI Gateway", auth: "key", kind: "openai", base: "https://ai-gateway.vercel.sh/v1", keyUrl: "https://vercel.com/dashboard",
    free: "$5 of free credit every 30 days, on a limited set of models. Open AI Gateway, then API keys.",
    models: ["openai/gpt-oss-120b", "zai/glm-4.7-flash"], list: "https://ai-gateway.vercel.sh/v1/models", listOpen: true,
  },
  {
    id: "requesty", name: "Requesty", auth: "key", kind: "openai", base: "https://router.requesty.ai/v1", keyUrl: "https://app.requesty.ai/api-keys",
    free: "About 200 free requests a day on its free models.",
    models: [], list: "https://router.requesty.ai/v1/models", listOpen: true,
  },
];

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id);
export const providerName = (id: string) => (id === "puter" ? "Puter" : providerById(id)?.name || id);

// ---------- state kept on this device ----------
interface Saved {
  keys: Record<string, { key: string; account?: string }>;
  limited: Record<string, number>; // provider id -> time the limit is assumed to be over
  preferred?: string;
  asking?: { msgId: string; id: string }; // key box waiting for the user to come back
  lists: Record<string, string[]>;
}
const STORE = "aquari.providers";
function read(): Saved {
  const empty: Saved = { keys: {}, limited: {}, lists: {} };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORE) || "{}") };
  } catch {
    return empty;
  }
}
export const providers = createStore<Saved>(read());
function update(fn: (s: Saved) => Partial<Saved>) {
  providers.set((s) => ({ ...s, ...fn(s) }));
  try {
    localStorage.setItem(STORE, JSON.stringify(providers.get()));
  } catch {}
}
// Another tab (for example the sign-in tab of a temporary chat) saved a key.
if (typeof window !== "undefined") window.addEventListener("storage", (e) => e.key === STORE && providers.set(read()));

export const isConnected = (id: string) => id === "puter" || !!providers.get().keys[id];
export const limitedUntil = (id: string) => providers.get().limited[id] || 0;
export const isLimited = (id: string) => limitedUntil(id) > Date.now();
export const markLimited = (id: string, ms: number) => update((s) => ({ limited: { ...s.limited, [id]: Date.now() + ms } }));
export const clearLimit = (id: string) => update((s) => ({ limited: Object.fromEntries(Object.entries(s.limited).filter(([k]) => k !== id)) }));
export const prefer = (id: string) => update(() => ({ preferred: id }));
export const askForKey = (msgId: string, id?: string) => update(() => ({ asking: id ? { msgId, id } : undefined }));
export function saveKey(id: string, key: string, account?: string) {
  update((s) => ({ keys: { ...s.keys, [id]: { key: key.trim(), account: account?.trim() } }, preferred: id }));
  clearLimit(id);
  refreshModels(id);
}
export const disconnect = (id: string) => update((s) => ({ keys: Object.fromEntries(Object.entries(s.keys).filter(([k]) => k !== id)) }));

// ---------- errors ----------
export class ApiError extends Error {
  kind: "limit" | "auth" | "model" | "option" | "other";
  retryAfter?: number; // milliseconds
  constructor(message: string, kind: ApiError["kind"] = "other", retryAfter?: number) {
    super(message);
    this.kind = kind;
    this.retryAfter = retryAfter;
  }
}

const LIMIT = /insufficient[_ ](funds|balance|quota|user[_ ]quota|credits?)|usage[_ -]?limit|rate[_ -]?limit|quota|too many requests|resource_exhausted|out of (credits|neurons)|not enough (credits|funds)|daily free allocation/i;
const AUTH = /api[_ -]?key.{0,20}(not valid|is invalid)|invalid[_ -]api[_ -]?key|api_key_invalid|incorrect api key|authentication[_ ]?error|invalid (authentication|credentials|token)|unauthorized/i;

export const isLimitError = (status: number | undefined, text: string) => status === 402 || status === 429 || LIMIT.test(text);

function classify(status: number, text: string): ApiError["kind"] {
  if (isLimitError(status, text)) return "limit";
  if (status === 401 || AUTH.test(text)) return "auth";
  if (status === 404 || status === 403 || (status === 400 && /model/i.test(text) && /not (found|exist|supported|available)|does not exist|unknown|decommission|no longer/i.test(text))) return "model";
  if (status === 400 || status === 422) return "option";
  return "other";
}

// ---------- model matching ----------
const norm = (id: string) => id.toLowerCase().replace(/:free$/, "").split("/").pop()!.replace(/[._]/g, "-");
const COMPANIES: [RegExp, string][] = [
  [/^(gemini|gemma)/, "google"], [/^(gpt|o\d)/, "openai"], [/^claude/, "anthropic"], [/^glm/, "zai"], [/^qwen/, "qwen"], [/^kimi/, "moonshot"],
  [/^(mistral|codestral|devstral|magistral|ministral)/, "mistral"], [/^(llama|muse)/, "meta"], [/^command/, "cohere"], [/^deepseek/, "deepseek"],
  [/^nemotron/, "nvidia"], [/^grok/, "xai"],
];
export const companyOfId = (id: string) => COMPANIES.find(([re]) => re.test(norm(id)))?.[1] || id.replace(/^@cf\//, "").split("/")[0];

export function prettyModel(id: string) {
  if (id === "openrouter/free") return "a free model";
  return id.replace(/:free$/, "").split("/").pop()!.replace(/-it$/, "").split("-")
    .map((w) => (/^(gpt|glm|oss)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ").replace(/^(GPT|GLM) /, "$1-").replace(/ A\d+b$/i, "").replace(/(\d+)b\b/g, "$1B");
}

function score(model: ModelDef, id: string) {
  const a = norm(model.id);
  const b = norm(id);
  if (a === b) return 100;
  if (companyOfId(id) !== model.company) return 0;
  const words = new Set(a.split("-"));
  const shared = b.split("-").filter((w) => isNaN(+w) && words.has(w)).length;
  return 10 + (a.split("-")[0] === b.split("-")[0] ? 3 : 0) + shared;
}

/** The models we are willing to use on a provider, best default first. */
function available(p: Provider): string[] {
  const live = providers.get().lists[p.id];
  if (!live?.length) return p.models;
  const known = p.models.filter((m) => live.includes(m) || m === "openrouter/free");
  if (p.listOpen) return [...new Set([...known, ...live])];
  return known.length ? known : p.models;
}

export function candidates(p: Provider, model: ModelDef): string[] {
  return available(p)
    .map((id, i) => ({ id, i, s: score(model, id) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.id);
}

/** Providers that could take over, best first. Limited ones are left out. */
export function suggestions(model: ModelDef, exclude: string[] = []) {
  return PROVIDERS.filter((p) => !exclude.includes(p.id) && !isLimited(p.id))
    .map((p, i) => {
      const id = candidates(p, model)[0];
      return { provider: p, modelId: id as string | undefined, exact: !!id && score(model, id) === 100, rank: (id ? score(model, id) : 0) + (isConnected(p.id) ? 6 : 0), i };
    })
    .sort((a, b) => b.rank - a.rank || a.i - b.i);
}

/** Which service should answer the next message. */
export function route(model: ModelDef): string {
  if (!isLimited("puter")) return "puter";
  const list = suggestions(model).filter((s) => isConnected(s.provider.id));
  const chosen = list.find((s) => s.provider.id === providers.get().preferred) || list[0];
  return chosen ? chosen.provider.id : "puter";
}

// ---------- network ----------
const baseOf = (p: Provider) => p.base.replace("{account}", encodeURIComponent(providers.get().keys[p.id]?.account || ""));
function authHeaders(p: Provider): Record<string, string> {
  const key = providers.get().keys[p.id]?.key;
  if (!key) return {};
  return p.kind === "gemini" ? { "x-goog-api-key": key } : { authorization: `Bearer ${key}` };
}

async function pfetch(p: Provider, url: string, init: RequestInit = {}): Promise<Response> {
  const u = new URL(url);
  const viaProxy = async () => {
    const r = await fetch(`/proxy/${p.id}${u.pathname}${u.search}`, init);
    if ((r.headers.get("content-type") || "").includes("text/html"))
      throw new ApiError(`${p.name} doesn't allow requests straight from the browser. Run the app with "node serve.mjs" to use it.`);
    return r;
  };
  if (p.noCors) return viaProxy();
  try {
    return await fetch(url, init);
  } catch (e) {
    if (init.signal?.aborted) throw e;
    return viaProxy();
  }
}

export async function refreshModels(id: string): Promise<void> {
  const p = providerById(id);
  if (!p?.list) return;
  // These lists are only readable with a key; OpenRouter's and Vercel's are public.
  if (!isConnected(id) && id !== "openrouter") return;
  try {
    const r = await pfetch(p, p.list, { headers: authHeaders(p), signal: AbortSignal.timeout(6000) });
    if (!r.ok) return;
    const j: any = await r.json();
    let rows: any[] = j.data || j.models || [];
    if (id === "openrouter") rows = rows.filter((m) => String(m.id).endsWith(":free"));
    if (id === "requesty") rows = rows.filter((m) => Number(m.input_price ?? 1) === 0 && Number(m.output_price ?? 1) === 0);
    const ids = rows
      .map((m) => String(m.id || m.name || "").replace(/^models\//, ""))
      .filter((m) => m && !/embed|rerank|guard|safety|reward|whisper|parakeet|tts|asr|image|video|audio|ocr|detector/i.test(m));
    if (ids.length) update((s) => ({ lists: { ...s.lists, [id]: ids } }));
  } catch {
    /* keep the built-in list */
  }
}

async function failure(p: Provider, r: Response): Promise<ApiError> {
  const text = (await r.text().catch(() => "")).slice(0, 600);
  let msg = text;
  try {
    const j = JSON.parse(text);
    const e = Array.isArray(j) ? j[0]?.error : j.error || j.errors?.[0] || j;
    msg = typeof e === "string" ? e : e?.message || j.message || text;
  } catch {}
  const after = Number(r.headers.get("retry-after"));
  const daily = /per[- ]day|daily|per_day|PerDay/.test(text);
  const retry = after > 0 ? after * 1000 : daily || r.status === 402 ? 3600_000 : 600_000;
  return new ApiError(`${p.name}: ${msg || r.statusText || r.status}`, classify(r.status, text), retry);
}

async function readSSE(r: Response, onData: (j: any) => void, signal?: AbortSignal) {
  if ((r.headers.get("content-type") || "").includes("application/json")) return onData(await r.json());
  const reader = r.body!.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    buf += done ? "\n" : decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let j: any;
      try {
        j = JSON.parse(data);
      } catch {
        continue;
      }
      onData(j);
    }
    if (done || signal?.aborted) return;
  }
}

export interface ProviderStream {
  messages: any[];
  effort?: string;
  signal?: AbortSignal;
  onText(t: string): void;
  onReasoning(t: string): void;
  onModel(modelId: string): void;
}

const level = (e?: string) => (!e || e === "auto" || e === "none" ? undefined : e === "low" || e === "minimal" ? "low" : e === "medium" ? "medium" : "high");

/** Some open models put their reasoning inside <think> tags at the start of the answer. */
function thinkSplitter(o: ProviderStream) {
  let state: "start" | "think" | "text" = "start";
  let buf = "";
  return {
    push(t: string) {
      buf += t;
      if (state === "start") {
        const s = buf.trimStart();
        if (s.length < 7 && "<think>".startsWith(s)) return;
        state = s.startsWith("<think>") ? "think" : "text";
        if (state === "think") buf = s.slice(7);
      }
      if (state === "think") {
        const i = buf.indexOf("</think>");
        if (i < 0) {
          if (buf.length > 8) {
            o.onReasoning(buf.slice(0, -8));
            buf = buf.slice(-8);
          }
          return;
        }
        if (i) o.onReasoning(buf.slice(0, i));
        state = "text";
        buf = buf.slice(i + 8).trimStart();
      }
      if (buf) o.onText(buf);
      buf = "";
    },
    end() {
      if (buf) state === "think" ? o.onReasoning(buf) : o.onText(buf);
      buf = "";
    },
  };
}

const textParts = (content: any): any[] => (typeof content === "string" ? [{ type: "text", text: content }] : content);

function openaiMessages(messages: any[], images: boolean) {
  return messages.map((m) => {
    if (typeof m.content === "string") return m;
    const parts = textParts(m.content).map((p) => {
      if (p.type === "file") return { type: "text", text: "\n[A PDF was attached, but it can't be read through this service.]" };
      if (p.type === "image_url" && !images) return { type: "text", text: "\n[An image was attached, but this model can't see it.]" };
      return p;
    });
    return { ...m, content: parts.every((p) => p.type === "text") ? parts.map((p) => p.text).join("") : parts };
  });
}

async function openaiOnce(p: Provider, model: string, o: ProviderStream, plain: boolean) {
  const effort = plain ? undefined : level(o.effort);
  const body: any = { model, messages: openaiMessages(o.messages, !plain), stream: true };
  if (effort && p.id === "openrouter") body.reasoning = { effort };
  else if (effort && p.id !== "cohere") body.reasoning_effort = effort;
  const r = await pfetch(p, `${baseOf(p)}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", ...authHeaders(p) }, body: JSON.stringify(body), signal: o.signal });
  if (!r.ok) throw await failure(p, r);
  const split = thinkSplitter(o);
  await readSSE(r, (j) => {
    if (j.error) {
      const msg = j.error.message || JSON.stringify(j.error);
      throw new ApiError(`${p.name}: ${msg}`, classify(Number(j.error.code) || 500, msg), 600_000);
    }
    const c = j.choices?.[0];
    const d = c?.delta || c?.message;
    if (!d) return;
    const thought = d.reasoning_content || d.reasoning;
    if (typeof thought === "string" && thought) o.onReasoning(thought);
    if (typeof d.content === "string" && d.content) split.push(d.content);
  }, o.signal);
  split.end();
}

async function geminiOnce(p: Provider, model: string, o: ProviderStream, plain: boolean) {
  const system = o.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = o.messages.filter((m) => m.role !== "system").map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: textParts(m.content).map((part) => {
      if (part.type === "image_url") {
        const data = /^data:([^;]+);base64,(.*)$/s.exec(part.image_url?.url || "");
        return data ? { inlineData: { mimeType: data[1], data: data[2] } } : { text: "[An image was attached, but it can't be read through this service.]" };
      }
      if (part.type === "file") return { text: "[A PDF was attached, but it can't be read through this service.]" };
      return { text: part.text || " " };
    }),
  }));
  const body: any = { contents };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  if (!plain && /^gemini/.test(model)) {
    body.generationConfig = { thinkingConfig: { includeThoughts: true, ...(level(o.effort) ? { thinkingLevel: level(o.effort) } : {}) } };
  }
  const r = await pfetch(p, `${baseOf(p)}/models/${model}:streamGenerateContent?alt=sse`, { method: "POST", headers: { "content-type": "application/json", ...authHeaders(p) }, body: JSON.stringify(body), signal: o.signal });
  if (!r.ok) throw await failure(p, r);
  await readSSE(r, (j) => {
    if (j.error) throw new ApiError(`${p.name}: ${j.error.message}`, classify(Number(j.error.code) || 500, `${j.error.status} ${j.error.message}`), 600_000);
    for (const part of j.candidates?.[0]?.content?.parts || []) {
      if (!part.text) continue;
      if (part.thought) o.onReasoning(part.text);
      else o.onText(part.text);
    }
  }, o.signal);
}

/** Streams a reply from a free provider, trying its next-best model if one is unavailable. */
export async function providerChat(id: string, model: ModelDef, o: ProviderStream): Promise<void> {
  const p = providerById(id);
  if (!p || !isConnected(id)) throw new ApiError("That service isn't connected.", "auth");
  if (p.listOpen && !providers.get().lists[id]) await refreshModels(id);
  const tries = candidates(p, model).slice(0, 3);
  if (!tries.length) throw new ApiError(`${p.name} has no free model available right now.`);
  let got = false;
  const out: ProviderStream = {
    ...o,
    onText: (t) => ((got = true), o.onText(t)),
    onReasoning: (t) => ((got = true), o.onReasoning(t)),
  };
  let last: any;
  for (const m of tries) {
    for (const plain of [false, true]) {
      o.onModel(m);
      try {
        await (p.kind === "gemini" ? geminiOnce : openaiOnce)(p, m, out, plain);
        if (!got && !o.signal?.aborted) throw new ApiError(`${p.name} returned an empty response.`);
        return;
      } catch (e: any) {
        if (o.signal?.aborted) return;
        last = e instanceof ApiError ? e : new ApiError(`${p.name} couldn't be reached. Check your connection.`);
        if (got || !["option", "model"].includes(last.kind)) throw last;
        if (last.kind === "model") break; // try the next model
      }
    }
  }
  throw last;
}

// ---------- OpenRouter sign-in (OAuth with PKCE) ----------
const OAUTH = "aquari.oauth";
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function openRouterSignInUrl(back: { chatId?: string; msgId?: string }) {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const s256 = !!crypto.subtle; // only on https or localhost
  const challenge = s256 ? b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)))) : verifier;
  const method = s256 ? "S256" : "plain";
  localStorage.setItem(OAUTH, JSON.stringify({ verifier, method, ...back }));
  return `https://openrouter.ai/auth?callback_url=${encodeURIComponent(`${location.origin}/oauth/openrouter`)}&code_challenge=${challenge}&code_challenge_method=${method}`;
}

export function pendingSignIn(): { verifier: string; method: string; chatId?: string; msgId?: string } | null {
  try {
    return JSON.parse(localStorage.getItem(OAUTH) || "null");
  } catch {
    return null;
  }
}

export async function finishOpenRouterSignIn(code: string) {
  const pending = pendingSignIn();
  if (!pending) throw new Error("The sign-in expired. Try again.");
  const r = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, code_verifier: pending.verifier, code_challenge_method: pending.method }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j.key) throw new Error(j.error?.message || "OpenRouter didn't return a key.");
  localStorage.removeItem(OAUTH);
  saveKey("openrouter", j.key);
}
