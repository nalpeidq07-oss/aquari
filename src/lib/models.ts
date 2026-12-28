import { isLocalId, localDef } from "./local";
import { score, scores } from "./scores";
// The model list is read live from Puter (puter.ai.listModels). The effort rules below mirror
// Puter's server code (github.com/HeyPuter/puter, backend/drivers/ai).
import { createStore } from "./store";

export type Effort = "auto" | "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

export interface ModelDef {
  id: string; // passed to puter.ai.chat and stored on the chat
  name: string;
  company: string; // key into COMPANIES
  aliases: string[];
  context?: number;
  inPrice?: number; // US dollars per million tokens
  outPrice?: number;
  tier: "free" | "pro";
  efforts: Effort[]; // levels offered in the Thinking menu (always starts with "auto")
  native: boolean; // true: Puter sends the level to the model. false: we steer with instructions.
  summaries: boolean; // OpenAI Responses models: ask for a reasoning summary
  released?: string;
}

export const AUTO_ID = "auto";
export const DEFAULT_MODEL = AUTO_ID;
export const IMAGE_MODELS = ["openai/gpt-image-2.6-flare", "google/gemini-nano-banana-3"];
export const TRANSCRIBE_MODEL = "gpt-4o-transcribe";

export const EFFORT_LABEL: Record<Effort, string> = {
  auto: "Default", none: "Off", minimal: "Minimal", low: "Low", medium: "Medium", high: "High", xhigh: "Extra high", max: "Max",
};
export const EFFORT_DESC: Record<Effort, string> = {
  auto: "The model decides", none: "Answer right away", minimal: "Barely any reasoning", low: "Quick reasoning",
  medium: "Balanced", high: "Think carefully", xhigh: "Think much longer", max: "Everything it has",
};
export const isThinking = (e?: Effort) => !!e && e !== "auto" && e !== "none";

// ---------- companies ----------
const COMPANY_NAMES: Record<string, string> = {
  openai: "OpenAI", anthropic: "Anthropic", google: "Google", meta: "Meta", xai: "xAI", mistral: "Mistral", deepseek: "DeepSeek",
  qwen: "Qwen", alibaba: "Alibaba", moonshot: "Moonshot", zai: "Z.ai", minimax: "MiniMax", nvidia: "NVIDIA", amazon: "Amazon",
  microsoft: "Microsoft", cohere: "Cohere", perplexity: "Perplexity", bytedance: "ByteDance",
};
const ORDER = ["openai", "anthropic", "google", "xai", "meta", "deepseek", "mistral", "qwen", "moonshot", "zai"];
const SYNONYMS: Record<string, string> = {
  claude: "anthropic", gemini: "google", "x-ai": "xai", "meta-llama": "meta", mistralai: "mistral", "deepseek-ai": "deepseek",
  moonshotai: "moonshot", "z-ai": "zai", "zai-org": "zai", thudm: "zai", minimaxai: "minimax", "bytedance-seed": "bytedance", nousresearch: "nousresearch",
  "amazon-nova": "amazon",
};
const AGGREGATORS = /^(openrouter|infron|together|togetherai|groq|replicate|neuralwatt|hoonify|cloudflare|aws|bedrock)$/i;
const GUESS: [RegExp, string][] = [
  [/claude/, "anthropic"], [/^(gpt|chatgpt|o\d)/, "openai"], [/gemini|gemma/, "google"], [/llama|muse/, "meta"],
  [/mistral|mixtral|codestral|magistral|devstral|ministral|pixtral/, "mistral"], [/grok/, "xai"], [/deepseek/, "deepseek"],
  [/qwen/, "qwen"], [/kimi/, "moonshot"], [/^glm/, "zai"], [/minimax/, "minimax"], [/nemotron/, "nvidia"], [/nova/, "amazon"],
  [/command/, "cohere"], [/sonar/, "perplexity"],
];

export const companyName = (key: string) => COMPANY_NAMES[key] || key.replace(/(^|[-_])(\w)/g, (_, s, c) => (s ? " " : "") + c.toUpperCase());

const normCompany = (s: string) => {
  const k = s.toLowerCase().replace(/^[~@]/, "");
  return SYNONYMS[k] || k;
};

const bareName = (id: string) => id.replace(/^[a-z0-9_-]+:/i, "").split("/").pop()!.toLowerCase();

/** Who made the model (not who serves it). */
function companyOf(raw: any): string {
  const candidates = [raw.puterId, ...(raw.aliases || []), raw.id];
  for (const c of candidates) {
    if (typeof c !== "string") continue;
    const parts = c.replace(/^[a-z0-9_-]+:/i, "").split("/");
    for (const seg of parts.slice(0, -1)) if (!AGGREGATORS.test(seg)) return normCompany(seg);
  }
  const bare = bareName(String(raw.id));
  return GUESS.find(([re]) => re.test(bare))?.[1] || normCompany(String(raw.provider || "other").split("-")[0]);
}

// ---------- effort support ----------
function effortsFor(company: string, bare: string, aggregated: boolean): { efforts: Effort[]; native: boolean } {
  const n = (...e: Effort[]) => ({ efforts: ["auto", ...e] as Effort[], native: true });
  const hint = { efforts: ["auto", "low", "medium", "high"] as Effort[], native: false };
  if (aggregated) return hint;
  if (company === "openai") {
    if (/^gpt-6-astra|^gpt-6\.1-sol|^gpt-6\.2-(astra|sol)|^gpt-6\.3-astra/.test(bare)) return n("low", "medium", "high", "xhigh", "max");
    if (/^gpt-(6|5\.6)[.-]/.test(bare)) return n("none", "low", "medium", "high", "xhigh", "max");
    if (/^gpt-5(\.\d+)?-pro/.test(bare)) return n("medium", "high", "xhigh");
    if (/^gpt-5(\.\d+)?-codex/.test(bare)) return n("low", "medium", "high", "xhigh");
    if (/^gpt-5\.1([.-]|$)/.test(bare)) return n("none", "low", "medium", "high");
    if (/^gpt-5\.\d/.test(bare)) return n("none", "low", "medium", "high", "xhigh");
    if (/^gpt-5([.-]|$)/.test(bare)) return n("minimal", "low", "medium", "high");
  }
  if (company === "anthropic") {
    if (/^claude-(haiku-5-5|fable-5|sonnet-5|opus-5|opus-4-[78])/.test(bare)) return n("low", "medium", "high", "xhigh", "max");
    if (/^claude-(opus|sonnet)-4-6/.test(bare)) return n("low", "medium", "high", "max");
    if (/^claude-(3-7|opus-4|sonnet-4|haiku-4)/.test(bare)) return n("low", "medium", "high");
  }
  if (company === "google") {
    if (/^gemini-4-(carbon|argon)$/.test(bare)) return n("low", "medium", "high");
    if (/^gemini-4-(hydrogen|neon)$/.test(bare)) return n("low", "medium", "high", "xhigh");
    if (/^gemini-(3\.1-flash-lite|3-flash-preview)$/.test(bare)) return n("minimal", "low", "medium", "high");
  }
  if (company === "moonshot" && /^kimi-k3\.1-pro/.test(bare)) return n("low", "high", "max");
  return hint;
}

// ---------- normalising Puter's records ----------
function priceOf(raw: any, key: string | undefined, fallbacks: string[]) {
  const costs = raw.costs || {};
  const v = [key, ...fallbacks].map((k) => (k ? costs[k] : undefined)).find((x) => typeof x === "number");
  if (v === undefined) return undefined;
  const per = typeof costs.tokens === "number" && costs.tokens > 0 ? costs.tokens : 1_000_000;
  const dollars = (v / per) * 1_000_000 * (String(raw.costs_currency || "usd-cents").includes("cent") ? 0.01 : 1);
  return Math.round(dollars * 1000) / 1000;
}

function prettify(raw: any): string {
  const n = String(raw.name || "").replace(/\s*\((OpenRouter|Infron|Together[^)]*)\)$/i, "").replace(/^[^:]{2,24}:\s+/, "");
  if (n && !n.includes("/")) return n;
  return bareName(String(raw.id))
    .replace(/-(\d)-(\d)(?=-|$)/, "-$1.$2")
    .split(/[-_]/)
    .map((w) => (/^(gpt|glm)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ")
    .replace(/^(GPT|GLM) /, "$1-");
}

export function normalizeModels(list: any[]): ModelDef[] {
  const best = new Map<string, { m: ModelDef; aggregated: boolean }>();
  for (const raw of list || []) {
    if (!raw?.id || /^(fake|test)/i.test(String(raw.provider)) || /^(fake|costly)/i.test(String(raw.id))) continue;
    const output = raw.modalities?.output;
    if (Array.isArray(output) && output.length && !output.includes("text")) continue;
    const id = String(raw.id);
    const aggregated = /^[a-z0-9_-]+:(?!free$)/i.test(id.split("/")[0]) || AGGREGATORS.test(String(raw.provider));
    const company = companyOf(raw);
    const bare = bareName(id);
    const inPrice = priceOf(raw, raw.input_cost_key, ["prompt_tokens", "input_tokens", "prompt"]);
    const outPrice = priceOf(raw, raw.output_cost_key, ["completion_tokens", "output_tokens", "completion"]);
    const m: ModelDef = {
      id, company, name: prettify(raw), aliases: raw.aliases || [], context: raw.context, inPrice, outPrice,
      tier: /:free$/.test(id) || (outPrice !== undefined && outPrice <= 5) ? "free" : "pro",
      ...effortsFor(company, bare, aggregated),
      summaries: !aggregated && company === "openai" && !!(raw.responses_api || raw.responses_api_only) && /^gpt-(5|6)/.test(bare),
      released: raw.release_date,
    };
    const key = company + "/" + bare.replace(/-\d{4}-?\d{2}-?\d{2}$/, "");
    const prev = best.get(key);
    if (!prev || (prev.aggregated && !aggregated)) best.set(key, { m, aggregated });
  }
  const rank = (c: string) => (ORDER.indexOf(c) + 1 || 99);
  return [...best.values()]
    .map((x) => x.m)
    .sort((a, b) =>
      rank(a.company) - rank(b.company) ||
      companyName(a.company).localeCompare(companyName(b.company)) ||
      String(b.released || "").localeCompare(String(a.released || "")) ||
      b.name.localeCompare(a.name, undefined, { numeric: true }),
    );
}

// Shown until Puter answers (or if it can't be reached).
const rec = (puterId: string, name: string, inC: number, outC: number, extra: any = {}) => ({
  puterId, id: puterId.split("/").pop(), aliases: [puterId.replace(/^[^:]+:/, "")], name, costs_currency: "usd-cents",
  costs: { tokens: 1_000_000, input_tokens: inC, output_tokens: outC }, input_cost_key: "input_tokens", output_cost_key: "output_tokens", ...extra,
});
const OFFLINE = [
  rec("openai:openai/gpt-6.1-terra", "GPT-6.1 Terra", 200, 1000, { responses_api_only: true }),
  rec("openai:openai/gpt-6-luna", "GPT-6 Luna", 50, 300, { responses_api_only: true }),
  rec("openai:openai/gpt-6.2-sol", "GPT-6.2 Sol", 200, 1200, { responses_api_only: true }),
  rec("anthropic:anthropic/claude-opus-5-5", "Claude Opus 5.5", 500, 2500),
  rec("anthropic:anthropic/claude-sonnet-5-5", "Claude Sonnet 5.5", 200, 1000),
  rec("anthropic:anthropic/claude-haiku-5-5", "Claude Haiku 5.5", 100, 500),
  rec("google:google/gemini-4-argon", "Gemini 4 Argon", 200, 1200),
  rec("google:google/gemini-3.8-flash", "Gemini 3.8 Flash", 50, 300),
];

// ---------- catalogue store ----------
const CACHE = "aq.models.v1";
function readCache(): ModelDef[] | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || "null");
    return Array.isArray(c) && c.length ? c : null;
  } catch {
    return null;
  }
}
const cached = readCache();
export const catalog = createStore({ models: cached || normalizeModels(OFFLINE), status: (cached ? "cached" : "offline") as "offline" | "cached" | "live" | "loading" });

export async function loadModels() {
  const list = (window as any).puter?.ai?.listModels;
  if (!list) return;
  const before = catalog.get().status;
  catalog.set({ status: "loading" });
  try {
    const models = normalizeModels(await (window as any).puter.ai.listModels());
    if (!models.length) throw new Error("empty");
    catalog.set({ models, status: "live" });
    try {
      localStorage.setItem(CACHE, JSON.stringify(models));
    } catch {}
  } catch {
    catalog.set({ status: before === "live" ? "live" : readCache() ? "cached" : "offline" });
  }
}

const find = (id: string) => {
  const all = catalog.get().models;
  return all.find((m) => m.id === id) || all.find((m) => m.aliases.includes(id) || bareName(m.id) === id);
};

/** The model behind "Auto", title writing and web search: first of the preferred ids that Puter lists. */
export function preferred(...ids: string[]): ModelDef {
  for (const id of ids) {
    const m = find(id);
    if (m) return m;
  }
  return catalog.get().models.find((m) => m.company === "openai") || catalog.get().models[0];
}
let picked: { models: ModelDef[]; at: number; m: ModelDef } | undefined;
/** "Auto": the highest-scoring model marked Free, by live benchmark scores (cheaper wins a tie). */
export function autoModel(): ModelDef {
  const models = catalog.get().models;
  const at = scores.get().at;
  if (picked?.models === models && picked.at === at) return picked.m;
  let top: ModelDef | undefined;
  let best = -1;
  for (const m of models) {
    if (m.tier !== "free") continue;
    const s = score(m.id);
    if (s === undefined) continue;
    if (s > best || (s === best && (m.outPrice ?? 0) < (top?.outPrice ?? 0))) (top = m), (best = s);
  }
  picked = { models, at, m: top || preferred("gpt-6.1-terra", "gpt-6-luna") };
  return picked.m;
}
export const fastModel = () => preferred("gpt-6-luna", "gpt-6.1-terra").id;
export const searchModel = () => preferred("gpt-6.1-terra", "gpt-6-luna");

export const getModel = (id?: string): ModelDef => (isLocalId(id) ? localDef(id!) : (id && id !== AUTO_ID && find(id)) || autoModel());

export const clampEffort = (m: ModelDef, e?: Effort): Effort => {
  if (!e || m.efforts.includes(e)) return e || "auto";
  const ladder: Effort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
  const want = ladder.indexOf(e);
  return m.efforts.filter((x) => x !== "auto").sort((a, b) => Math.abs(ladder.indexOf(a) - want) - Math.abs(ladder.indexOf(b) - want))[0] || "auto";
};
