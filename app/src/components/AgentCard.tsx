"use client";

import Link from "next/link";
import type { AgentListing } from "../../lib/types";

export function AgentCard({ agent }: { agent: AgentListing }) {
  const deals = agent.rentalsCount + agent.licensesCount;
  const rating = agent.ratingCount > 0 ? `${(agent.ratingSum / agent.ratingCount).toFixed(1)}★` : "New";

  return (
    <article className="vimsir-card vimsir-card-hover flex min-w-0 flex-col justify-between gap-5 p-5 sm:p-6">
      <div>
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--accent-bg)] text-lg font-semibold text-[var(--accent-ink-dark)]">{agent.letter}</div>
            <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-emerald-500" title="Demo endpoint" />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h3 className="m-0 truncate text-base font-semibold">{agent.name}</h3>
            <div className="mt-1 truncate text-xs text-[var(--text-2)]">{agent.category} <span className="mx-1 text-[var(--text-3)]">·</span> {agent.builderName}</div>
          </div>
          <span className="text-sm text-amber-500" aria-label={`Rating ${rating}`}>{rating}</span>
        </div>
        <p className="mb-0 mt-4 line-clamp-3 text-sm leading-6 text-[var(--text-2)]">{agent.shortDesc}</p>
      </div>

      <div className="border-t border-[var(--border)] pt-4">
        <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-2)]"><span><strong className="font-semibold text-[var(--text)]">{deals}</strong> uses</span><span><strong className="font-semibold text-[var(--text)]">{agent.rentalsCount}</strong> rentals</span><span>Demo listing</span></div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><div className="text-sm font-semibold">{agent.rentPriceUsdc > 0 ? `${agent.rentPriceUsdc} USDC / day` : `${agent.buyPriceUsdc} USDC license`}</div><div className="mt-1 text-xs text-[var(--text-2)]">{agent.rentPriceUsdc > 0 && agent.buyPriceUsdc > 0 ? `Lifetime license ${agent.buyPriceUsdc} USDC` : agent.rentPriceUsdc > 0 ? "Time pass" : "Lifetime license"}</div></div>
          <Link href={`/agents/${agent.id}`} className="inline-flex items-center rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-ink)] no-underline hover:bg-[var(--accent-hover)]">View agent <span className="ml-2" aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </article>
  );
}
