import { CompanyLogo } from "./ModelPicker";
import { EFFORT_LABEL, catalog, getModel } from "../lib/models";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../lib/icons";
import { Markdown, copyText } from "./Markdown";
import { AttachmentChip, Composer, ComposerFooter } from "./Composer";
import { MenuItem, Popover, useIsMobile } from "./ui";
import { addFeedback, patchMessage, useData, type Message } from "../lib/data";
import { editMessage, regenerate, retryAssistant, sendMessage, stopStream, switchAssistantVersion, switchUserVersion } from "../lib/chat";
import { openLightbox, openModal, toast, ui } from "../lib/ui";
import { useStore } from "../lib/store";
import { stamp } from "../lib/time";
import { branch } from "../lib/actions";
import { navigate } from "../lib/router";
import { KeyErrorCard, LimitCard } from "./Providers";
import { companyOfId, prettyModel, providerName } from "../lib/providers";

// ---------- small pieces ----------
function IconBtn({ icon, tip, onClick, on, fill, label }: { icon: string; tip: string; onClick: () => void; on?: boolean; fill?: boolean; label?: string }) {
  return (
    <button className={"act-btn" + (on ? " on" : "")} data-tooltip={tip} aria-label={label || tip} onClick={onClick}>
      <Icon name={icon} size={18} fill={on && fill} stroke={on && fill ? 1.4 : 1.75} />
    </button>
  );
}

function VersionSwitch({ idx, total, onPrev, onNext }: { idx: number; total: number; onPrev: () => void; onNext: () => void }) {
  if (total < 2) return null;
  return (
    <span className="ver-switch">
      <button aria-label="Previous response" disabled={idx === 0} onClick={onPrev}><Icon name="chevron-left" size={16} /></button>
      <span>{idx + 1}/{total}</span>
      <button aria-label="Next response" disabled={idx === total - 1} onClick={onNext}><Icon name="chevron-right" size={16} /></button>
    </span>
  );
}

function speak(text: string, voiceName: string, onEnd: () => void) {
  const synth = window.speechSynthesis;
  if (!synth) return toast("Read aloud isn't supported in this browser.", { tone: "dark" });
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/```[\s\S]*?```/g, " code block. ").replace(/[#*_`>|]/g, " "));
  const voices = synth.getVoices();
  const v = voices.find((x) => x.name.toLowerCase().includes(voiceName.toLowerCase())) || voices.find((x) => x.lang.startsWith(navigator.language.slice(0, 2)));
  if (v) u.voice = v;
  u.onend = onEnd;
  u.onerror = onEnd;
  synth.speak(u);
}

function AssistantByline({ m }: { m: Message }) {
  useStore(catalog, (s) => s.models);
  const chatModel = useData((d) => d.chats.find((c) => c.id === m.chatId)?.model);
  const model = getModel(m.model || chatModel);
  return (
    <div className="byline">
      <CompanyLogo company={m.generated ? "openai" : m.via ? companyOfId(m.via.model) : model.company} size={24} />
      <b>Aquari</b>
      <span>{m.generated ? "Image" : m.via ? `${prettyModel(m.via.model)} · via ${providerName(m.via.provider)}` : model.name}</span>
    </div>
  );
}

// ---------- thinking ----------
function ThinkingBlock({ m, live }: { m: Message; live: boolean }) {
  const [open, setOpen] = useState(false);
  if (live)
    return (
      <div className="thinking live">
        <div className="shimmer-text">Thinking</div>
        {m.reasoning && <div className="reasoning-body"><Markdown text={m.reasoning} /></div>}
      </div>
    );
  if (!m.reasoning && !m.thoughtSeconds) return null;
  const level = m.effort && m.effort !== "auto" ? ` · ${EFFORT_LABEL[m.effort]} effort` : "";
  return (
    <div className="thinking">
      <button className="thought-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        Thought for {m.thoughtSeconds || 1}s{level}
        <Icon name="chevron-right" size={16} className={open ? "rot" : ""} />
      </button>
      {open && <div className="reasoning-body border">{m.reasoning ? <Markdown text={m.reasoning} /> : "This model didn’t share its reasoning text."}</div>}
    </div>
  );
}

// ---------- generated image ----------
function ImageCard({ m }: { m: Message }) {
  const g = m.generated!;
  const [loaded, setLoaded] = useState(false);
  if (g.status === "creating")
    return (
      <div className="gen-card">
        <div className="gen-label shimmer-text">Creating image</div>
        <div className="gen-ph" style={{ aspectRatio: g.wide ? "3/2" : "1/1" }} />
      </div>
    );
  if (g.status === "error" || !g.url) return null;
  return (
    <div className="gen-card">
      <div className="gen-label">Image created</div>
      <div className="gen-img-wrap" style={{ aspectRatio: g.wide ? "3/2" : "1/1" }}>
        <img className={"gen-img" + (loaded ? " loaded" : "")} src={g.url} alt={g.prompt} onLoad={() => setLoaded(true)} onClick={() => openLightbox([{ url: g.url!, prompt: g.prompt, chatId: m.chatId }])} />
        <div className="gen-tools">
          <a className="gen-btn" href={g.url} download={`image-${m.id}.${g.url.startsWith("data:image/svg") || g.url.endsWith(".svg") ? "svg" : "png"}`} data-tooltip="Download" aria-label="Download"><Icon name="download" size={16} /></a>
          <button className="gen-btn" data-tooltip="Copy" aria-label="Copy image" onClick={async () => {
            try {
              const b = await (await fetch(g.url!)).blob();
              await navigator.clipboard.write([new ClipboardItem({ [b.type === "image/svg+xml" ? "text/plain" : b.type]: b.type === "image/svg+xml" ? new Blob([g.prompt], { type: "text/plain" }) : b })]);
              toast("Copied", { tone: "dark", ms: 1500 });
            } catch { copyText(g.prompt); toast("Copied prompt", { tone: "dark", ms: 1500 }); }
          }}><Icon name="copy" size={16} /></button>
        </div>
      </div>
    </div>
  );
}

// ---------- assistant ----------
const AssistantMessage = memo(function AssistantMessage({ m, last, phase, streaming, chatTemp }: { m: Message; last: boolean; phase?: string; streaming: boolean; chatTemp?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [more, setMore] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const voice = useData((d) => d.settings.voice);
  const v = m.versions?.length || 0;
  const vi = m.versionIndex ?? 0;
  const thinkingLive = streaming && phase === "thinking";
  const showDot = streaming && !thinkingLive && !m.content && !m.generated && !m.reasoning;
  const showActions = !streaming && !(m.generated?.status === "creating");

  const thumbUp = () => {
    const on = m.feedback === "up";
    patchMessage(m.chatId, m.id, { feedback: on ? null : "up" });
    if (!on) addFeedback({ chatId: m.chatId, msgId: m.id, kind: "up" });
  };
  const thumbDown = () => {
    if (m.feedback === "down") return patchMessage(m.chatId, m.id, { feedback: null });
    patchMessage(m.chatId, m.id, { feedback: "down" });
    openModal("feedback", { chatId: m.chatId, msgId: m.id });
  };

  return (
    <div className={"msg assistant" + (last ? " last" : "")} data-msg-id={m.id}>
      <AssistantByline m={m} />
      {(m.reasoning || m.thoughtSeconds || thinkingLive) && <ThinkingBlock m={m} live={thinkingLive} />}
      {m.generated && <ImageCard m={m} />}
      {m.content && <Markdown text={m.content} streaming={streaming} />}
      {showDot && <span className="stream-dot" aria-label="Generating" />}
      {m.error && m.limit && <LimitCard m={m} />}
      {m.error && m.keyError && <KeyErrorCard m={m} />}
      {m.error && !m.limit && !m.keyError && (
        <div className="error-block" role="alert">
          <Icon name="info" size={18} />
          <span>{m.error.startsWith("Oop") ? m.error : "Something went wrong while generating the response."}</span>
          <button className="btn outline pill sm" onClick={() => retryAssistant(m.chatId, m.id)}>Retry</button>
          {!m.error.startsWith("Oop") && <details><summary>Details</summary>{m.error}</details>}
        </div>
      )}
      {showActions && !m.error && (
        <div className="actions">
          <VersionSwitch idx={vi} total={v} onPrev={() => switchAssistantVersion(m.chatId, m.id, vi - 1)} onNext={() => switchAssistantVersion(m.chatId, m.id, vi + 1)} />
          {m.content && (
            <button className="act-btn" data-tooltip={copied ? "Copied!" : "Copy"} aria-label="Copy" onClick={() => { copyText(m.content); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
              <Icon name={copied ? "check" : "copy"} size={18} />
            </button>
          )}
          <IconBtn icon="thumbs-up" tip="Good response" on={m.feedback === "up"} fill onClick={thumbUp} />
          <IconBtn icon="thumbs-down" tip="Bad response" on={m.feedback === "down"} fill onClick={thumbDown} />
          {!chatTemp && <IconBtn icon="upload" tip="Share" onClick={() => openModal("share", { chatId: m.chatId })} />}
          <IconBtn icon="refresh-cw" tip="Try again" onClick={() => regenerate(m.chatId, m.id)} />
          <button ref={moreBtn} className="act-btn" data-tooltip="More actions" aria-label="More actions" onClick={() => setMore(true)}>
            <Icon name="ellipsis" size={18} />
          </button>
          {more && (
            <Popover anchor={moreBtn.current} onClose={() => setMore(false)} placement="bottom-start" width={236}>
              <MenuItem icon={speaking ? "square" : "volume-2"} label={speaking ? "Stop" : "Read aloud"} onClick={() => {
                setMore(false);
                if (speaking) { window.speechSynthesis?.cancel(); setSpeaking(false); }
                else { setSpeaking(true); speak(m.content, voice, () => setSpeaking(false)); }
              }} />
              {!chatTemp && <MenuItem icon="git-branch" label="Branch in new chat" onClick={() => (setMore(false), branch(m.chatId, m.id))} />}
              <MenuItem disabled label={stamp(m.createdAt)} className="time-line" />
            </Popover>
          )}
        </div>
      )}
    </div>
  );
});

// ---------- user ----------
const UserMessage = memo(function UserMessage({ m, busy }: { m: Message; busy: boolean }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(m.content);
  const [copied, setCopied] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const v = m.versions?.length || 0;
  const vi = m.versionIndex ?? 0;
  const multi = m.content.includes("\n") || m.content.length > 70;
  useEffect(() => {
    if (editing && ta.current) {
      ta.current.style.height = "auto";
      ta.current.style.height = ta.current.scrollHeight + "px";
      ta.current.focus();
      ta.current.setSelectionRange(val.length, val.length);
    }
  }, [editing, val]);
  const imgs = (m.attachments || []).filter((a) => a.kind === "image");
  const files = (m.attachments || []).filter((a) => a.kind !== "image");

  if (editing)
    return (
      <div className="msg user editing" data-msg-id={m.id}>
        <div className="edit-box">
          <textarea ref={ta} value={val} aria-label="Edit message" onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }} />
          <div className="edit-actions">
            <button className="btn outline pill" onClick={() => (setEditing(false), setVal(m.content))}>Cancel</button>
            <button className="btn black pill" disabled={!val.trim()} onClick={() => { setEditing(false); editMessage(m.chatId, m.id, val.trim(), m.attachments); }}>Send</button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="msg user" data-msg-id={m.id}>
      {imgs.length > 0 && <div className="user-atts imgs">{imgs.map((a) => <button key={a.id} className="att-thumb big" onClick={() => openLightbox([{ url: a.url! }])}><img src={a.url} alt={a.name} /></button>)}</div>}
      {files.length > 0 && <div className="user-atts">{files.map((a) => <AttachmentChip key={a.id} a={a} />)}</div>}
      {m.content && <div className={"bubble" + (multi ? " multi" : "")}>{m.content}</div>}
      <div className="user-actions">
        <VersionSwitch idx={vi} total={v} onPrev={() => switchUserVersion(m.chatId, m.id, vi - 1)} onNext={() => switchUserVersion(m.chatId, m.id, vi + 1)} />
        <button className="act-btn" data-tooltip={copied ? "Copied!" : "Copy"} aria-label="Copy" onClick={() => { copyText(m.content); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          <Icon name={copied ? "check" : "copy"} size={18} />
        </button>
        <button className="act-btn" data-tooltip="Edit message" aria-label="Edit message" disabled={busy} onClick={() => (setVal(m.content), setEditing(true))}>
          <Icon name="pencil" size={18} />
        </button>
      </div>
    </div>
  );
});

// ---------- the conversation ----------
export function Conversation({ chatId }: { chatId: string }) {
  const ready = useData((d) => d.ready);
  const chat = useData((d) => d.chats.find((c) => c.id === chatId));
  const msgs = useData((d) => d.messages[chatId]);
  const stream = useStore(ui, (s) => s.streams[chatId]);
  const scroller = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const lastTop = useRef(0);
  const [down, setDown] = useState(false);
  const mobile = useIsMobile();
  const count = msgs?.length || 0;
  const prevCount = useRef(-1);
  const streaming = !!stream;

  useEffect(() => {
    if (ready && !chat) navigate("/", { replace: true });
  }, [ready, chat]);

  // jump to bottom when opening a chat; after sending, put the new user bubble near the top
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !msgs) return;
    if (prevCount.current === -1) {
      el.scrollTop = el.scrollHeight;
    } else if (count > prevCount.current) {
      const lastUser = [...el.querySelectorAll<HTMLElement>(".msg.user")].pop();
      if (lastUser && msgs[count - 1]?.role === "assistant" && msgs[count - 2]?.role === "user") {
        follow.current = true;
        el.scrollTop = lastUser.offsetTop - 16;
      }
    }
    prevCount.current = count;
  }, [count, chatId, !!msgs]);
  useEffect(() => { prevCount.current = -1; follow.current = true; }, [chatId]);

  const measure = () => {
    const el = scroller.current;
    if (!el) return;
    document.documentElement.dataset.scrolled = el.scrollTop > 4 ? "1" : "";
    const lastEl = el.querySelector<HTMLElement>(".msg:last-of-type");
    const cr = el.getBoundingClientRect();
    const bottom = lastEl ? lastEl.getBoundingClientRect().bottom : cr.bottom;
    setDown(bottom > cr.bottom + 60);
  };

  // follow the stream only while the user hasn't scrolled away
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (streaming && follow.current) {
      const lastEl = el.querySelector<HTMLElement>(".msg.assistant:last-of-type");
      if (lastEl) {
        const diff = lastEl.getBoundingClientRect().bottom - (el.getBoundingClientRect().bottom - 24);
        if (diff > 0) el.scrollTop += diff;
      }
    }
    measure();
  });

  const onScroll = () => {
    const el = scroller.current!;
    if (el.scrollTop < lastTop.current - 2) follow.current = false;
    lastTop.current = el.scrollTop;
    measure();
  };
  useEffect(() => () => { document.documentElement.dataset.scrolled = ""; }, []);

  if (!chat || !msgs)
    return <div className="conv"><div className="conv-scroll"><div className="col"><div className="skeleton-msg"><div className="skeleton" style={{ height: 40, width: "45%", marginLeft: "auto", borderRadius: 18 }} /><div className="skeleton" style={{ height: 14, width: "90%", marginTop: 32 }} /><div className="skeleton" style={{ height: 14, width: "80%", marginTop: 12 }} /><div className="skeleton" style={{ height: 14, width: "60%", marginTop: 12 }} /></div></div></div></div>;

  const lastAsst = [...msgs].reverse().find((m) => m.role === "assistant");

  return (
    <div className="conv">
      <div className="conv-scroll" ref={scroller} onScroll={onScroll} onWheel={(e) => e.deltaY < 0 && (follow.current = false)} onTouchMove={() => (follow.current = false)}>
        <div className="col">
          {msgs.map((m) =>
            m.role === "user" ? (
              <UserMessage key={m.id} m={m} busy={streaming} />
            ) : (
              <AssistantMessage key={m.id} m={m} last={m.id === lastAsst?.id} streaming={stream?.msgId === m.id} phase={stream?.msgId === m.id ? stream.phase : undefined} chatTemp={chat.temp} />
            ),
          )}
          <div className="spacer" style={{ height: streaming ? (mobile ? "40vh" : "55vh") : 24 }} />
        </div>
      </div>
      <div className="conv-bottom">
        {down && (
          <button className="scroll-down" aria-label="Scroll to bottom" onClick={() => { const el = scroller.current!; follow.current = true; el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }}>
            <Icon name="arrow-down" size={18} />
          </button>
        )}
        <div className="col composer-col">
          <Composer
            streaming={streaming}
            onStop={() => stopStream(chatId)}
            onSend={({ text, attachments, tools }) => sendMessage(chatId, { text, attachments, tools })}
            menuPlacement="top-start"
          />
          <ComposerFooter />
        </div>
      </div>
    </div>
  );
}
