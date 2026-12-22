import { ThinkingButton } from "./ModelPicker";
import { matchRoute, useLocation } from "../lib/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../lib/icons";
import { MenuDivider, MenuItem, Popover } from "./ui";
import { toast, ui } from "../lib/ui";
import { useStore } from "../lib/store";
import { ACCEPT, kindLabel, processFile } from "../lib/files";
import { fmtSize } from "../lib/time";
import { transcribe } from "../lib/ai";
import type { Attachment } from "../lib/data";

export const TOOLS: Record<string, { label: string; icon: string; placeholder: string; menu: string }> = {
  image: { label: "Image", icon: "image-plus", placeholder: "Describe or edit an image", menu: "Create image" },
  thinking: { label: "Thinking", icon: "lightbulb", placeholder: "Ask anything", menu: "Thinking" },
  research: { label: "Research", icon: "telescope", placeholder: "Get a detailed report", menu: "Deep research" },
  search: { label: "Search", icon: "globe", placeholder: "Search the web", menu: "Web search" },
  shopping: { label: "Shopping", icon: "shopping-bag", placeholder: "Find the best products", menu: "Shopping research" },
  study: { label: "Study", icon: "book-open", placeholder: "Ask anything", menu: "Study and learn" },
  agent: { label: "Agent", icon: "mouse-pointer-2", placeholder: "Ask anything", menu: "Agent mode" },
  canvas: { label: "Canvas", icon: "pen-line", placeholder: "Ask anything", menu: "Canvas" },
};

export function FileTypeSquare({ kind }: { kind: Attachment["kind"] }) {
  return (
    <span className={"file-sq " + (kind === "pdf" ? "pdf" : "")}>
      <Icon name={kind === "sheet" ? "file-spreadsheet" : "file-text"} size={22} stroke={1.8} />
    </span>
  );
}

export function AttachmentChip({ a, onRemove }: { a: Attachment; onRemove?: () => void }) {
  const uploading = a.progress != null && a.progress < 1;
  if (a.kind === "image")
    return (
      <div className="att-thumb">
        {a.url ? <img src={a.url} alt={a.name} /> : <div className="att-ph" />}
        {uploading && <Ring p={a.progress!} />}
        {onRemove && <button className="att-x" aria-label={`Remove ${a.name}`} onClick={onRemove}><Icon name="x" size={12} stroke={2.4} /></button>}
      </div>
    );
  return (
    <div className="att-chip">
      <FileTypeSquare kind={a.kind} />
      <div className="att-meta">
        <span className="att-name">{a.name}</span>
        <span className="att-type">{kindLabel(a.kind)}{a.size ? ` · ${fmtSize(a.size)}` : ""}</span>
      </div>
      {uploading && <Ring p={a.progress!} small />}
      {onRemove && <button className="att-x" aria-label={`Remove ${a.name}`} onClick={onRemove}><Icon name="x" size={12} stroke={2.4} /></button>}
    </div>
  );
}

function Ring({ p, small }: { p: number; small?: boolean }) {
  const r = 11, c = 2 * Math.PI * r;
  return (
    <span className={"ring" + (small ? " small" : "")}>
      <svg width="28" height="28" viewBox="0 0 28 28">
        <circle cx="14" cy="14" r={r} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="3" />
        <circle cx="14" cy="14" r={r} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.08, p))} strokeLinecap="round" transform="rotate(-90 14 14)" />
      </svg>
    </span>
  );
}

// ---------- dictation ----------
function useDictation(onText: (t: string) => void) {
  const [state, setState] = useState<"idle" | "rec" | "busy">("idle");
  const [bars, setBars] = useState<number[]>(() => Array(40).fill(0.08));
  const [secs, setSecs] = useState(0);
  const ref = useRef<any>({});

  const cleanup = () => {
    const r = ref.current;
    clearInterval(r.timer);
    cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t: MediaStreamTrack) => t.stop());
    r.ctx?.close?.().catch?.(() => {});
    try { r.sr?.abort?.(); } catch {}
    ref.current = {};
  };
  useEffect(() => cleanup, []);

  const start = async () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    if (!canRecord && !SR) return toast("Dictation isn't supported in this browser.", { tone: "dark" });
    const r: any = (ref.current = { chunks: [], transcript: "" });
    try {
      if (canRecord) {
        r.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        r.rec = new MediaRecorder(r.stream);
        r.rec.ondataavailable = (e: BlobEvent) => e.data.size && r.chunks.push(e.data);
        r.rec.start();
        const ctx = new AudioContext();
        const an = ctx.createAnalyser();
        an.fftSize = 128;
        ctx.createMediaStreamSource(r.stream).connect(an);
        r.ctx = ctx;
        const buf = new Uint8Array(an.frequencyBinCount);
        let last = 0;
        const loop = (t: number) => {
          r.raf = requestAnimationFrame(loop);
          if (t - last < 60) return;
          last = t;
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += Math.abs(v - 128);
          const level = Math.min(1, (sum / buf.length / 128) * 5);
          setBars((b) => [...b.slice(1), Math.max(0.08, level)]);
        };
        r.raf = requestAnimationFrame(loop);
      }
      if (SR) {
        // Browser recognition runs alongside as a fallback transcript.
        const sr = new SR();
        sr.continuous = true;
        sr.interimResults = false;
        sr.lang = navigator.language;
        sr.onresult = (e: any) => {
          for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) r.transcript += e.results[i][0].transcript + " ";
        };
        sr.onerror = () => {};
        try { sr.start(); r.sr = sr; } catch {}
      }
      if (!canRecord) {
        let k = 0;
        r.raf = setInterval?.(() => setBars((b) => [...b.slice(1), 0.15 + Math.abs(Math.sin(k++ / 2)) * 0.5]), 80);
      }
      setSecs(0);
      r.timer = setInterval(() => setSecs((s) => s + 1), 1000);
      setState("rec");
    } catch {
      cleanup();
      toast("Microphone access was blocked.", { tone: "dark" });
    }
  };

  const cancel = () => {
    const r = ref.current;
    try { r.rec?.state !== "inactive" && r.rec?.stop(); } catch {}
    cleanup();
    setState("idle");
  };

  const accept = async () => {
    const r = ref.current;
    setState("busy");
    const blob: Blob | null = await new Promise((res) => {
      if (!r.rec || r.rec.state === "inactive") return res(null);
      r.rec.onstop = () => res(new Blob(r.chunks, { type: r.rec.mimeType || "audio/webm" }));
      r.rec.stop();
    });
    try { r.sr?.stop?.(); } catch {}
    await new Promise((x) => setTimeout(x, 350)); // let the browser recogniser deliver its final result
    const fallback = (r.transcript || "").trim();
    let text = "";
    if (blob && blob.size > 800) {
      try { text = await transcribe(blob); } catch { text = ""; }
    }
    cleanup();
    text = text || fallback;
    if (text) onText(text);
    else toast("Couldn't hear anything. Try again.", { tone: "dark" });
    setState("idle");
  };

  return { state, bars, secs, start, cancel, accept };
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// ---------- composer ----------
export interface ComposerProps {
  onSend: (o: { text: string; attachments: Attachment[]; tools: string[] }) => void;
  onStop?: () => void;
  streaming?: boolean;
  placeholder?: string;
  menuPlacement?: "bottom-start" | "top-start";
  initialTool?: string | null;
  autoFocus?: boolean;
  extraClass?: string;
  disabled?: boolean;
  big?: boolean;
}

export function Composer({ onSend, onStop, streaming, placeholder, menuPlacement = "top-start", initialTool, autoFocus, extraClass = "", disabled }: ComposerProps) {
  const route = matchRoute(useLocation().pathname);
  const chatId = route.name === "chat" ? route.chatId : null;
  const [text, setText] = useState("");
  const [atts, setAtts] = useState<Attachment[]>([]);
  const [tool, setTool] = useState<string | null>(initialTool || null);
  const [plus, setPlus] = useState(false);
  const plusBtn = useRef<HTMLButtonElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const temp = useStore(ui, (s) => s.temp);
  const dict = useDictation((t) => {
    setText((x) => (x ? x.replace(/\s+$/, "") + " " : "") + t);
    setTimeout(() => ta.current?.focus(), 0);
  });

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, innerHeight * 0.4) + "px";
  }, [text]);
  useEffect(() => {
    if (autoFocus) ta.current?.focus();
  }, [autoFocus]);

  const uploading = atts.some((a) => a.progress != null && a.progress < 1);
  const hasInput = text.trim().length > 0 || atts.length > 0;

  const addFiles = useCallback(async (files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      const tmp = "tmp" + Math.random().toString(36).slice(2);
      setAtts((a) => [...a, { id: tmp, name: f.name, kind: f.type.startsWith("image/") ? "image" : /\.pdf$/i.test(f.name) ? "pdf" : /\.docx$/i.test(f.name) ? "doc" : /\.csv$/i.test(f.name) ? "sheet" : "text", size: f.size, progress: 0.05 }]);
      processFile(f, (p) => setAtts((a) => a.map((x) => (x.id === tmp ? { ...x, ...p } : x))))
        .then((att) => setAtts((a) => a.map((x) => (x.id === tmp ? att : x))))
        .catch(() => (setAtts((a) => a.filter((x) => x.id !== tmp)), toast("Couldn't read that file.", { tone: "dark" })));
    }
  }, []);

  const send = () => {
    if (streaming || disabled || !hasInput || uploading) return;
    onSend({ text: text.trim(), attachments: atts, tools: tool ? [tool] : [] });
    setText("");
    setAtts([]);
    setTool(null);
  };

  const ph = placeholder || (tool && tool !== "study" && tool !== "agent" && tool !== "canvas" ? TOOLS[tool].placeholder : "Message Aquari…");
  const pill = tool ? TOOLS[tool] : null;

  return (
    <div className="composer-wrap">
    <div className="think-row"><ThinkingButton chatId={chatId} /></div>
    <div className={"composer " + extraClass + (temp ? " temp" : "")} onPaste={(e) => { const f = Array.from(e.clipboardData.files || []); if (f.length) (e.preventDefault(), addFiles(f)); }}>
      {atts.length > 0 && (
        <div className="att-row">
          {atts.map((a) => <AttachmentChip key={a.id} a={a} onRemove={() => setAtts((x) => x.filter((y) => y.id !== a.id))} />)}
        </div>
      )}
      {dict.state === "idle" ? (
        <div className="composer-row">
          <button ref={plusBtn} className="icon-btn round" data-tooltip="Add files and more" aria-label="Add files and more" onClick={() => setPlus(!plus)}>
            <Icon name="plus" size={20} />
          </button>
          {pill && (
            <button className="tool-pill" onClick={() => setTool(null)} aria-label={`Remove ${pill.label}`}>
              <Icon name={pill.icon} size={16} className="p-ico" />
              <Icon name="x" size={16} className="p-x" />
              {pill.label}
            </button>
          )}
          <textarea
            ref={ta}
            rows={1}
            value={text}
            placeholder={ph}
            aria-label="Message Aquari"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button className="icon-btn" data-tooltip="Dictate" aria-label="Dictate" onClick={dict.start}>
            <Icon name="mic" size={20} />
          </button>
          {streaming ? (
            <button className="send-btn" data-tooltip="Stop streaming" aria-label="Stop streaming" onClick={onStop}>
              <span className="stop-sq" />
            </button>
          ) : (
            <button className="send-btn" data-tooltip="Send prompt" aria-label="Send prompt" disabled={!hasInput || uploading || disabled} onClick={send}>
              <Icon name="arrow-up" size={21} stroke={2.1} />
            </button>
          )}
        </div>
      ) : (
        <div className="composer-row dictating">
          <button className="icon-btn round" aria-label="Cancel dictation" data-tooltip="Cancel" onClick={dict.cancel}><Icon name="x" size={20} /></button>
          <div className="wave" aria-label="Recording">
            {dict.bars.map((b, i) => <i key={i} style={{ height: `${Math.round(b * 100)}%` }} />)}
          </div>
          <span className="rec-time">{dict.state === "busy" ? "Transcribing…" : fmtTime(dict.secs)}</span>
          <button className="send-btn" aria-label="Insert transcript" data-tooltip="Insert transcript" disabled={dict.state === "busy"} onClick={dict.accept}>
            <Icon name="check" size={20} stroke={2.2} />
          </button>
        </div>
      )}
      <input ref={file} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
      {plus && (
        <Popover anchor={plusBtn.current} onClose={() => setPlus(false)} placement={menuPlacement} width={240} gap={10}>
          <MenuItem icon="paperclip" label="Add photos & files" onClick={() => (setPlus(false), file.current?.click())} />
          <MenuItem icon="audio-lines" label="Voice mode" onClick={() => (setPlus(false), ui.set({ voice: true }))} />
          <MenuDivider />
          {(["image", "research", "search", "shopping"] as const).map((k) => (
            <MenuItem key={k} icon={TOOLS[k].icon} label={TOOLS[k].menu} onClick={() => (setPlus(false), setTool(k), ta.current?.focus())} />
          ))}
          <MenuItem
            icon="ellipsis"
            label="More"
            sub={(close) => (
              <>
                {(["study", "agent", "canvas"] as const).map((k) => (
                  <MenuItem key={k} icon={TOOLS[k].icon} label={TOOLS[k].menu} onClick={() => (close(), setPlus(false), setTool(k), ta.current?.focus())} />
                ))}
              </>
            )}
          />
        </Popover>
      )}
    </div>
    </div>
  );
}

export function ComposerFooter() {
  const temp = useStore(ui, (s) => s.temp);
  return <div className="composer-footer">{temp ? "For safety, we may keep a copy of this chat for up to 30 days." : "Aquari can make mistakes. Check important info."}</div>;
}
