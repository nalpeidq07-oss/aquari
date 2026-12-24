// Benchmark scores, read live from OpenRouter's public model list (it carries Artificial Analysis indexes).
// Nothing is hardcoded: a model without a published score ranks below every scored one.
import { createStore } from "./store";

interface Scores {
  at: number;
  map: Record<string, number>;
}
const STORE = "aquari.scores";
const TTL = 3 * 3600_000;

function read(): Scores {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "") as Scores;
  } catch {
    return { at: 0, map: {} };
  }
}
export const scores = createStore<Scores>(read());

/** One spelling per model, so ids from different services can be compared. */
export const norm = (id: string) =>
  id.toLowerCase().replace(/:free$/, "").split("/").pop()!.replace(/[._]/g, "-")
    .replace(/^qwen(\d)/, "qwen-$1")
    .replace(/-(a\d+b|\d+t)(?=-|$)/g, "")
    .replace(/-(20\d{6}|20\d\d-\d\d-\d\d)$/, "")
    .replace(/(-(preview|latest|instruct|it))+$/, "");

const isVersion = (t: string) => /^[a-z]?\d{1,2}$/.test(t);
const family = (id: string) => norm(id).split("-").filter((t) => !isVersion(t)).join("-");
const hasVersion = (id: string) => norm(id).split("-").some(isVersion);

/** Same model under two spellings, e.g. "gemini-4-helium" and "gemini-helium". */
export function sameModel(a: string, b: string) {
  return norm(a) === norm(b) || (family(a) === family(b) && (!hasVersion(a) || !hasVersion(b)));
}

export function score(id: string): number | undefined {
  const { map } = scores.get();
  const exact = map[norm(id)];
  if (exact !== undefined) return exact;
  const key = Object.keys(map).find((k) => sameModel(k, id));
  return key === undefined ? undefined : map[key];
}

let loading: Promise<void> | undefined;
export function loadScores(): Promise<void> {
  if (Date.now() - scores.get().at < TTL) return Promise.resolve();
  return (loading ||= (async () => {
    const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(8000) });
    try {
      const r = await get("https://openrouter.ai/api/v1/models").catch(() => get("/proxy/openrouter/api/v1/models"));
      const j: any = await r.json();
      const map: Record<string, number> = {};
      for (const m of j.data || []) {
        const v = m.benchmarks?.artificial_analysis?.intelligence_index;
        if (typeof v === "number") map[norm(m.id)] = Math.max(map[norm(m.id)] ?? 0, v);
      }
      if (!Object.keys(map).length) return;
      scores.set(() => ({ at: Date.now(), map }));
      localStorage.setItem(STORE, JSON.stringify(scores.get()));
    } catch {
      /* keep the last scores we read */
    }
  })().finally(() => (loading = undefined)));
}
