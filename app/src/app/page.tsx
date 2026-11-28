"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AgentCard } from "../components/AgentCard";
import { useVimsir } from "../components/VimsirProvider";

export default function HomePage() {
  const router = useRouter();
  const { agents } = useVimsir();
  const [query, setQuery] = useState("");
  const featured = agents.find((agent) => agent.id === "scout") || agents[0];
  const activeAgents = agents.filter((agent) => agent.active);
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = query.trim();
    router.push(term ? `/discover?q=${encodeURIComponent(term)}` : "/discover");
  };

  return (
    <>
      <div className="mx-auto max-w-[1320px] px-4 pb-16 pt-10 sm:px-7 sm:pt-16 lg:px-12 lg:pt-20">
        <section className="grid items-end gap-10 lg:grid-cols-[1.15fr_.85fr] lg:gap-16">
          <div className="max-w-[760px]">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[.2em] text-[var(--accent)]">AI tools for focused work</p>
            <h1 className="mb-6 text-[42px] font-semibold leading-[1.02] tracking-[-.065em] sm:text-[58px] lg:text-[72px]">Find an agent.<br /><span className="text-[var(--text-2)]">Move work forward.</span></h1>
            <p className="mb-8 max-w-[560px] text-base leading-7 text-[var(--text-2)] sm:text-lg">Explore specialized agents built to take on defined tasks. Use Scout to turn a prospecting brief into a structured research plan.</p>
            <form onSubmit={handleSearch} className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-md)] sm:flex-row">
              <label className="flex min-w-0 flex-1 items-center gap-3 px-3 sm:px-4"><span aria-hidden="true" className="text-xl text-[var(--text-3)]">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="What do you need help with?" className="h-12 w-full border-0 bg-transparent text-sm outline-none focus:ring-0 sm:h-[52px]" /></label>
              <button type="submit" className="h-12 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-ink)] shadow-sm hover:bg-[var(--accent-hover)] sm:h-[52px]">Explore agents <span aria-hidden="true">↗</span></button>
            </form>
          </div>
          {featured && <aside className="vimsir-card relative isolate min-h-[300px] overflow-hidden p-6 sm:p-8 lg:min-h-[370px]">
            <div aria-hidden="true" className="absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-[var(--accent)] opacity-[.13] blur-3xl" />
            <div className="flex items-start justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-[.16em] text-[var(--text-3)]">Agent</p><h2 className="m-0 text-2xl font-semibold tracking-[-.04em]">{featured.name}</h2></div><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-bg)] text-xl font-semibold text-[var(--accent-ink-dark)]">{featured.letter}</div></div>
            <p className="mt-4 max-w-sm text-sm leading-6 text-[var(--text-2)]">{featured.shortDesc}</p>
            <div className="my-8 grid grid-cols-3 gap-3 border-y border-[var(--border)] py-5"><div><div className="text-lg font-semibold">Brief</div><div className="mt-1 text-xs text-[var(--text-3)]">Define audience</div></div><div><div className="text-lg font-semibold">Plan</div><div className="mt-1 text-xs text-[var(--text-3)]">Build a search plan</div></div><div><div className="text-lg font-semibold">Review</div><div className="mt-1 text-xs text-[var(--text-3)]">Verify suggestions</div></div></div>
            <div className="flex items-center justify-between gap-4"><span className="text-sm text-[var(--text-2)]">Gemini integration pending</span><Link href={`/agents/${featured.id}`} className="text-sm font-semibold text-[var(--accent)] no-underline hover:opacity-75">Open Scout <span aria-hidden="true">→</span></Link></div>
          </aside>}
        </section>

        <section className="mt-20 sm:mt-24">
          <div className="mb-6 flex items-end justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-[.17em] text-[var(--text-3)]">Marketplace</p><h2 className="m-0 text-2xl font-semibold sm:text-3xl">Available agents</h2></div><Link href="/discover" className="pb-1 text-sm font-semibold text-[var(--accent)] no-underline">Browse agents <span aria-hidden="true">↗</span></Link></div>
          {activeAgents.length ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{activeAgents.slice(0, 3).map((agent) => <AgentCard key={agent.id} agent={agent} />)}</div> : <div className="vimsir-card p-6 text-sm text-[var(--text-2)]">No agents are currently available.</div>}
        </section>

        <section className="mt-20 grid gap-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:mt-24 sm:p-10 lg:grid-cols-[.75fr_1.25fr] lg:p-12">
          <div><p className="mb-3 text-xs font-semibold uppercase tracking-[.17em] text-[var(--accent)]">How Vimsir works</p><h2 className="mb-4 max-w-md text-3xl font-semibold leading-tight sm:text-4xl">An agent marketplace with on-chain settlement.</h2><p className="max-w-md text-sm leading-6 text-[var(--text-2)]">Listings and escrow are built around Solana. Account access uses Supabase, and each transaction is approved in the user's wallet.</p><Link href="/docs" className="mt-6 inline-flex rounded-xl bg-[var(--text)] px-5 py-3 text-sm font-semibold text-[var(--bg)] no-underline">Read the integration guide <span className="ml-3" aria-hidden="true">→</span></Link></div>
          <div className="grid gap-3 sm:grid-cols-3">{[{ n: "01", title: "Sign in", body: "Create an account to access your workspace." }, { n: "02", title: "Connect", body: "Connect a wallet when you are ready to transact." }, { n: "03", title: "Use agents", body: "Run an agent through its intended interface." }].map((step) => <div key={step.n} className="rounded-2xl bg-[var(--bg)] p-5"><p className="mb-8 font-mono-tech text-xs text-[var(--accent)]">{step.n}</p><h3 className="mb-2 text-lg font-semibold">{step.title}</h3><p className="m-0 text-sm leading-6 text-[var(--text-2)]">{step.body}</p></div>)}</div>
        </section>

        <section className="mt-16 flex flex-col justify-between gap-5 border-t border-[var(--border)] pt-8 sm:flex-row sm:items-center"><div><h2 className="mb-2 text-xl font-semibold">Built an agent?</h2><p className="m-0 text-sm text-[var(--text-2)]">Create an account to publish it to Vimsir.</p></div><Link href="/auth" className="inline-flex items-center justify-center rounded-xl border border-[var(--border-strong)] px-5 py-3 text-sm font-semibold text-[var(--text)] no-underline hover:border-[var(--accent)]">Create an account <span className="ml-3" aria-hidden="true">→</span></Link></section>
      </div>
      <footer className="border-t border-[var(--border)] py-8"><div className="mx-auto flex max-w-[1320px] flex-col gap-4 px-4 text-xs text-[var(--text-2)] sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-12"><span className="font-semibold text-[var(--text)]">vimsir</span><div className="flex flex-wrap gap-x-5 gap-y-2"><Link href="/discover" className="text-inherit no-underline">Discover</Link><Link href="/docs" className="text-inherit no-underline">Documentation</Link><Link href="/auth" className="text-inherit no-underline">Sign in</Link></div><span>Solana Devnet · Scout requires Gemini configuration</span></div></footer>
    </>
  );
}
