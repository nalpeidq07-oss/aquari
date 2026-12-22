import { useEffect, useRef, useState } from "react";
import { CODEX_TASKS, type CodexTask } from "../data/catalog";
import { Dropdown } from "../components/ui";
import { Icon } from "../lib/icons";
import { startChat } from "../lib/actions";

interface Task extends CodexTask { working?: boolean }
let session: Task[] | null = null; // keep tasks while navigating inside the session

export function Codex() {
  const [tasks, setTasksState] = useState<Task[]>(() => session || CODEX_TASKS);
  const [text, setText] = useState("");
  const [tab, setTab] = useState("Tasks");
  const [repo, setRepo] = useState("riley-morgan/recipe-box");
  const [branch, setBranch] = useState("main");
  const [x, setX] = useState("1x");
  const timers = useRef<any[]>([]);
  const setTasks = (fn: (t: Task[]) => Task[]) => setTasksState((t) => (session = fn(t)));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    // resume any task that was mid-work when the page was left
    tasks.filter((t) => t.working).forEach((t) => finish(t.id));
  }, []);

  const finish = (id: string) => {
    timers.current.push(setTimeout(() => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, working: false, add: 12 + Math.floor(Math.random() * 90), del: Math.floor(Math.random() * 30) } : t))), 4000));
  };
  const code = () => {
    if (!text.trim()) return;
    const id = "t" + Date.now();
    setTasks((ts) => [{ id, title: text.trim(), date: "Today", repo, add: 0, del: 0, working: true }, ...ts]);
    setText("");
    setTab("Tasks");
    finish(id);
  };
  const ask = () => text.trim() && startChat({ text: text.trim() });

  return (
    <div className="page codex">
      <h1 className="codex-title">Codex</h1>
      <div className="page-col">
        <h2 className="codex-heading">What should we code next?</h2>
        <div className="codex-box">
          <textarea placeholder="Describe a task" value={text} onChange={(e) => setText(e.target.value)} rows={3} aria-label="Describe a task" onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) code(); }} />
          <div className="codex-bar">
            <div className="codex-chips">
              <Dropdown value={repo} options={["riley-morgan/recipe-box", "riley-morgan/portfolio", "riley-morgan/dotfiles"]} onChange={setRepo} width={260} />
              <Dropdown value={branch} options={["main", "develop", "feature/scaling"]} onChange={setBranch} width={180} />
              <Dropdown value={x} options={["1x", "2x", "4x"]} onChange={setX} width={110} />
            </div>
            <div className="codex-btns">
              <button className="btn outline pill" disabled={!text.trim()} onClick={ask}>Ask</button>
              <button className="btn black pill" disabled={!text.trim()} onClick={code}>Code</button>
            </div>
          </div>
        </div>
        <div className="codex-tabs" role="tablist">
          {["Tasks", "Code reviews", "Archive"].map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "sel" : ""} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        {tab === "Tasks" ? (
          <div className="task-list">
            {tasks.map((t) => (
              <div key={t.id} className="task-row">
                <Icon name={t.working ? "refresh-cw" : "git-pull-request"} size={18} className={t.working ? "spin" : ""} />
                <div className="task-main">
                  <span className="task-title">{t.title}</span>
                  <span className="task-sub">{t.working ? <span className="shimmer-text">Working on it…</span> : <>{t.date} · {t.repo}</>}</span>
                </div>
                {!t.working && <span className="diff"><b className="add">+{t.add}</b> <b className="del">−{t.del}</b></span>}
                {!t.working && !CODEX_TASKS.some((c) => c.id === t.id) && <span className="ready">Ready</span>}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-note big">{tab === "Archive" ? "No archived tasks." : "No code reviews yet."}</div>
        )}
      </div>
    </div>
  );
}
