import Link from "next/link";
import type { AgentListing } from "../../lib/types";

export function AgentCard({ agent }: { agent: AgentListing }) {
  const hasListing = Boolean(agent.onchainPubkey);
  const price = agent.rentPriceUsdc > 0
    ? `${agent.rentPriceUsdc} USDC${agent.rentDays ? ` / ${agent.rentDays} days` : ""}`
    : agent.buyPriceUsdc > 0
      ? `${agent.buyPriceUsdc} USDC license`
      : null;

  return (
    <article className="vimsir-card vimsir-card-hover flex min-w-0 flex-col justify-between gap-5 p-5 sm:p-6">
      <div><div className="flex items-start gap-3.5"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--accent-bg)] text-lg font-semibold text-[var(--accent-ink-dark)]">{agent.letter}</div><div className="min-w-0 flex-1 pt-0.5"><h3 className="m-0 truncate text-base font-semibold">{agent.name}</h3><div className="mt-1 truncate text-xs text-[var(--text-2)]">{agent.category}{hasListing && <><span className="mx-1 text-[var(--text-3)]">·</span>{agent.builderName}</>}</div></div></div><p className="mb-0 mt-4 line-clamp-3 text-sm leading-6 text-[var(--text-2)]">{agent.shortDesc}</p></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4"><span className="text-sm text-[var(--text-2)]">{price || (agent.id === "scout" ? "Gemini setup pending" : "Pricing unavailable")}</span><Link href={`/agents/${agent.id}`} className="inline-flex items-center rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-ink)] no-underline hover:bg-[var(--accent-hover)]">Open agent <span className="ml-2" aria-hidden="true">↗</span></Link></div>
    </article>
  );
}
