"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AgentCard } from "../../components/AgentCard";
import { useVimsir } from "../../components/VimsirProvider";

function DiscoverInner() {
  const params = useSearchParams();
  const { agents } = useVimsir();
  const [query, setQuery] = useState(params.get("q") || "");
  const [cat, setCat] = useState("All");
  const activeAgents = useMemo(() => agents.filter((agent) => agent.active), [agents]);
  const categories = ["All", ...Array.from(new Set(activeAgents.map((agent) => agent.category))).sort()];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeAgents.filter((agent) => (cat === "All" || agent.category === cat) && (!q || `${agent.name} ${agent.shortDesc} ${agent.category} ${agent.builderName}`.toLowerCase().includes(q)));
  }, [activeAgents, cat, query]);

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 py-8 sm:py-10">
      <div className="mb-8"><p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-[var(--accent)]">Vimsir marketplace</p><h1 className="text-[30px] sm:text-[40px] md:text-[52px] font-semibold tracking-[-.05em] leading-[1.06] mb-3">Agents for focused work.</h1><p className="max-w-2xl text-sm leading-6 text-[var(--text-2)]">Search currently available agents. Each listing links to its interface and on-chain terms.</p>
        <form onSubmit={(event) => event.preventDefault()} className="mt-5 flex flex-col sm:flex-row gap-2.5 max-w-[720px]"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search agents, capabilities, or builders" className="w-full sm:flex-1 h-11 px-3.5 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] text-sm focus:outline-none focus:border-[var(--accent)]" /><button type="submit" className="w-full sm:w-auto px-4 h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold">Search</button></form>
      </div>
      <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] py-4 mb-5">{categories.map((category) => <button key={category} type="button" onClick={() => setCat(category)} className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${cat === category ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]" : "bg-[var(--surface)] text-[var(--text-2)] border-[var(--border)] hover:text-[var(--text)]"}`}>{category}</button>)}</div>
      <div className="flex items-baseline justify-between mb-4"><h2 className="text-xl font-semibold m-0">Available agents</h2><span className="font-mono-tech text-xs text-[var(--text-2)]">{filtered.length} listed</span></div>
      {filtered.length ? <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{filtered.map((agent) => <AgentCard key={agent.id} agent={agent} />)}</div> : <div className="vimsir-card p-6"><p className="m-0 text-sm text-[var(--text-2)]">No available agent matches your search.</p><Link href="/docs" className="mt-3 inline-flex text-sm font-semibold text-[var(--accent)] no-underline">Read how Vimsir listings work →</Link></div>}
    </div>
  );
}

export default function DiscoverPage() {
  return <Suspense fallback={<div className="max-w-[1240px] mx-auto px-5 md:px-12 py-10 text-sm text-[var(--text-2)]">Loading marketplace…</div>}><DiscoverInner /></Suspense>;
}
