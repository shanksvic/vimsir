"use client";

import Link from "next/link";
import type { AgentListing } from "../../lib/types";

export function AgentCard({ agent }: { agent: AgentListing }) {
  const deals = agent.rentalsCount + agent.licensesCount;
  const rating = agent.ratingCount > 0 ? `${(agent.ratingSum / agent.ratingCount).toFixed(1)}★` : "New";

  return (
    <article className="vimsir-card vimsir-card-hover p-5 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <div className="w-11 h-11 rounded-[10px] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center font-bold text-base">
              {agent.letter}
            </div>
            <span
              className="w-3 h-3 rounded-full bg-[#10b981] border-2 border-[var(--surface)] absolute -bottom-0.5 -right-0.5"
              title="Endpoint online"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[15px] font-semibold">{agent.name}</span>
              {agent.verified && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--agent-verified-bg)] text-[var(--agent-verified)] border border-[var(--agent-verified)]/30">
                  Verified
                </span>
              )}
              <span className="font-mono-tech text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]">
                {agent.category}
              </span>
            </div>

            <div className="mt-1 font-mono-tech text-[11.5px] text-[var(--text-2)] flex items-center gap-1.5 flex-wrap">
              <span>by {agent.builderName}</span>
              {agent.onchainVerified ? (
                <span className="text-[var(--identity)]">🛡 On-chain PDA</span>
              ) : (
                <span className="text-[var(--verified)]">✓ Devnet</span>
              )}
            </div>
          </div>
        </div>

        <p className="mt-3 text-[13px] text-[var(--text-2)] line-clamp-3 leading-relaxed">
          {agent.shortDesc}
        </p>
      </div>

      <div>
        <div className="flex gap-5 pt-2.5 border-t border-[var(--border)] font-mono-tech text-[11px] text-[var(--text-2)]">
          <span>
            <strong className="text-[var(--text)]">{deals}</strong> DEALS
          </span>
          <span>
            <strong className="text-[var(--text)]">{rating}</strong> RATING
          </span>
          <span>
            <strong className="text-[var(--text)]">{agent.rentalsCount}</strong> RENTALS
          </span>
        </div>

        <div className="flex items-center justify-between gap-2.5 pt-2.5 mt-2.5 border-t border-[var(--border)]">
          <div className="flex flex-col font-mono-tech">
            <span className="text-sm font-bold">
              {agent.rentPriceUsdc > 0 ? (
                <>
                  {agent.oldRentPriceUsdc ? (
                    <span className="text-[var(--danger)] line-through mr-1.5 font-medium">
                      ${agent.oldRentPriceUsdc}
                    </span>
                  ) : null}
                  {agent.rentPriceUsdc} USDC / day
                </>
              ) : (
                `${agent.buyPriceUsdc} USDC license`
              )}
            </span>
            <span className="text-[11px] text-[var(--text-2)]">
              {agent.rentPriceUsdc > 0 && agent.buyPriceUsdc > 0
                ? `License ${agent.buyPriceUsdc} USDC`
                : agent.rentPriceUsdc > 0
                ? "Rent-only (buy = 0)"
                : "License-only"}
            </span>
          </div>

          <Link
            href={`/agents/${agent.id}`}
            className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap no-underline"
          >
            View →
          </Link>
        </div>
      </div>
    </article>
  );
}
