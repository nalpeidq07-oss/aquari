/**
 * Models that run on the user's own device: llama.cpp in the browser (wllama), on WebGPU or plain WASM.
 * The model list follows scripts/local_models.py, rule for rule, plus the three Ternary Bonsai 2 sizes.
 */
import type { ModelDef } from "./models";
import { thinkSplitter } from "./providers";
import { createStore } from "./store";

const CDN = "https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm";
const HF = "https://huggingface.co";

export type Mode = "webgpu" | "wasm";

export interface Candidate {
  id: string; // "local:owner/repo"
  name: string;
  params: number; // billions
  contextMax: number;
  ternary: boolean;
  repo: string;
  file: string;
  size: number; // bytes
  score?: number;
}
export interface LocalModel extends Candidate {
  ctx: number;
  mode: Mode;
}
export interface Hardware {
  webgpu: boolean;
  gpu: string;
  memory: number; // GB, as far as the browser says
  memoryKnown: boolean;
  cores: number;
  mobile: boolean;
  threads: boolean;
  freeStorage?: number;
}

// ---------- saved models ----------
const KEY = "aquari.local";
const read = (): LocalModel[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
export const local = createStore({ saved: read(), loading: "" as string, progress: 0 });

export function saveLocal(m: LocalModel) {
  const saved = [m, ...local.get().saved.filter((x) => x.id !== m.id)];
  localStorage.setItem(KEY, JSON.stringify(saved));
  local.set({ saved });
}

export const isLocalId = (id?: string): boolean => !!id && id.startsWith("local:");

/** A local id always gets a local definition, so it can never fall through to a cloud model. */
export function localDef(id: string): ModelDef {
  const m = local.get().saved.find((x) => x.id === id);
  return {
    id,
    name: m?.name || "Local model",
    company: m?.ternary ? "prism-ml" : (m?.repo.split("/")[0] || "local"),
    aliases: [],
    context: m?.ctx,
    tier: "free",
    efforts: ["auto", "none", "high"],
    native: true,
    summaries: false,
  };
}

// ---------- hardware ----------
export async function detectHardware(): Promise<Hardware> {
  const nav = navigator as any;
  let webgpu = false;
  let gpu = "";
  try {
    const a = await nav.gpu?.requestAdapter();
    const info = a?.info || {};
    // A "fallback" adapter is the CPU pretending to be a GPU, which is slower than WASM.
    if (a && !a.isFallbackAdapter && !info.isFallbackAdapter) {
      webgpu = true;
      gpu = [info.vendor, info.architecture].filter(Boolean).join(" ");
    }
  } catch {}
  let freeStorage: number | undefined;
  try {
    const e = await nav.storage?.estimate?.();
    if (e?.quota) freeStorage = e.quota - (e.usage || 0);
  } catch {}
  return {
    webgpu,
    gpu,
    memory: nav.deviceMemory || 4,
    memoryKnown: !!nav.deviceMemory,
    cores: nav.hardwareConcurrency || 2,
    mobile: nav.userAgentData?.mobile ?? /Android|iPhone|iPad|Mobile/i.test(nav.userAgent),
    threads: !!(window as any).crossOriginIsolated,
    freeStorage,
  };
}

export const CONTEXTS = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144];

/** Bytes a model needs at a context size. An estimate: the file, the conversation memory and some overhead. */
export function needed(m: Candidate, ctx: number) {
  const perToken = (30_000 + 18_000 * m.params) * (m.ternary ? 0.5 : 1);
  return m.size * 1.1 + ctx * perToken + 200e6;
}
/** How much of the device's memory a browser tab can realistically use. */
export const budget = (memoryGb: number, mobile: boolean) => memoryGb * (mobile ? 0.45 : 0.6) * 1e9;

export function recommend(m: Candidate, memoryGb: number, mobile: boolean) {
  const cap = Math.min(m.contextMax, mobile ? 4096 : 16384);
  const fitting = CONTEXTS.filter((c) => c <= cap && needed(m, c) <= budget(memoryGb, mobile));
  return { ctx: fitting.pop() || 2048, fits: needed(m, 2048) <= budget(memoryGb, mobile) };
}

// ---------- the list ----------
const PARAMS_RE = /(?:^|[-_/\s])(\d+(?:\.\d+)?)[bB](?:$|[-_/\s:])/;

/** The script's filter: open weights, 0.5B to 7B, biggest first. */
export function filterSmall(models: any[]) {
  const results: { id: string; name: string; params: number; context?: number; benchmarks: any; hf: string }[] = [];
  for (const m of models) {
    if (!m.is_open_weight) continue;
    const match = String(m.id).match(PARAMS_RE);
    if (!match) continue;
    const params = parseFloat(match[1]);
    if (params >= 0.5 && params <= 7.0) results.push({ id: m.id, name: m.name, params, context: m.context_length, benchmarks: m.benchmarks || {}, hf: m.hugging_face_id });
  }
  return results.sort((a, b) => b.params - a.params);
}

async function json(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`);
  return r.json();
}

/** The single-file GGUF in a repo matching the quantization. */
async function findFile(repo: string, pattern: RegExp) {
  const tree: any[] = await json(`${HF}/api/models/${repo}/tree/main`);
  return tree.find((f) => f.type === "file" && pattern.test(f.path) && !/-\d{5}-of-\d{5}|mmproj/i.test(f.path));
}

async function findQ4(hf: string) {
  const list = (params: string) => json(`${HF}/api/models?${params}&filter=gguf&sort=downloads&limit=10`).then((x: any[]) => x.map((r) => r.id as string)).catch(() => [] as string[]);
  let repos = await list(`filter=${encodeURIComponent("base_model:quantized:" + hf)}`);
  if (!repos.length) {
    const base = (hf.split("/")[1] || hf).toLowerCase();
    repos = (await list(`search=${encodeURIComponent(base + "-GGUF")}`)).filter((id) => id.split("/")[1].toLowerCase().replace(/[-_]gguf$/, "") === base);
  }
  for (const repo of repos.slice(0, 4)) {
    try {
      const f = await findFile(repo, /q4_k_m\.gguf$/i);
      if (f) return { repo, file: f.path as string, size: f.size as number };
    } catch {}
  }
}

const BONSAI: Candidate[] = ([[2, 0.55e9], [4, 1.21e9], [9, 2.56e9]] as const).map(([n, size]) => ({
  id: `local:prism-ml/Ternary-Bonsai-2-${n}B-gguf`,
  name: `Ternary Bonsai 2 ${n}B`,
  params: n,
  contextMax: 262144,
  ternary: true,
  repo: `prism-ml/Ternary-Bonsai-2-${n}B-gguf`,
  file: `Ternary-Bonsai-2-${n}B-Q2_0.gguf`,
  size,
}));

let listed: Promise<{ models: Candidate[]; error?: string }> | undefined;

async function fetchList(): Promise<{ models: Candidate[]; error?: string }> {
  try {
    const data = (await json("https://openrouter.ai/api/v1/models")).data || [];
    const seen = new Set<string>();
    const small = filterSmall(data).filter((m) => m.hf && !seen.has(m.hf) && !!seen.add(m.hf));
    const found = await Promise.all(
      small.map(async (m): Promise<Candidate | undefined> => {
        const gguf = await findQ4(m.hf);
        if (!gguf) return;
        return { id: "local:" + gguf.repo, name: m.name.replace(/^[^:]+:\s*/, "").replace(/\s*\(free\)/i, ""), params: m.params, contextMax: m.context || 8192, ternary: false, score: m.benchmarks?.artificial_analysis?.intelligence_index, ...gguf };
      }),
    );
    // Best first: by benchmark score where there is one, then by size, as in the script.
    const models = (found.filter(Boolean) as Candidate[]).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.params - a.params);
    return { models: [...BONSAI, ...models] };
  } catch (e: any) {
    listed = undefined;
    return { models: BONSAI, error: "The live model list couldn't be loaded, so only Bonsai is shown." };
  }
}
export const listModels = () => (listed ||= fetchList());

// ---------- the engine ----------
let engine: any;
let loadedKey = "";
let queue: Promise<unknown> = Promise.resolve();

async function createEngine() {
  const lib = await import(`${CDN}/index.js`);
  let paths: any;
  try {
    paths = (await import(`${CDN}/wasm-from-cdn.js`)).default;
  } catch {
    paths = { default: `${CDN}/wasm/wllama.wasm` };
  }
  return new lib.Wllama(paths);
}

async function unload() {
  loadedKey = "";
  await engine?.exit?.().catch(() => {});
  engine = undefined;
}

export const isLoaded = (id: string) => loadedKey.startsWith(id + "|");

/** Downloads (first time) and loads a model. Returns the mode that ended up working. */
export function load(m: LocalModel): Promise<Mode> {
  const job = queue.then(async (): Promise<Mode> => {
    const key = `${m.id}|${m.ctx}|${m.mode}`;
    if (loadedKey === key && engine) return m.mode;
    local.set({ loading: m.id, progress: 0 });
    const run = async (mode: Mode) => {
      await unload();
      engine = await createEngine();
      await engine.loadModelFromUrl(`${HF}/${m.repo}/resolve/main/${m.file}`, {
        n_ctx: m.ctx,
        n_gpu_layers: mode === "wasm" ? 0 : 99999,
        jinja: true,
        progressCallback: ({ loaded, total }: { loaded: number; total: number }) => local.set({ progress: total ? loaded / total : 0 }),
      });
    };
    try {
      let mode = m.mode;
      try {
        await run(mode);
      } catch (e) {
        if (mode !== "webgpu") throw e;
        mode = "wasm";
        await run(mode);
      }
      loadedKey = `${m.id}|${m.ctx}|${mode}`;
      return mode;
    } catch (e: any) {
      await unload();
      throw new Error(`This model couldn't be loaded on this device (${e?.message || e}). Try a smaller model or context window.`);
    } finally {
      local.set({ loading: "" });
    }
  });
  queue = job.catch(() => {});
  return job;
}

export async function deleteDownloads() {
  await unload();
  const w = await createEngine();
  await w.cacheManager.clear();
  localStorage.removeItem(KEY);
  local.set({ saved: [] });
}

const textOf = (content: any): string =>
  typeof content === "string" ? content : content.map((p: any) => (p.type === "text" ? p.text : "\n[An attachment this local model can't read]")).join("");

/** Drops the oldest messages until the conversation fits the context window. */
export function fitMessages(messages: { role: string; content: any }[], ctx: number) {
  const all = messages.map((m) => ({ role: m.role, content: textOf(m.content) }));
  const [system, ...rest] = all;
  const tokens = (s: string) => Math.ceil(s.length / 3.5) + 8;
  const room = ctx - Math.min(2048, Math.floor(ctx / 3)) - tokens(system.content);
  const kept: typeof rest = [];
  let used = 0;
  for (let i = rest.length - 1; i >= 0; i--) {
    used += tokens(rest[i].content);
    if (used > room) break;
    kept.unshift(rest[i]);
  }
  if (!kept.length) throw new Error("This message is longer than the context window. Choose a bigger one in Local AI.");
  while (kept.length > 1 && kept[0].role !== "user") kept.shift();
  return [system, ...kept];
}

export async function localChat(
  id: string,
  o: { messages: { role: string; content: any }[]; effort: string; signal: AbortSignal; onText: (t: string) => void; onReasoning: (t: string) => void },
) {
  const m = local.get().saved.find((x) => x.id === id);
  if (!m) throw new Error("This model isn't set up on this device. Open Local AI and download it.");
  await load(m);
  if (o.signal.aborted) return;
  const off = o.effort === "none";
  const stream = await engine.createChatCompletion({
    messages: fitMessages(o.messages, m.ctx),
    stream: true,
    max_tokens: Math.min(4096, Math.floor(m.ctx / 2)),
    // PrismML's recommended settings for Bonsai; ordinary ones otherwise.
    ...(m.ternary
      ? { temperature: off ? 0.7 : 1, top_p: off ? 0.8 : 0.95, top_k: 20, presence_penalty: off ? 1.5 : 1 }
      : { temperature: 0.7, top_p: 0.9, top_k: 40 }),
    ...(off ? { chat_template_kwargs: { enable_thinking: false } } : {}),
    abortSignal: o.signal,
  });
  const split = thinkSplitter(o as any);
  for await (const chunk of stream) {
    if (o.signal.aborted) break;
    const d = chunk.choices?.[0]?.delta;
    if (d?.reasoning_content) o.onReasoning(d.reasoning_content);
    if (d?.content) split.push(d.content);
  }
  split.end();
}
