// Everything the user sees about fallback services: the "usage limit" card, the key box and the settings list.
import { useState, type FormEvent, type MouseEvent } from "react";
import {
  PROVIDERS, askForKey, clearLimit, disconnect, isConnected, isLimited, limitedUntil, openRouterSignInUrl, prefer, prettyModel, providerById,
  providerName, providers, saveKey, suggestions, type Provider,
} from "../lib/providers";
import { useStore } from "../lib/store";
import { flush, getChat, type Message } from "../lib/data";
import { retryAssistant } from "../lib/chat";
import { catalog, getModel } from "../lib/models";
import { toast } from "../lib/ui";

async function signIn(back: { chatId?: string; msgId?: string }) {
  // A temporary chat would be lost if this tab navigated away, so sign in from a new tab.
  const temp = !!(back.chatId && getChat(back.chatId)?.temp);
  const tab = temp ? window.open("", "_blank") : null;
  try {
    await flush();
    const url = await openRouterSignInUrl(temp ? {} : back);
    if (tab) tab.location.href = url;
    else location.assign(url);
  } catch {
    tab?.close();
    toast("Couldn't start the OpenRouter sign-in.");
  }
}

/** The service name as a hyperlink: continue if connected, otherwise sign in or go get a key. */
function ProviderLink({ p, back, onContinue, onAsk, children }: { p: Provider; back: { chatId?: string; msgId?: string }; onContinue(id: string): void; onAsk(id: string): void; children?: string }) {
  const connected = isConnected(p.id);
  const newTab = !connected && p.auth === "key";
  const click = (e: MouseEvent) => {
    if (connected) {
      e.preventDefault();
      onContinue(p.id);
    } else if (p.auth === "oauth") {
      e.preventDefault();
      signIn(back);
    } else onAsk(p.id);
  };
  return (
    <a className="provider-link" href={p.keyUrl} target={newTab ? "_blank" : undefined} rel="noopener noreferrer" onClick={click}>
      {children || p.name}
    </a>
  );
}

export function KeyBox({ id, onSaved }: { id: string; onSaved?(): void }) {
  const p = providerById(id)!;
  const [key, setKey] = useState("");
  const [account, setAccount] = useState("");
  const ready = key.trim() && (!p.needsAccount || account.trim());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    saveKey(id, key, p.needsAccount ? account : undefined);
    toast(`${p.name} connected`);
    onSaved?.();
  };
  return (
    <form className="key-box" onSubmit={submit}>
      <div className="kb-title">Insert your API key here (API Keys are stored on your device)</div>
      {p.needsAccount && <input className="s-input" value={account} onChange={(e) => setAccount(e.target.value)} placeholder="Cloudflare account ID" aria-label="Cloudflare account ID" autoComplete="off" spellCheck={false} />}
      <div className="kb-row">
        <input className="s-input" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={`${p.name} API key`} aria-label={`${p.name} API key`} autoComplete="off" spellCheck={false} />
        <button className="btn black pill sm" disabled={!ready}>Save</button>
      </div>
      <div className="kb-note">
        {p.free} <a href={p.keyUrl} target="_blank" rel="noopener noreferrer">Open the key page</a>
      </div>
    </form>
  );
}

export function LimitCard({ m }: { m: Message }) {
  const state = useStore(providers, (s) => s);
  useStore(catalog, (s) => s.models);
  const limited = m.limit!;
  const model = getModel(m.model);
  const options = suggestions(model, [limited]);
  const best = options[0];
  const back = { chatId: m.chatId, msgId: m.id };
  const go = (id: string) => {
    prefer(id);
    askForKey(m.id);
    retryAssistant(m.chatId, m.id, id);
  };
  const ask = (id: string) => askForKey(m.id, id);
  const asking = state.asking?.msgId === m.id && !isConnected(state.asking.id) ? state.asking.id : null;
  const wait = Math.max(1, Math.ceil((limitedUntil(limited) - Date.now()) / 60_000));
  return (
    <div className="limit-card" role="alert">
      {best ? (
        <p>
          Oop - Your usage limit in {providerName(limited)} was hit. Don't worry, you can still continue by using{" "}
          <ProviderLink p={best.provider} back={back} onContinue={go} onAsk={ask} />
        </p>
      ) : (
        <p>Oop - Your usage limit in {providerName(limited)} was hit. Every free service is limited right now, so try again in about {wait} min.</p>
      )}
      {best && !best.exact && best.modelId && (
        <div className="lc-sub">{best.provider.name} doesn't offer {model.name} for free, so {prettyModel(best.modelId)} will answer.</div>
      )}
      {asking && <KeyBox key={asking} id={asking} onSaved={() => go(asking)} />}
      {options.length > 1 && (
        <div className="lc-more">
          <span>Other free options:</span>
          {options.slice(1).map((o) => <ProviderLink key={o.provider.id} p={o.provider} back={back} onContinue={go} onAsk={ask} />)}
        </div>
      )}
      <button className="btn outline pill sm" onClick={() => (clearLimit(limited), retryAssistant(m.chatId, m.id, limited))}>Try {providerName(limited)} again</button>
    </div>
  );
}

export function KeyErrorCard({ m }: { m: Message }) {
  useStore(providers, (s) => s);
  const p = providerById(m.keyError!)!;
  const back = { chatId: m.chatId, msgId: m.id };
  const go = () => retryAssistant(m.chatId, m.id, p.id);
  return (
    <div className="limit-card" role="alert">
      <p>{p.name} didn't accept that {p.auth === "oauth" ? "sign-in" : "API key"}.</p>
      {isConnected(p.id) ? (
        <button className="btn outline pill sm" onClick={go}>Retry</button>
      ) : p.auth === "oauth" ? (
        <p><ProviderLink p={p} back={back} onContinue={go} onAsk={() => {}}>Sign in to OpenRouter again</ProviderLink></p>
      ) : (
        <KeyBox id={p.id} onSaved={go} />
      )}
    </div>
  );
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function ProviderSettings() {
  useStore(providers, (s) => s);
  const [open, setOpen] = useState<string | null>(null);
  const status = (id: string) => (isLimited(id) ? `Limit hit, retrying after ${clock(limitedUntil(id))}` : "");
  return (
    <div className="provider-list">
      <p className="s-desc">Aquari uses Puter first. When you hit a limit, it can continue with one of these free services. Keys are stored only on this device.</p>
      <div className="provider-row">
        <div className="pr-text">
          <b>Puter</b>
          <span>{status("puter") || "Main service"}</span>
        </div>
        {isLimited("puter") && <button className="btn outline pill sm" onClick={() => clearLimit("puter")}>Use again</button>}
      </div>
      {PROVIDERS.map((p) => (
        <div key={p.id} className="provider-item">
          <div className="provider-row">
            <div className="pr-text">
              <b>{p.name}{isConnected(p.id) && <em>Connected</em>}</b>
              <span>{status(p.id) || p.free}</span>
            </div>
            {isLimited(p.id) && <button className="btn outline pill sm" onClick={() => clearLimit(p.id)}>Retry</button>}
            {isConnected(p.id) ? (
              <button className="btn outline pill sm" onClick={() => disconnect(p.id)}>Disconnect</button>
            ) : p.auth === "oauth" ? (
              <button className="btn outline pill sm" onClick={() => signIn({})}>Sign in</button>
            ) : (
              <button className="btn outline pill sm" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>Add key</button>
            )}
          </div>
          {open === p.id && !isConnected(p.id) && <KeyBox id={p.id} onSaved={() => setOpen(null)} />}
        </div>
      ))}
    </div>
  );
}
