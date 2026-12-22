import { useMemo, useState } from "react";
import { Icon } from "../lib/icons";
import { useData } from "../lib/data";
import { openLightbox } from "../lib/ui";
import { startChat } from "../lib/actions";
import { LazyImg } from "../components/Markdown";

export function Library() {
  const messages = useData((d) => d.messages);
  const chats = useData((d) => d.chats);
  const [text, setText] = useState("");
  const items = useMemo(() => {
    const own: { id: string; url: string; prompt: string; chatId?: string; ts: number }[] = [];
    const temp = new Set(chats.filter((c) => c.temp).map((c) => c.id));
    for (const c of chats) {
      if (temp.has(c.id)) continue;
      for (const m of messages[c.id] || []) if (m.generated?.status === "done" && m.generated.url) own.push({ id: m.id, url: m.generated.url, prompt: m.generated.prompt, chatId: c.id, ts: m.createdAt });
    }
    own.sort((a, b) => b.ts - a.ts);
    return own;
  }, [messages, chats]);

  const go = () => text.trim() && startChat({ text: text.trim(), tools: ["image"] });
  const lb = items.map((i) => ({ url: i.url, prompt: i.prompt, chatId: i.chatId }));

  return (
    <div className="page library">
      <div className="page-col wide">
        <h1 className="page-title">Library</h1>
        <div className="lib-bar">
          <Icon name="image-plus" size={22} />
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="Describe a new image" aria-label="Describe a new image" />
          <button className="icon-btn" aria-label="Dictate" data-tooltip="Dictate"><Icon name="mic" size={20} /></button>
          <button className="send-btn" aria-label="Send prompt" disabled={!text.trim()} onClick={go}><Icon name="arrow-up" size={20} stroke={2.2} /></button>
        </div>
        <h2 className="lib-sub">My images</h2>
        {items.length === 0 ? (
          <div className="lib-empty">
            <Icon name="images" size={36} stroke={1.4} />
            <h3>No images yet</h3>
            <p>Images you create in chats will show up here.</p>
            <button className="btn black pill" onClick={() => document.querySelector<HTMLInputElement>(".lib-bar input")?.focus()}>Create an image</button>
          </div>
        ) : (
          <div className="lib-grid">
            {items.map((it, i) => (
              <button key={it.id} className="lib-tile" onClick={() => openLightbox(lb, i)} aria-label={it.prompt}>
                <LazyImg src={it.url} alt={it.prompt} />
                <span className="lib-hover"><span>{it.prompt}</span></span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
