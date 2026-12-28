import { local } from "../lib/local";
import { openModal } from "../lib/ui";
import { t } from "../lib/i18n";
import { useMemo, useRef, useState, useEffect } from "react";
import { RiOpenaiFill } from "react-icons/ri";
import { SiAnthropic, SiDeepseek, SiGooglegemini, SiMeta, SiMistralai, SiQwen, SiNvidia, SiPerplexity, SiMoonshotai, SiMinimax, SiBytedance, SiAlibabacloud, SiX } from "react-icons/si";
import { FaAmazon, FaMicrosoft } from "react-icons/fa6";
import { Icon, Logo } from "../lib/icons";
import { matchRoute, useLocation } from "../lib/router";
import { useStore } from "../lib/store";
import { useData, patchChat } from "../lib/data";
import { draft } from "../lib/actions";
import { AUTO_ID, EFFORT_DESC, EFFORT_LABEL, catalog, clampEffort, companyName, getModel, isThinking, loadModels, type Effort, type ModelDef } from "../lib/models";
import { Popover, useIsMobile } from "./ui";

// Company marks come from the react-icons set. Companies it doesn't cover get a letter tile.
const MARKS: Record<string, [any, string]> = {
  openai: [RiOpenaiFill, "currentColor"], anthropic: [SiAnthropic, "#c4633f"], google: [SiGooglegemini, "#4f7df3"], meta: [SiMeta, "#0866ff"],
  mistral: [SiMistralai, "#fa520f"], deepseek: [SiDeepseek, "#4d6bfe"], qwen: [SiQwen, "#6d4aff"], nvidia: [SiNvidia, "#76b900"],
  perplexity: [SiPerplexity, "#1f8a8a"], moonshot: [SiMoonshotai, "currentColor"], minimax: [SiMinimax, "#e5484d"], bytedance: [SiBytedance, "#2563eb"],
  alibaba: [SiAlibabacloud, "#ff6a00"], xai: [SiX, "currentColor"], amazon: [FaAmazon, "#ff9900"], microsoft: [FaMicrosoft, "#0078d4"],
};
const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export function CompanyLogo({ company, size = 20 }: { company: string; size?: number }) {
  const mark = MARKS[company];
  const inner = Math.round(size * 0.66);
  if (!mark)
    return (
      <span className="co-logo letter" style={{ width: size, height: size, fontSize: inner * 0.8, background: `hsl(${hue(company)} 55% 45%)` }} title={companyName(company)}>
        {companyName(company).charAt(0)}
      </span>
    );
  const [Mark, color] = mark;
  return (
    <span className="co-logo" style={{ width: size, height: size }} title={companyName(company)}>
      <Mark size={inner} color={color} aria-hidden="true" />
    </span>
  );
}

/** Plain one-colour mark of the company behind the selected model. */
export function CompanyGlyph({ company, size = 20 }: { company: string; size?: number }) {
  const mark = MARKS[company];
  if (!mark) return <span className="co-glyph" style={{ width: size, height: size, fontSize: size * 0.62 }}>{companyName(company).charAt(0)}</span>;
  const [Mark] = mark;
  return <Mark size={size} aria-hidden="true" data-company={company} />;
}

/** The app mark: follows the selected model. Aquari's own drop on Auto. */
export function BrandMark({ size = 32 }: { size?: number }) {
  const route = matchRoute(useLocation().pathname);
  const { modelId, model } = useSelection(route.name === "chat" ? route.chatId : null);
  return modelId === AUTO_ID ? <Logo size={size} /> : <CompanyGlyph company={model.company} size={size} />;
}

export function TierBadge({ tier }: { tier: "free" | "pro" }) {
  return <span className={"tier " + tier}>{tier === "free" ? "Free" : "✦ Aquari Select"}</span>;
}

const ctx = (n?: number) => (!n ? "" : n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M context` : `${Math.round(n / 1000)}K context`);
const describe = (m: ModelDef) =>
  [ctx(m.context), m.outPrice === undefined ? "" : m.outPrice === 0 ? "no charge" : `$${m.outPrice} / 1M out`].filter(Boolean).join(" · ") || companyName(m.company);

/** Current model + effort for a chat, or for the next new chat. */
export function useSelection(chatId?: string | null) {
  const chat = useData((d) => (chatId ? d.chats.find((c) => c.id === chatId) : undefined));
  const dr = useStore(draft, (s) => s);
  useStore(catalog, (s) => s.models);
  const modelId: string = chat ? chat.model : dr.model;
  const model = getModel(modelId);
  const effort = clampEffort(model, (chat ? chat.effort || (chat.thinking ? "high" : "auto") : dr.effort) as Effort);
  return {
    modelId,
    model,
    effort,
    setModel: (id: string) => (chat ? patchChat(chat.id, { model: id }) : draft.set({ model: id })),
    setEffort: (e: Effort) => (chat ? patchChat(chat.id, { effort: e, thinking: isThinking(e) }) : draft.set({ effort: e })),
  };
}

function EffortList({ model, effort, onPick }: { model: ModelDef; effort: Effort; onPick: (e: Effort) => void }) {
  return (
    <>
      <div className="menu-label">Thinking effort · {model.name}</div>
      {model.efforts.map((e, i) => (
        <button key={e} className={"effort-row" + (e === effort ? " sel" : "")} role="menuitemradio" aria-checked={e === effort} onClick={() => onPick(e)}>
          <span className="effort-meter" aria-hidden="true">
            {[1, 2, 3, 4].map((b) => <i key={b} className={b <= Math.ceil((i / Math.max(1, model.efforts.length - 1)) * 4) ? "on" : ""} />)}
          </span>
          <span className="model-text">
            <span className="model-name">{EFFORT_LABEL[e]}</span>
            <span className="model-desc">{EFFORT_DESC[e]}</span>
          </span>
          {e === effort && <Icon name="check" size={16} />}
        </button>
      ))}
      <p className="effort-note">
        {model.native ? "Sent to the model as its reasoning effort." : "No native setting; applied via instructions."}
      </p>
    </>
  );
}

/** The "Thinking" button: opens the effort menu. */
export function ThinkingButton({ chatId }: { chatId?: string | null }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const { model, effort, setEffort } = useSelection(chatId);
  const on = isThinking(effort);
  return (
    <>
      <button ref={btn} type="button" className={"think-btn" + (on ? " on" : "")} aria-haspopup="menu" aria-expanded={open} aria-label="Thinking effort" onClick={() => setOpen(!open)}>
        <Icon name="lightbulb" size={16} />
        <span>Thinking</span>
        {effort !== "auto" && <b>{EFFORT_LABEL[effort]}</b>}
        <Icon name="chevron-down" size={14} />
      </button>
      {open && (
        <Popover anchor={btn.current} onClose={() => setOpen(false)} placement="top-start" width={242} gap={-59} className="effort-menu">
          <EffortList model={model} effort={effort} onPick={(e) => (setEffort(e), setOpen(false))} />
          <button type="button" className="effort-trigger" onClick={() => setOpen(false)}>
            <Icon name="lightbulb" size={18} />
            <span>Thinking</span>
            <Icon name="chevron-down" size={14} />
          </button>
        </Popover>
      )}
    </>
  );
}

function Panel({ chatId, close }: { chatId?: string | null; close: () => void }) {
  // Shown once, the first time someone sees the badges.
  useEffect(() => {
    try {
      if (localStorage.getItem("aquari.selectNotice")) return;
      localStorage.setItem("aquari.selectNotice", "1");
    } catch {
      return;
    }
    setTimeout(() => alert(t("Aquari Select does not mean that you need a plan to use it.")), 100);
  }, []);
  const { modelId, setModel } = useSelection(chatId);
  const onDevice = useStore(local, (s) => s.saved);
  const { models, status } = useStore(catalog, (s) => s);
  const [q, setQ] = useState("");
  const [co, setCo] = useState("all");
  const mobile = useIsMobile();
  const companies = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of models) m.set(x.company, (m.get(x.company) || 0) + 1);
    return [...m];
  }, [models]);
  const needle = q.trim().toLowerCase();
  const shown = models.filter((m) => (co === "all" || m.company === co) && (!needle || (m.name + " " + m.id + " " + companyName(m.company)).toLowerCase().includes(needle)));
  const pick = (id: string) => (setModel(id), close());
  return (
    <div className="mp">
      <div className="mp-search">
        <Icon name="search" size={18} />
        <input autoFocus={!mobile} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${models.length} models`} aria-label="Search models" />
      </div>
      <div className="mp-body">
        <nav className="mp-cos" aria-label="Companies">
          <button className={co === "all" ? "sel" : ""} onClick={() => setCo("all")}>
            <span className="co-logo all"><Icon name="layout-grid" size={13} /></span>
            <span>All models</span>
            <em>{models.length}</em>
          </button>
          {companies.map(([key, n]) => (
            <button key={key} className={co === key ? "sel" : ""} onClick={() => setCo(key)}>
              <CompanyLogo company={key} />
              <span>{companyName(key)}</span>
              <em>{n}</em>
            </button>
          ))}
        </nav>
        <div className="mp-list">
          {!needle && co === "all" && (
            <button className="mp-row" role="menuitemradio" aria-checked={modelId === AUTO_ID} onClick={() => pick(AUTO_ID)}>
              <span className="co-logo auto" style={{ width: 30, height: 30 }}><Logo size={18} /></span>
              <span className="model-text">
                <span className="model-name">Auto</span>
                <span className="model-desc">The highest-scoring Free model right now</span>
              </span>
              {modelId === AUTO_ID && <Icon name="check" size={18} />}
            </button>
          )}
          {!needle && co === "all" && (
            <>
              {onDevice.map((m) => (
                <button key={m.id} className="mp-row" role="menuitemradio" aria-checked={m.id === modelId} onClick={() => pick(m.id)}>
                  <span className="co-logo auto" style={{ width: 30, height: 30 }}><Icon name="lightbulb" size={17} /></span>
                  <span className="model-text">
                    <span className="model-name">{m.name}</span>
                    <span className="model-desc">On this device · {Math.round(m.ctx / 1024)}K context</span>
                  </span>
                  {m.id === modelId && <Icon name="check" size={18} />}
                </button>
              ))}
              <button className="mp-row" onClick={() => (close(), openModal("local"))}>
                <span className="co-logo auto" style={{ width: 30, height: 30 }}><Icon name="download" size={17} /></span>
                <span className="model-text">
                  <span className="model-name">Local AI</span>
                  <span className="model-desc">Run a model on your own device</span>
                </span>
              </button>
            </>
          )}
          {shown.map((m, i) => (
            <div key={m.id}>
              {(i === 0 || shown[i - 1].company !== m.company) && <div className="menu-label">{companyName(m.company)}</div>}
              <button className="mp-row" role="menuitemradio" aria-checked={m.id === modelId} onClick={() => pick(m.id)}>
                <CompanyLogo company={m.company} size={30} />
                <span className="model-text">
                  <span className="model-name">{m.name}</span>
                  <span className="model-desc">{describe(m)}</span>
                </span>
                <TierBadge tier={m.tier} />
                {m.id === modelId && <Icon name="check" size={18} />}
              </button>
            </div>
          ))}
          {!shown.length && <div className="empty-note">No models match “{q}”.</div>}
        </div>
      </div>
      <p className="effort-note">Some chats here use your provider credit, which is Free if you did not buy credits</p>
      <div className="mp-foot">
        <span className={"mp-dot " + status} />
        <span>{status === "live" ? "Live from Puter" : status === "loading" ? "Loading models…" : status === "cached" ? "Saved list from last visit" : "Short offline list"}</span>
        <button onClick={() => loadModels()}>Refresh</button>
      </div>
    </div>
  );
}

export function ModelPicker({ chatId, gptName }: { chatId?: string | null; gptName?: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const { modelId, model } = useSelection(chatId);
  return (
    <>
      <button ref={btn} className="model-btn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} data-testid="model-picker">
        {!gptName && (modelId === AUTO_ID ? <Logo size={20} /> : <CompanyGlyph company={model.company} size={19} />)}
        <span className="model-btn-label">{gptName || (modelId === AUTO_ID ? "Auto" : model.name)}</span>
        {!gptName && modelId !== AUTO_ID && !modelId.startsWith("local:") && <TierBadge tier={model.tier} />}
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <Popover anchor={btn.current} onClose={() => setOpen(false)} placement="bottom-start" width={620} className="model-menu">
          <Panel chatId={chatId} close={() => setOpen(false)} />
        </Popover>
      )}
    </>
  );
}
