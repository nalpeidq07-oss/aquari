import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../lib/icons";
import { Modal } from "../components/ui";
import { closeModal } from "../lib/ui";
import { useData } from "../lib/data";
import { stripMarkdown } from "../lib/markdown";
import { GROUP_ORDER, groupOf, type Group } from "../lib/time";
import { navigate } from "../lib/router";
import { goNewChat } from "../lib/actions";
import { renderInline } from "../components/Markdown";

interface Hit { id: string; title: string; snippet?: string; ts: number }

function snippetOf(text: string, q: string): string | undefined {
  const plain = stripMarkdown(text);
  const i = plain.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return undefined;
  const start = Math.max(0, i - 28);
  const s = (start > 0 ? "…" : "") + plain.slice(start, i) + "**" + plain.slice(i, i + q.length) + "**" + plain.slice(i + q.length, i + q.length + 70);
  return s;
}

export function SearchModal({ id }: { id: string }) {
  const chats = useData((d) => d.chats);
  const messages = useData((d) => d.messages);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const close = () => closeModal(id);

  const hits = useMemo<Hit[]>(() => {
    const vis = chats.filter((c) => !c.archived && !c.temp).sort((a, b) => b.updatedAt - a.updatedAt);
    const t = q.trim();
    if (!t) return vis.map((c) => ({ id: c.id, title: c.title, ts: c.updatedAt }));
    const out: Hit[] = [];
    for (const c of vis) {
      const inTitle = c.title.toLowerCase().includes(t.toLowerCase());
      let snippet: string | undefined;
      for (const m of messages[c.id] || []) {
        snippet = snippetOf(m.content, t);
        if (snippet) break;
      }
      if (inTitle || snippet) out.push({ id: c.id, title: c.title, snippet, ts: c.updatedAt });
    }
    return out;
  }, [q, chats, messages]);

  const groups = useMemo(() => {
    const map = new Map<Group, Hit[]>();
    for (const h of hits) {
      const g = groupOf(h.ts);
      map.set(g, [...(map.get(g) || []), h]);
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => [g, map.get(g)!] as const);
  }, [hits]);

  const flat = hits;
  const total = flat.length + 1; // + "New chat"
  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const open = (i: number) => {
    close();
    if (i === 0) return goNewChat();
    navigate(`/c/${flat[i - 1].id}`);
  };

  let idx = 0;
  return (
    <Modal onClose={close} width={680} className="search-modal">
      <div className="search-top" onKeyDown={(e) => {
        if (e.key === "ArrowDown") (e.preventDefault(), setSel((s) => (s + 1) % total));
        else if (e.key === "ArrowUp") (e.preventDefault(), setSel((s) => (s - 1 + total) % total));
        else if (e.key === "Enter") (e.preventDefault(), open(sel));
      }}>
        <input data-autofocus autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats..." aria-label="Search chats" />
        <button className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" size={20} /></button>
      </div>
      <div className="search-list" ref={listRef}>
        <button data-i={0} className={"search-row" + (sel === 0 ? " sel" : "")} onMouseMove={() => setSel(0)} onClick={() => open(0)}>
          <Icon name="square-pen" size={20} />
          <span className="search-title">New chat</span>
        </button>
        {q.trim() && flat.length === 0 && <div className="search-empty">No results</div>}
        {groups.map(([g, list]) => (
          <div key={g}>
            <div className="search-group">{g}</div>
            {list.map((h) => {
              const i = ++idx;
              return (
                <button key={h.id} data-i={i} className={"search-row" + (sel === i ? " sel" : "")} onMouseMove={() => setSel(i)} onClick={() => open(i)}>
                  <Icon name="message-circle" size={20} />
                  <span className="search-text">
                    <span className="search-title">{h.title}</span>
                    {h.snippet && <span className="search-snippet">{renderInline(h.snippet)}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </Modal>
  );
}
