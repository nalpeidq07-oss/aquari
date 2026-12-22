import { useState } from "react";
import { Icon } from "../lib/icons";
import { useData } from "../lib/data";
import { Composer } from "../components/Composer";
import { startChat } from "../lib/actions";
import { navigate } from "../lib/router";
import { shortDate } from "../lib/time";
import { stripMarkdown } from "../lib/markdown";
import { FileTypeSquare } from "../components/Composer";
import { fmtSize } from "../lib/time";

export function ProjectPage({ projectId }: { projectId: string }) {
  const project = useData((d) => d.projects.find((p) => p.id === projectId));
  const chats = useData((d) => d.chats);
  const messages = useData((d) => d.messages);
  const ready = useData((d) => d.ready);
  const [tab, setTab] = useState<"Chats" | "Sources">("Chats");
  if (!project) return <div className="page"><div className="page-col">{ready && <div className="empty-note big">Project not found.</div>}</div></div>;
  const list = chats.filter((c) => c.projectId === projectId && !c.archived && !c.temp).sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <div className="page project">
      <div className="page-col">
        <div className="proj-title">
          <Icon name={project.icon || "folder"} size={28} style={{ color: project.color }} />
          <h1>{project.name}</h1>
        </div>
        <div className="proj-composer">
          <Composer onSend={(o) => startChat({ ...o, projectId })} placeholder={`New chat in ${project.name}`} menuPlacement="bottom-start" />
        </div>
        <div className="proj-tabs" role="tablist">
          {(["Chats", "Sources"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "sel" : ""} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        {tab === "Chats" ? (
          list.length === 0 ? (
            <div className="empty-note big">No chats in this project yet</div>
          ) : (
            <div className="proj-chats">
              {list.map((c) => {
                const snip = stripMarkdown((messages[c.id] || []).find((m) => m.role === "assistant")?.content || "").slice(0, 140);
                return (
                  <button key={c.id} className="proj-chat" onClick={() => navigate(`/c/${c.id}`)}>
                    <span className="pc-main"><span className="pc-title">{c.title}</span><span className="pc-snip">{snip}</span></span>
                    <span className="pc-date">{shortDate(c.updatedAt)}</span>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="proj-chats">
            {project.sources.length === 0 && <div className="empty-note big">No sources yet</div>}
            {project.sources.map((s) => (
              <div key={s.id} className="proj-source">
                <FileTypeSquare kind={s.kind} />
                <span className="pc-main"><span className="pc-title">{s.name}</span><span className="pc-snip">{s.kind === "pdf" ? "PDF" : s.kind === "sheet" ? "Spreadsheet" : "Document"} · {fmtSize(s.size)}</span></span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
