# Aquari (demo)

Aquari is a demo app. Not affiliated with any AI model provider.

## Run it

The app is already built, so with only Node installed:

```bash
node serve.mjs     # http://localhost:5173 (PORT=... to change)
```

To change the code and rebuild:

```bash
npm install
npm start          # builds, then serves
```

## How it works

- AI calls go through [Puter.js](https://developer.puter.com). Puter opens its own sign-in popup on first use.
- The model list is loaded live from Puter. Effort rules live in `src/lib/models.ts`.
- "✦ Aquari Select" and "Free" are labels only. Usage still counts against your Puter account.
- Change your name in Settings > Account (or the profile menu > Change name).
- Chats are stored in your browser (IndexedDB). Share links only work in that browser.

## When a usage limit is hit

Aquari uses Puter first. When a service says its limit is used up, the reply shows which other service can take over.
Add or remove services any time in Settings > API providers. Keys stay in your browser's storage.

| Service | How to connect | Free tier (check their site, it changes) |
|---|---|---|
| OpenRouter | One-click sign in | `:free` models, about 50 requests a day |
| Google AI Studio | API key | Gemini Flash and Gemma; prompts may be used to improve Google products |
| Groq | API key | GPT-OSS and Qwen |
| Z.ai | API key | GLM Flash |
| NVIDIA | API key (needs `node serve.mjs`) | Kimi, GLM, Mistral, Nemotron |
| Cloudflare Workers AI | API token and account ID (needs `node serve.mjs`) | 10,000 neurons a day |
| Cohere | Trial key | Command models, monthly cap, non-commercial |
| Vercel AI Gateway | API key | $5 credit every 30 days, limited models |
| Requesty | API key | About 200 free requests a day |

Free services often don't have the model you picked. The card says which model will answer, and each reply is labelled with it.
Web search and image generation only work through Puter.

`serve.mjs` forwards requests to the services above when they block direct browser calls. It stores and logs nothing.
On a plain static host that forwarding isn't available.

The provider connections were tested with simulated responses only, not with real accounts.

## Which backup is suggested

Nothing is hardcoded. The website looks it up:

- **Scores:** Artificial Analysis Intelligence Index, read from OpenRouter's public model list (refreshed every 3 hours).
- **Free or not:** a connected service is asked with a tiny test request, using your key. The answer is remembered for a day.
- **Order:** the same model first if it's free, otherwise the highest-scoring confirmed-free one.

**Use keys with no billing set up.** A test request on a paid account succeeds, so a paid model would look free and be charged.

### Optional: check before visitors connect anything

In Render > your service > Environment, add any of these keys: `GOOGLE_API_KEY`, `GROQ_API_KEY`, `ZAI_API_KEY`,
`NVIDIA_API_KEY`, `VERCEL_API_KEY`. The server then checks those services every 12 hours.
Visitors only receive model names, never your keys.

## System prompt

The base prompt is `You are <model name>`. Things the user turns on (custom instructions, memories, tools, effort) are added after it.

## Pages for visitors and crawlers

`/privacy`, `/llms.txt`, `/robots.txt`, `/sitemap.xml`.
If you move to another domain, replace `aquari.work.gd` in `public/index.html`, `public/robots.txt`, `public/sitemap.xml` and `public/llms.txt`.

## Languages and shared chats

The interface follows Settings > Language (English, Portuguese, Spanish); text lives in `src/lib/i18n.ts`.
Shared links (`/share/link#...`) carry the chat text in the link itself, so nothing is stored on the server.
