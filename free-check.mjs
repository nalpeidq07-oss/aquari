// Optional: set API keys as environment variables on your host and the server checks which models are free on each
// service, so visitors see a real suggestion before connecting anything. Only model names leave the server.
// Use keys with no billing set up, or a paid model would pass the check.
const services = {
  google: { env: "GOOGLE_API_KEY", base: "https://generativelanguage.googleapis.com/v1beta", list: "/models?pageSize=200", gemini: true },
  groq: { env: "GROQ_API_KEY", base: "https://api.groq.com/openai/v1", list: "/models" },
  zai: { env: "ZAI_API_KEY", base: "https://api.z.ai/api/paas/v4", list: "/models" },
  nvidia: { env: "NVIDIA_API_KEY", base: "https://integrate.api.nvidia.com/v1", list: "/models" },
  vercel: { env: "VERCEL_API_KEY", base: "https://ai-gateway.vercel.sh/v1", list: "/models" },
};
const EVERY = 12 * 3600_000;
let report = {};
let ran = 0;
let running;

const norm = (id) => id.toLowerCase().split("/").pop().replace(/[._]/g, "-").replace(/-(preview|instruct|it)$/, "");
const json = async (url, init) => (await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) })).json();

async function check() {
  const scores = {};
  const catalog = await json("https://openrouter.ai/api/v1/models");
  for (const m of catalog.data || []) {
    const v = m.benchmarks?.artificial_analysis?.intelligence_index;
    if (typeof v === "number") scores[norm(m.id)] = v;
  }
  const next = {};
  await Promise.all(Object.entries(services).map(async ([id, s]) => {
    const key = process.env[s.env];
    if (!key) return;
    const auth = s.gemini ? { "x-goog-api-key": key } : { authorization: `Bearer ${key}` };
    try {
      const j = await json(s.base + s.list, { headers: auth });
      const models = (j.data || j.models || [])
        .map((m) => String(m.id || m.name).replace(/^models\//, ""))
        .filter((m) => !/embed|rerank|guard|whisper|tts|image|video|audio|ocr|live|latest|robotics/i.test(m))
        .sort((a, b) => (scores[norm(b)] ?? -1) - (scores[norm(a)] ?? -1));
      for (const model of models.slice(0, 12)) {
        const url = s.gemini ? `${s.base}/models/${model}:generateContent` : `${s.base}/chat/completions`;
        const body = s.gemini
          ? { contents: [{ role: "user", parts: [{ text: "hi" }] }], generationConfig: { maxOutputTokens: 16 } }
          : { model, messages: [{ role: "user", content: "hi" }], max_tokens: 16 };
        const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...auth }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
        if (r.ok) {
          next[id] = { model, at: Date.now() };
          break;
        }
      }
    } catch {
      /* this service is skipped until the next round */
    }
  }));
  report = next;
}

/** The last results straight away (after the first run), refreshed in the background. */
export async function freeModels() {
  if (Date.now() - ran > EVERY && !running) {
    ran = Date.now();
    running = check().catch(() => (ran = 0)).finally(() => (running = undefined));
  }
  if (running && !Object.keys(report).length) await Promise.race([running, new Promise((done) => setTimeout(done, 4000))]);
  return report;
}
