import { importChatGPT } from "../lib/import";
import { puter } from "../lib/ai";
import { backupJSON, mergeChats } from "../lib/data";
import { useState, type ReactNode } from "react";
import { Dropdown, MenuItem, Modal, Popover, Toggle, useIsMobile } from "../components/ui";
import { Icon } from "../lib/icons";
import { ACCENTS, closeModal, openModal, setAccent, setTheme, toast, ui } from "../lib/ui";
import { useStore } from "../lib/store";
import { archiveAll, deleteAllChats, exportJSON, setSettings, useData } from "../lib/data";
import { LANGUAGES, VOICES } from "../data/catalog";
import { goNewChat } from "../lib/actions";

import { ProviderSettings } from "../components/Providers";
const TABS: [string, string][] = [["General", "settings"], ["Notifications", "bell"], ["Personalization", "smile-plus"], ["Apps", "layout-grid"], ["Data controls", "database"], ["Security", "shield-check"], ["API providers", "globe"], ["Account", "circle-user"]];

function Row({ label, desc, children, stack }: { label: ReactNode; desc?: ReactNode; children?: ReactNode; stack?: boolean }) {
  return (
    <div className={"s-row" + (stack ? " stack" : "")}>
      <div className="s-label">
        <div>{label}</div>
        {desc && <div className="s-desc">{desc}</div>}
      </div>
      {children && <div className="s-ctl">{children}</div>}
    </div>
  );
}

function AccentPick() {
  const accent = useStore(ui, (s) => s.accent);
  const [open, setOpen] = useState(false);
  const [el, setEl] = useState<HTMLElement | null>(null);
  const names = Object.keys(ACCENTS);
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  return (
    <>
      <button ref={setEl} className="dropdown-btn" onClick={() => setOpen(!open)}>
        <span className="dot" style={{ background: ACCENTS[accent] }} />
        {cap(accent)}
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <Popover anchor={el} onClose={() => setOpen(false)} placement="bottom-end" width={190}>
          {names.map((n) => (
            <MenuItem key={n} checked={n === accent} onClick={() => (setAccent(n), setOpen(false))}>
              <span className="dot" style={{ background: ACCENTS[n], order: -1 }} />
              <span className="menu-item-label">{cap(n)}</span>
            </MenuItem>
          ))}
        </Popover>
      )}
    </>
  );
}

function MultiPick({ value, options, onChange }: { value: string[]; options: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [el, setEl] = useState<HTMLElement | null>(null);
  return (
    <>
      <button ref={setEl} className="dropdown-btn" onClick={() => setOpen(!open)}>
        {value.length ? value.join(", ") : "Off"}
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <Popover anchor={el} onClose={() => setOpen(false)} placement="bottom-end" width={180}>
          {options.map((o) => (
            <MenuItem key={o} label={o} checked={value.includes(o)} onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} />
          ))}
        </Popover>
      )}
    </>
  );
}

function General() {
  const st = useData((d) => d.settings);
  const theme = useStore(ui, (s) => s.theme);
  const label = { system: "System", dark: "Dark", light: "Light" }[theme];
  const play = () => {
    const s = window.speechSynthesis;
    if (!s) return toast("Voice preview isn't supported in this browser.", { tone: "dark" });
    s.cancel();
    const u = new SpeechSynthesisUtterance(`Hi, I'm ${st.voice}. This is how I sound.`);
    const v = s.getVoices().find((x) => x.name.toLowerCase().includes(st.voice.toLowerCase())) || s.getVoices().find((x) => x.lang.startsWith(navigator.language.slice(0, 2)));
    if (v) u.voice = v;
    s.speak(u);
  };
  return (
    <>
      {!st.mfaCardDismissed && (
        <div className="mfa-card">
          <button className="icon-btn" aria-label="Dismiss" onClick={() => setSettings({ mfaCardDismissed: true })}><Icon name="x" size={18} /></button>
          <h4>Secure your account</h4>
          <p>Add multi-factor authentication (MFA), like a passkey or text message, to help protect your account when logging in.</p>
          <button className="btn outline pill" onClick={() => (setSettings({ authenticator: true, mfaCardDismissed: true }), toast("Authenticator app enabled", { tone: "dark" }))}>Set up MFA</button>
        </div>
      )}
      <Row label="Appearance"><Dropdown value={label} options={["System", "Dark", "Light"]} onChange={(v) => setTheme(v.toLowerCase() as any)} width={160} /></Row>
      <Row label="Accent color"><AccentPick /></Row>
      <Row label="Language"><Dropdown value={st.language} options={LANGUAGES} onChange={(v) => setSettings({ language: v })} /></Row>
      <Row label="Spoken language" desc="For best results, select the language you mainly speak. If it's not listed, it may still be supported via auto-detection.">
        <Dropdown value={st.spokenLanguage} options={LANGUAGES} onChange={(v) => setSettings({ spokenLanguage: v })} />
      </Row>
      <Row label="Voice">
        <button className="btn outline pill sm" onClick={play}><Icon name="play" size={12} fill /> Play</button>
        <Dropdown value={st.voice} options={VOICES} onChange={(v) => setSettings({ voice: v })} width={160} />
      </Row>
      <Row label="Show additional models"><Toggle on={st.showAdditionalModels} onChange={(v) => setSettings({ showAdditionalModels: v })} label="Show additional models" /></Row>
      <p className="s-foot">Aquari is a demo app. Not affiliated with any AI model provider.</p>
    </>
  );
}

const NOTIFS: [string, string][] = [
  ["Responses", "Get notified when Aquari responds to requests that take time, like research or image generation."],
  ["Group chats", "Get notified when someone sends a message in a group chat."],
  ["Tasks", "Get notified when tasks you've created have updates."],
  ["Projects", "Get notified when there is activity in projects you've joined."],
  ["Recommendations", "Stay in the loop on new tools, tips, and features."],
  ["Usage", "Get notified when you're close to a usage limit."],
];
function Notifications() {
  const n = useData((d) => d.settings.notifications);
  return (
    <>
      {NOTIFS.map(([k, d]) => (
        <Row key={k} label={k} desc={d}>
          <MultiPick value={n[k] || []} options={k === "Responses" || k === "Group chats" ? ["Push"] : k === "Projects" ? ["Email"] : ["Push", "Email"]} onChange={(v) => setSettings({ notifications: { ...n, [k]: v } })} />
        </Row>
      ))}
    </>
  );
}

function Personalization() {
  const st = useData((d) => d.settings);
  const more = ["More", "Default", "Less"];
  return (
    <>
      <Row label="Base style and tone" desc="Set the style and tone of how Aquari responds to you. This doesn't impact Aquari's capabilities.">
        <Dropdown value={st.baseStyle} options={["Default", "Professional", "Friendly", "Candid", "Quirky", "Efficient", "Nerdy", "Cynical"]} onChange={(v) => setSettings({ baseStyle: v })} />
      </Row>
      <div className="s-group">Characteristics</div>
      <Row label="Warm"><Dropdown value={st.warm} options={more} onChange={(v) => setSettings({ warm: v })} width={150} /></Row>
      <Row label="Enthusiastic"><Dropdown value={st.enthusiastic} options={more} onChange={(v) => setSettings({ enthusiastic: v })} width={150} /></Row>
      <Row label="Headers & Lists"><Dropdown value={st.headers} options={more} onChange={(v) => setSettings({ headers: v })} width={150} /></Row>
      <Row label="Emoji"><Dropdown value={st.emoji} options={more} onChange={(v) => setSettings({ emoji: v })} width={150} /></Row>
      <Row label="Custom instructions" stack>
        <textarea className="s-text" rows={3} placeholder="Additional behavior, style, and tone preferences" value={st.customInstructions} onChange={(e) => setSettings({ customInstructions: e.target.value })} aria-label="Custom instructions" />
      </Row>
      <div className="s-group">About you</div>
      <Row label="Nickname"><input className="s-input" value={st.nickname} onChange={(e) => setSettings({ nickname: e.target.value })} aria-label="Nickname" /></Row>
      <Row label="Occupation"><input className="s-input" value={st.occupation} onChange={(e) => setSettings({ occupation: e.target.value })} aria-label="Occupation" /></Row>
      <Row label="More about you" stack>
        <textarea className="s-text" rows={3} value={st.about} onChange={(e) => setSettings({ about: e.target.value })} aria-label="More about you" />
      </Row>
      <div className="s-group">Memory</div>
      <Row label="Reference saved memories" desc="Let Aquari save and use memories when responding."><Toggle on={st.referenceMemories} onChange={(v) => setSettings({ referenceMemories: v })} label="Reference saved memories" /></Row>
      <Row label="Reference chat history" desc="Let Aquari reference all previous conversations when responding."><Toggle on={st.referenceHistory} onChange={(v) => setSettings({ referenceHistory: v })} label="Reference chat history" /></Row>
      <Row label="Saved memories"><button className="btn outline pill sm" onClick={() => openModal("memories")}>Manage</button></Row>
    </>
  );
}

const APP_COLORS: Record<string, string> = { "Google Drive": "#1fa463", GitHub: "#24292f", Figma: "#a259ff", Notion: "#4b4b4b" };
function Apps() {
  const apps = useData((d) => d.settings.apps);
  return (
    <>
      <div className="s-group first">Enabled apps</div>
      {Object.entries(apps).map(([name, on]) => (
        <Row key={name} label={<span className="app-name"><span className="app-sq" style={{ background: APP_COLORS[name] }}>{name[0]}</span>{name}</span>}>
          <button className={"btn pill sm " + (on ? "outline" : "black")} aria-pressed={on} onClick={() => setSettings({ apps: { ...apps, [name]: !on } })}>{on ? "Connected" : "Connect"}</button>
        </Row>
      ))}
    </>
  );
}

function DataControls({ id }: { id: string }) {
  const st = useData((d) => d.settings);
  const confirm = (title: string, body: string, label: string, run: () => void, msg: string) =>
    openModal("confirm", { title, body: <p>{body}</p>, confirm: label, danger: true, onConfirm: () => { run(); toast(msg); } });
  return (
    <>
      <Row label="Improve the model for everyone"><Dropdown value={st.improveModel ? "On" : "Off"} options={["On", "Off"]} onChange={(v) => setSettings({ improveModel: v === "On" })} width={120} /></Row>
      <Row label="Shared links"><button className="btn outline pill sm" onClick={() => openModal("shared-links")}>Manage</button></Row>
      <Row label="Archived chats"><button className="btn outline pill sm" onClick={() => openModal("archived")}>Manage</button></Row>
      <Row label="Archive all chats"><button className="btn outline pill sm" onClick={() => confirm("Archive all chats?", "Every unpinned chat will move to your archive. You can unarchive them later.", "Archive all", () => { archiveAll(); goNewChat(); }, "All chats archived")}>Archive all</button></Row>
      <Row label="Delete all chats"><button className="btn outline-red pill sm" onClick={() => confirm("Delete all chats?", "This permanently deletes every chat in your history. This can't be undone.", "Delete all", () => { deleteAllChats(); goNewChat(); }, "All chats deleted")}>Delete all</button></Row>
      <Row label="Import from ChatGPT" desc="Choose conversations.json from your ChatGPT data export (unzip it first).">
        <label className="btn outline pill sm">
          Import
          <input type="file" accept=".json,application/json" hidden onChange={async (e) => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            if (!file) return;
            try {
              const n = importChatGPT(await file.text());
              toast(n === 1 ? "1 chat imported" : `${n} chats imported`, { tone: "dark" });
            } catch (err: any) {
              toast(err?.message || "That file couldn't be read.");
            }
            input.value = "";
          }} />
        </label>
      </Row>
      <Row label="Move between devices" desc="Back up saves your chats to your Puter storage. Restore on another device adds the ones missing there.">
        <button className="btn outline pill sm" onClick={async () => {
          try {
            await puter().fs.write("aquari-backup.json", backupJSON(), { overwrite: true });
            toast("Backed up to Puter", { tone: "dark" });
          } catch {
            toast("The backup didn't work. Sign in to Puter and try again.");
          }
        }}>Back up</button>
        <button className="btn outline pill sm" onClick={async () => {
          try {
            const j = JSON.parse(await (await puter().fs.read("aquari-backup.json")).text());
            toast(`${mergeChats(j.chats, j.messages, j.projects, j.memories)} chats restored`, { tone: "dark" });
          } catch {
            toast("No backup could be read from your Puter storage.");
          }
        }}>Restore</button>
      </Row>
      <Row label="Export data" desc="Download your chats, projects and settings as a JSON file.">
        <button className="btn outline pill sm" onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([exportJSON()], { type: "application/json" }));
          a.download = "aquari-export.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          toast("Export downloaded", { tone: "dark" });
        }}>Export</button>
      </Row>
    </>
  );
}

function Security() {
  const on = useData((d) => d.settings.authenticator);
  return (
    <>
      <Row label="Multi-factor authentication" desc="Require an extra verification step when signing in."> </Row>
      <Row label="Authenticator app" desc="Use one-time codes from an app like 1Password or Authy."><Toggle on={on} onChange={(v) => setSettings({ authenticator: v })} label="Authenticator app" /></Row>
      <Row label="Passkeys" desc="Sign in with your fingerprint, face or screen lock."><button className="btn outline pill sm" onClick={() => toast("Passkeys aren't available in this demo.", { tone: "dark" })}>Add</button></Row>
    </>
  );
}

function Account() {
  const name = useData((d) => d.settings.name);
  return (
    <>
      <Row label="Name" desc="Shown in the app and used to greet you.">
        <input className="s-input" value={name} maxLength={60} placeholder="Your name" aria-label="Your name" onChange={(e) => setSettings({ name: e.target.value })} />
      </Row>
      <Row label="Delete account"><button className="btn outline-red pill sm" onClick={() => openModal("confirm", { title: "Delete account?", body: <p>Account deletion is disabled for the demo account.</p>, confirm: "OK", danger: true, onConfirm: () => {} })}>Delete account</button></Row>
    </>
  );
}

export function SettingsModal({ id, tab: initial }: { id: string; tab?: string }) {
  const mobile = useIsMobile();
  const [tab, setTab] = useState<string | null>(initial || (mobile ? null : "General"));
  const close = () => closeModal(id);
  const active = tab || "General";
  const body = { General: <General />, Notifications: <Notifications />, Personalization: <Personalization />, Apps: <Apps />, "Data controls": <DataControls id={id} />, Security: <Security />, "API providers": <ProviderSettings />, Account: <Account /> }[active];
  return (
    <Modal onClose={close} width={680} className="settings-modal" labelledBy="set-title">
      <div className={"settings" + (mobile ? (tab ? " m-detail" : " m-list") : "")}>
        <nav className="s-nav" aria-label="Settings">
          <button className="icon-btn s-close" aria-label="Close" onClick={close}><Icon name="x" size={20} /></button>
          {mobile && <h2 className="s-m-title">Settings</h2>}
          {TABS.map(([t, ic]) => (
            <button key={t} className={"s-tab" + (active === t && (tab || !mobile) ? " active" : "")} onClick={() => setTab(t)}>
              <Icon name={ic} size={20} />
              {t}
              {mobile && <Icon name="chevron-right" size={16} className="menu-chev" />}
            </button>
          ))}
        </nav>
        <section className="s-pane">
          <div className="s-title">
            {mobile && <button className="icon-btn" aria-label="Back" onClick={() => setTab(null)}><Icon name="chevron-left" size={20} /></button>}
            <h2 id="set-title">{active}</h2>
            {mobile && <button className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" size={20} /></button>}
          </div>
          <div className="s-body">{body}</div>
        </section>
      </div>
    </Modal>
  );
}
