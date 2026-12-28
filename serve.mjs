// Tiny static server with SPA fallback so deep links (/c/:id, /share/:id …) survive a reload.
// It also forwards requests to AI providers that don't accept calls straight from a browser. Only the hosts below can be
// reached, and nothing (keys, messages) is stored or logged here.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";

const root = join(process.cwd(), "dist");
const port = Number(process.env.PORT || 5173);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".json": "application/json", ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".ico": "image/x-icon", ".xml": "application/xml", ".webmanifest": "application/manifest+json", ".map": "application/json",
};

import { freeModels } from "./free-check.mjs";

const upstream = {
  openrouter: "https://openrouter.ai",
  google: "https://generativelanguage.googleapis.com",
  groq: "https://api.groq.com",
  zai: "https://api.z.ai",
  nvidia: "https://integrate.api.nvidia.com",
  cloudflare: "https://api.cloudflare.com",
  cohere: "https://api.cohere.ai",
  vercel: "https://ai-gateway.vercel.sh",
  requesty: "https://router.requesty.ai",
};

async function proxy(req, res, url) {
  const m = url.pathname.match(/^\/proxy\/([a-z]+)(\/.*)$/);
  const host = m && upstream[m[1]];
  const site = req.headers["sec-fetch-site"];
  if (!host || (site && site !== "same-origin")) return res.writeHead(403).end();
  const headers = {};
  for (const h of ["authorization", "content-type", "x-goog-api-key", "accept"]) if (req.headers[h]) headers[h] = req.headers[h];
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 25_000_000) return res.writeHead(413).end();
    chunks.push(c);
  }
  const abort = new AbortController();
  res.on("close", () => abort.abort());
  try {
    const r = await fetch(new URL(m[2] + url.search, host), { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined, signal: abort.signal, redirect: "error" });
    const out = { "content-type": r.headers.get("content-type") || "application/json", "cache-control": "no-store" };
    if (r.headers.get("retry-after")) out["retry-after"] = r.headers.get("retry-after");
    res.writeHead(r.status, out);
    if (r.body) for await (const c of r.body) res.write(c);
    res.end();
  } catch {
    if (!res.headersSent) res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "The service couldn't be reached." } }));
  }
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/api/free") return res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(await freeModels()));
    if (url.pathname.startsWith("/proxy/")) return await proxy(req, res, url);
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = join(root, url.pathname === "/privacy" ? "privacy.html" : p);
    let ok = false;
    try { ok = (await stat(file)).isFile(); } catch {}
    if (!ok) file = join(root, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-cache",
      // Lets local AI use several CPU threads without breaking sign-in popups. Browsers that don't know it ignore it.
      "document-isolation-policy": "isolate-and-credentialless" });
    res.end(body);
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
