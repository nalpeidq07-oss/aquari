import { useMemo, useState } from "react";
import { Icon } from "../lib/icons";
import { BY_CHATGPT_IDS, FEATURED_IDS, GPTS, GPT_TABS, TRENDING_IDS, getGpt, type Gpt } from "../data/catalog";
import { openModal } from "../lib/ui";

function Card({ g }: { g: Gpt }) {
  return (
    <button className="gpt-card" onClick={() => openModal("gpt", { gptId: g.id })}>
      <img src={g.icon} alt="" width={64} height={64} />
      <span className="gpt-card-text">
        <span className="gpt-card-name">{g.name}</span>
        <span className="gpt-card-desc">{g.desc}</span>
        <span className="gpt-card-by">By {g.creator}</span>
      </span>
    </button>
  );
}

function RowItem({ g, n }: { g: Gpt; n: number }) {
  return (
    <button className="gpt-row" onClick={() => openModal("gpt", { gptId: g.id })}>
      <span className="gpt-rank">{n}</span>
      <img src={g.icon} alt="" width={48} height={48} />
      <span className="gpt-card-text">
        <span className="gpt-card-name">{g.name}</span>
        <span className="gpt-card-desc one">{g.desc}</span>
        <span className="gpt-card-by">By {g.creator}</span>
      </span>
    </button>
  );
}

export function Gpts() {
  const [tab, setTab] = useState("Top Picks");
  const [q, setQ] = useState("");
  const match = (g: Gpt) => g.category.includes(tab) && (!q.trim() || (g.name + " " + g.desc).toLowerCase().includes(q.trim().toLowerCase()));
  const pick = (ids: string[]) => ids.map((i) => getGpt(i)!).filter(match);
  const featured = useMemo(() => pick(FEATURED_IDS), [tab, q]);
  const trending = useMemo(() => pick(TRENDING_IDS), [tab, q]);
  const byTeam = useMemo(() => pick(BY_CHATGPT_IDS), [tab, q]);
  const any = featured.length + trending.length + byTeam.length > 0;
  return (
    <div className="page gpts">
      <div className="page-col">
        <h1 className="gpts-title">GPTs</h1>
        <p className="gpts-sub">Discover and create custom versions of Aquari that combine instructions, extra knowledge, and any combination of skills.</p>
        <div className="gpts-search">
          <Icon name="search" size={20} />
          <input placeholder="Search GPTs" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search GPTs" />
        </div>
        <div className="gpts-tabs" role="tablist">
          {GPT_TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "sel" : ""} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        {!any && <div className="empty-note big">No GPTs match your search.</div>}
        {featured.length > 0 && (
          <section>
            <h2>Featured</h2>
            <p className="sec-sub">Curated top picks from this week</p>
            <div className="gpt-grid">{featured.map((g) => <Card key={g.id} g={g} />)}</div>
          </section>
        )}
        {trending.length > 0 && (
          <section>
            <h2>Trending</h2>
            <p className="sec-sub">Most popular GPTs by our community</p>
            <div className="gpt-list">{trending.map((g, i) => <RowItem key={g.id} g={g} n={i + 1} />)}</div>
          </section>
        )}
        {byTeam.length > 0 && (
          <section>
            <h2>By Aquari</h2>
            <p className="sec-sub">GPTs created by the Aquari team</p>
            <div className="gpt-list">{byTeam.map((g, i) => <RowItem key={g.id} g={g} n={i + 1} />)}</div>
          </section>
        )}
      </div>
    </div>
  );
}
export { GPTS };
