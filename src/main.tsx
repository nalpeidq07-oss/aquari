import { startTranslation } from "./lib/i18n";
import { createRoot } from "react-dom/client";
import "katex/dist/katex.min.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/chat.css";
import "./styles/overlays.css";
import "./styles/pages.css";
import "./styles/aquari.css";
import { loadModels } from "./lib/models";
import { finishOpenRouterSignIn, pendingSignIn, refreshModels, providers, loadServerChecks } from "./lib/providers";
import { loadScores } from "./lib/scores";
import { retryAssistant } from "./lib/chat";
import { navigate } from "./lib/router";
import { App } from "./App";
import { initData } from "./lib/data";
import { applyTheme, toast } from "./lib/ui";
import { getMessages } from "./lib/data";

applyTheme();

// Coming back from the OpenRouter sign-in page: note the code, then show the chat the user left.
const signingIn = location.pathname === "/oauth/openrouter";
const code = signingIn ? new URLSearchParams(location.search).get("code") : null;
const back = signingIn ? pendingSignIn() : null;
if (signingIn) navigate(back?.chatId ? `/c/${back.chatId}` : "/", { replace: true });

const dataReady = initData();
createRoot(document.getElementById("root")!).render(<App />);

const modelsReady = loadModels();
dataReady.then(startTranslation);
loadScores();
loadServerChecks();
[...new Set(["openrouter", ...Object.keys(providers.get().keys)])].forEach(refreshModels);

if (code)
  Promise.all([dataReady, Promise.race([modelsReady, new Promise((r) => setTimeout(r, 4000))])])
    .then(async () => {
      await finishOpenRouterSignIn(code);
      toast("OpenRouter connected");
      const { chatId, msgId } = back || {};
      if (chatId && msgId && getMessages(chatId).some((m) => m.id === msgId)) await retryAssistant(chatId, msgId, "openrouter");
    })
    .catch((e) => toast(e?.message || "OpenRouter sign-in failed."));
