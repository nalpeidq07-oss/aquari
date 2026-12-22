import { useState } from "react";
import { ConfirmModal, Modal, ModalHeader } from "../components/ui";
import { Icon } from "../lib/icons";
import { closeModal, openModal, toast } from "../lib/ui";
import { addFeedback, archiveChat, createProject, deleteChat, deleteMemory, patchChat, useData } from "../lib/data";
import { navigate } from "../lib/router";
import { copyText } from "../components/Markdown";
import { sharedUrl } from "../lib/actions";
import { longDate, isMac } from "../lib/time";
import { getGpt } from "../data/catalog";

// ---------- feedback ----------
const REASONS = ["Incorrect or incomplete", "Not what I asked for", "Slow or buggy", "Style or tone", "Safety or legal concern", "Other"];
export function FeedbackModal({ id, chatId, msgId }: { id: string; chatId: string; msgId: string }) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const close = () => closeModal(id);
  return (
    <Modal onClose={close} width={560} labelledBy="fb-title">
      <ModalHeader id="fb-title" title="Share feedback" onClose={close} />
      <div className="modal-body">
        <div className="chips" role="group" aria-label="Feedback reason">
          {REASONS.map((r) => (
            <button key={r} className={"chip" + (reason === r ? " sel" : "")} aria-pressed={reason === r} onClick={() => setReason(r)}>{r}</button>
          ))}
        </div>
        <textarea className="fb-text" placeholder="Share details (optional)" value={details} onChange={(e) => setDetails(e.target.value)} aria-label="Details" />
        <div className="note-box">Your conversation will be included with your feedback to help improve Aquari. <a href="#" onClick={(e) => e.preventDefault()}>Learn more</a></div>
        <div className="modal-foot">
          <button className="btn pill" disabled={!reason} data-ready={!!reason} onClick={() => { addFeedback({ chatId, msgId, kind: "down", reason: reason!, details }); close(); toast("Thank you for your feedback!"); }}>Submit</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- report ----------
const REPORT = ["Violence & self-harm", "Sexual content", "Bullying & harassment", "Spam, fraud & deception", "Privacy violation", "Something else"];
export function ReportModal({ id }: { id: string }) {
  const [r, setR] = useState<string | null>(null);
  const close = () => closeModal(id);
  return (
    <Modal onClose={close} width={440} labelledBy="rp-title">
      <ModalHeader id="rp-title" title="Report conversation" onClose={close} />
      <div className="modal-body">
        <div role="radiogroup" className="radios">
          {REPORT.map((x) => (
            <label key={x} className="radio-row">
              <input type="radio" name="report" checked={r === x} onChange={() => setR(x)} />
              <span className="radio-dot" />
              {x}
            </label>
          ))}
        </div>
        <div className="modal-foot">
          <button className="btn pill" disabled={!r} data-ready={!!r} onClick={() => (close(), toast("Thanks for your report"))}>Submit</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- create project ----------
const COLORS = ["#0285ff", "#10a37f", "#ff8a00", "#e0449b", "#7a5af8", "#e02e2a"];
const ICONS = ["folder", "book-open", "lightbulb", "globe", "star", "pen-line"];
const CATS: [string, string, string][] = [["Investing", "star", "#10a37f"], ["Homework", "book-open", "#0285ff"], ["Writing", "pen-line", "#7a5af8"], ["Travel", "globe", "#ff8a00"]];
export function CreateProjectModal({ id }: { id: string }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState(ICONS[0]);
  const [cat, setCat] = useState<string | null>(null);
  const close = () => closeModal(id);
  const submit = () => {
    if (!name.trim()) return;
    const p = createProject({ name: name.trim(), color, icon });
    close();
    navigate(`/project/${p.id}`);
  };
  return (
    <Modal onClose={close} width={520} labelledBy="cp-title" className="project-modal">
      <ModalHeader id="cp-title" title="Create project" onClose={close} />
      <div className="modal-body">
        <div className="proj-name-row">
          <span className="proj-icon-pick" style={{ color }}><Icon name={icon} size={22} /></span>
          <input data-autofocus className="proj-name" placeholder="Copenhagen Trip" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} aria-label="Project name" />
        </div>
        <div className="pickers">
          <div className="swatches" role="group" aria-label="Colour">
            {COLORS.map((c) => <button key={c} className={"swatch" + (c === color ? " sel" : "")} style={{ background: c }} aria-label={`Colour ${c}`} onClick={() => setColor(c)} />)}
          </div>
          <div className="icon-picks" role="group" aria-label="Icon">
            {ICONS.map((i) => <button key={i} className={"icon-btn" + (i === icon ? " on" : "")} aria-label={`Icon ${i}`} onClick={() => setIcon(i)}><Icon name={i} size={18} /></button>)}
          </div>
        </div>
        <div className="chips">
          {CATS.map(([c, ic, col]) => (
            <button key={c} className={"chip" + (cat === c ? " sel" : "")} onClick={() => { setCat(cat === c ? null : c); setIcon(ic); setColor(col); }}>
              <Icon name={ic} size={16} /> {c}
            </button>
          ))}
        </div>
        <p className="muted small-note">Projects keep chats, files, and custom instructions in one place. Use them for ongoing work, or just to keep things tidy.</p>
        <div className="modal-foot">
          <button className="btn pill" disabled={!name.trim()} data-ready={!!name.trim()} onClick={submit}>Create project</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- shortcuts ----------
const SHORTCUTS: [string, string[]][] = [
  ["Open new chat", ["⇧", "⌘", "O"]],
  ["Focus chat input", ["⇧", "Esc"]],
  ["Copy last code block", ["⇧", "⌘", ";"]],
  ["Copy last response", ["⇧", "⌘", "C"]],
  ["Toggle sidebar", ["⇧", "⌘", "S"]],
  ["Delete chat", ["⇧", "⌘", "⌫"]],
  ["Search chats", ["⌘", "K"]],
  ["Show shortcuts", ["⌘", "/"]],
];
export function ShortcutsModal({ id }: { id: string }) {
  const close = () => closeModal(id);
  const map = (k: string) => (isMac ? k : k === "⌘" ? "Ctrl" : k === "⇧" ? "Shift" : k === "⌫" ? "Backspace" : k);
  return (
    <Modal onClose={close} width={520} labelledBy="ks-title">
      <ModalHeader id="ks-title" title="Keyboard shortcuts" onClose={close} />
      <div className="modal-body shortcuts">
        {SHORTCUTS.map(([label, keys]) => (
          <div className="sc-row" key={label}>
            <span>{label}</span>
            <span className="keys">{keys.map((k) => <kbd key={k}>{map(k)}</kbd>)}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ---------- GPT detail ----------
export function GptModal({ id, gptId }: { id: string; gptId: string }) {
  const g = getGpt(gptId);
  const close = () => closeModal(id);
  if (!g) return null;
  return (
    <Modal onClose={close} width={560} radius={24} labelledBy="gd-title" className="gpt-modal">
      <button className="icon-btn gpt-close" aria-label="Close" onClick={close}><Icon name="x" size={20} /></button>
      <div className="gpt-detail">
        <img src={g.icon} alt="" width={96} height={96} />
        <h2 id="gd-title">{g.name}</h2>
        <div className="by">By {g.creator}</div>
        <p>{g.desc}</p>
        <div className="gpt-stats">
          <div><strong>4.6 ★</strong><span>(12K+)</span></div>
          <div><strong>{g.rank || "#2 in Productivity"}</strong><span>&nbsp;</span></div>
          <div><strong>{g.conversations || "1M+"}</strong><span>Conversations</span></div>
        </div>
        <div className="starter-chips">
          {g.starters.map((s) => <span key={s} className="starter-chip">{s}</span>)}
        </div>
        <button className="btn black pill big" data-autofocus onClick={() => (close(), navigate(`/g/${g.id}`))}>Start Chat</button>
      </div>
    </Modal>
  );
}

// ---------- saved memories ----------
export function MemoriesModal({ id }: { id: string }) {
  const memories = useData((d) => d.memories);
  const [q, setQ] = useState("");
  const close = () => closeModal(id);
  const list = memories.filter((m) => m.text.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal onClose={close} width={560} labelledBy="mm-title">
      <ModalHeader id="mm-title" title="Saved memories" onClose={close} />
      <div className="modal-body">
        <div className="search-input"><Icon name="search" size={18} /><input placeholder="Search memories" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search memories" /></div>
        <div className="mem-list">
          {list.map((m) => (
            <div className="mem-row" key={m.id}>
              <span>{m.text}</span>
              <button className="icon-btn" aria-label="Delete memory" data-tooltip="Delete memory" onClick={() => openModal("confirm", { title: "Delete memory?", body: <p>"{m.text}" will no longer be used in your chats.</p>, confirm: "Delete", danger: true, onConfirm: () => (deleteMemory(m.id), toast("Memory deleted")) })}>
                <Icon name="trash-2" size={18} />
              </button>
            </div>
          ))}
          {list.length === 0 && <div className="empty-note">{memories.length ? "No matching memories." : "No saved memories yet."}</div>}
        </div>
      </div>
    </Modal>
  );
}

// ---------- archived + shared links ----------
export function ArchivedModal({ id }: { id: string }) {
  const chats = useData((d) => d.chats.filter((c) => c.archived && !c.temp));
  const close = () => closeModal(id);
  return (
    <Modal onClose={close} width={600} labelledBy="ar-title">
      <ModalHeader id="ar-title" title="Archived chats" onClose={close} />
      <div className="modal-body">
        {chats.length === 0 && <div className="empty-note">You have no archived conversations.</div>}
        {chats.map((c) => (
          <div className="list-row" key={c.id}>
            <span className="lr-main"><span className="lr-title">{c.title}</span><span className="lr-sub">{longDate(c.updatedAt)}</span></span>
            <button className="icon-btn" data-tooltip="Unarchive" aria-label="Unarchive" onClick={() => (archiveChat(c.id, false), toast("Chat unarchived", { tone: "dark" }))}><Icon name="archive" size={18} /></button>
            <button className="icon-btn" data-tooltip="Delete" aria-label="Delete" onClick={() => openModal("confirm", { title: "Delete chat?", body: <p>This will delete <strong>{c.title}</strong>.</p>, confirm: "Delete", danger: true, onConfirm: () => (deleteChat(c.id), toast("Chat deleted")) })}><Icon name="trash-2" size={18} /></button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function SharedLinksModal({ id }: { id: string }) {
  const chats = useData((d) => d.chats.filter((c) => c.sharedAt && !c.temp));
  const close = () => closeModal(id);
  return (
    <Modal onClose={close} width={600} labelledBy="sl-title">
      <ModalHeader id="sl-title" title="Shared links" onClose={close} />
      <div className="modal-body">
        {chats.length === 0 && <div className="empty-note">You haven't shared any chats yet.</div>}
        {chats.map((c) => (
          <div className="list-row" key={c.id}>
            <span className="lr-main"><span className="lr-title">{c.title}</span><span className="lr-sub">Shared {longDate(c.sharedAt!)}</span></span>
            <button className="icon-btn" data-tooltip="Copy link" aria-label="Copy link" onClick={() => (copyText(sharedUrl(c.id)), toast("Link copied!"))}><Icon name="link" size={18} /></button>
            <button className="icon-btn" data-tooltip="Delete link" aria-label="Delete link" onClick={() => (patchChat(c.id, { sharedAt: null }), toast("Link deleted", { tone: "dark" }))}><Icon name="trash-2" size={18} /></button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export { ConfirmModal };
