import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../lib/icons";
import { toast, ui } from "../lib/ui";
import { useStore } from "../lib/store";
import { copyText } from "./Markdown";
import { navigate } from "../lib/router";
import { currentChatId, startChat } from "../lib/actions";
import { getMessages, useData } from "../lib/data";
import { sendMessage } from "../lib/chat";

export function Lightbox() {
  const lb = useStore(ui, (s) => s.lightbox);
  const [i, setI] = useState(0);
  useEffect(() => setI(lb?.index || 0), [lb]);
  useEffect(() => {
    if (!lb) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") (e.stopPropagation(), ui.set({ lightbox: null }));
      if (e.key === "ArrowRight") setI((x) => Math.min(lb.items.length - 1, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [lb]);
  if (!lb) return null;
  const it = lb.items[i];
  const close = () => ui.set({ lightbox: null });
  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image viewer" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <button className="icon-btn lb-close" aria-label="Close" onClick={close}><Icon name="x" size={22} /></button>
      {lb.items.length > 1 && i > 0 && <button className="lb-nav prev" aria-label="Previous image" onClick={() => setI(i - 1)}><Icon name="chevron-left" size={26} /></button>}
      {lb.items.length > 1 && i < lb.items.length - 1 && <button className="lb-nav next" aria-label="Next image" onClick={() => setI(i + 1)}><Icon name="chevron-right" size={26} /></button>}
      <div className="lb-stage" onMouseDown={(e) => e.target === e.currentTarget && close()}>
        <img src={it.url} alt={it.prompt || ""} />
      </div>
      <div className="lb-bar">
        {it.prompt && <p>{it.prompt}</p>}
        <div className="lb-actions">
          <a className="btn pill white" href={it.url} download={`image-${i + 1}.${it.url.includes("svg") ? "svg" : "png"}`}><Icon name="download" size={16} /> Download</a>
          {it.prompt && <button className="btn pill white" onClick={() => (copyText(it.prompt!), toast("Copied", { tone: "dark", ms: 1500 }))}><Icon name="copy" size={16} /> Copy prompt</button>}
          {it.chatId && <button className="btn pill white" onClick={() => (close(), navigate(`/c/${it.chatId}`))}><Icon name="message-circle" size={16} /> Go to chat</button>}
        </div>
      </div>
      {lb.items.length > 1 && <div className="lb-count">{i + 1} / {lb.items.length}</div>}
    </div>,
    document.body,
  );
}

// ---------- voice mode ----------
export function VoiceMode() {
  const open = useStore(ui, (s) => s.voice);
  const voiceName = useData((d) => d.settings.voice);
  const [status, setStatus] = useState<"listening" | "thinking" | "speaking">("listening");
  const [micOn, setMicOn] = useState(true);
  const [level, setLevel] = useState(0);
  const refs = useRef<any>({ alive: false });

  useEffect(() => {
    if (!open) return;
    const r = (refs.current = { alive: true, micOn: true, sr: null as any, stream: null as MediaStream | null, ctx: null as AudioContext | null, raf: 0 });
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) toast("Voice mode needs speech recognition, which this browser doesn't support.", { tone: "dark" });

    // microphone level drives the orb size
    navigator.mediaDevices?.getUserMedia?.({ audio: true }).then((stream) => {
      if (!r.alive) return stream.getTracks().forEach((t) => t.stop());
      r.stream = stream;
      const ctx = new AudioContext();
      r.ctx = ctx;
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const loop = () => {
        r.raf = requestAnimationFrame(loop);
        an.getByteTimeDomainData(buf);
        let s = 0;
        for (const v of buf) s += Math.abs(v - 128);
        setLevel(Math.min(1, (s / buf.length / 128) * 6));
      };
      loop();
    }).catch(() => {});

    const listen = () => {
      if (!r.alive || !r.micOn || !SR) return;
      const sr = new SR();
      r.sr = sr;
      sr.lang = navigator.language;
      sr.interimResults = false;
      sr.continuous = false;
      sr.onresult = async (e: any) => {
        const text = Array.from(e.results).map((x: any) => x[0].transcript).join(" ").trim();
        if (!text) return;
        setStatus("thinking");
        let id = currentChatId();
        if (id) await sendMessage(id, { text });
        else id = await startChat({ text });
        if (!r.alive) return;
        const last = [...getMessages(id!)].reverse().find((m) => m.role === "assistant" && m.content);
        if (last && window.speechSynthesis) {
          setStatus("speaking");
          const u = new SpeechSynthesisUtterance(last.content.replace(/```[\s\S]*?```/g, " ").replace(/[#*_`>|]/g, " ").slice(0, 1800));
          const v = speechSynthesis.getVoices().find((x) => x.name.toLowerCase().includes(voiceName.toLowerCase()));
          if (v) u.voice = v;
          u.onend = u.onerror = () => { setStatus("listening"); listen(); };
          speechSynthesis.speak(u);
        } else (setStatus("listening"), listen());
      };
      sr.onend = () => { if (r.alive && r.micOn && ui.get().voice && status === "listening") setTimeout(() => !r.busy && listen(), 400); };
      sr.onerror = () => {};
      try { sr.start(); } catch {}
    };
    refs.current.listen = listen;
    listen();
    return () => {
      r.alive = false;
      cancelAnimationFrame(r.raf);
      r.stream?.getTracks().forEach((t: MediaStreamTrack) => t.stop());
      r.ctx?.close().catch(() => {});
      try { r.sr?.abort(); } catch {}
      window.speechSynthesis?.cancel();
      setStatus("listening");
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && ui.set({ voice: false });
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  if (!open) return null;
  const toggleMic = () => {
    const r = refs.current;
    r.micOn = !r.micOn;
    setMicOn(r.micOn);
    if (r.micOn) r.listen?.();
    else try { r.sr?.abort(); } catch {}
  };
  return createPortal(
    <div className="voice" role="dialog" aria-modal="true" aria-label="Voice mode">
      <div className="orb-wrap">
        <div className={"orb " + status} style={{ ["--lvl" as any]: micOn ? level : 0 }}>
          <i /><i /><i />
        </div>
      </div>
      <div className="voice-status" aria-live="polite">{status === "listening" ? (micOn ? "Listening…" : "Mic is off") : status === "speaking" ? "Speaking…" : "Thinking…"}</div>
      <div className="voice-btns">
        <button className="voice-btn" aria-label={micOn ? "Turn microphone off" : "Turn microphone on"} aria-pressed={!micOn} onClick={toggleMic}><Icon name={micOn ? "mic" : "mic-off"} size={24} /></button>
        <button className="voice-btn" aria-label="Close voice mode" onClick={() => ui.set({ voice: false })}><Icon name="x" size={24} /></button>
      </div>
    </div>,
    document.body,
  );
}
