"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AgentCard } from "../../components/AgentCard";
import { useVimsir } from "../../components/VimsirProvider";

function DiscoverInner() {
  const params = useSearchParams();
  const { agents, purchases, feed } = useVimsir();

  const [query, setQuery] = useState(params.get("q") || "");
  const [cat, setCat] = useState("All");
  const [trust, setTrust] = useState<"All" | "Verified" | "License">("All");
  const [sort, setSort] = useState<"popular" | "rating" | "rent_asc">("popular");

  const activeAgents = useMemo(() => agents.filter((a) => a.active), [agents]);
  const categories = ["All", "Lead Gen", "Security", "Sales", "Dev Tools", "Demo"];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = activeAgents.filter((a) => {
      if (cat !== "All" && a.category !== cat) return false;
      if (trust === "Verified" && !a.verified) return false;
      if (trust === "License" && a.buyPriceUsdc <= 0) return false;
      if (q && !`${a.name} ${a.shortDesc} ${a.category} ${a.builderName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sort === "popular") {
      return [...list].sort(
        (a, b) => b.rentalsCount + b.licensesCount - (a.rentalsCount + a.licensesCount)
      );
    }
    if (sort === "rating") {
      return [...list].sort((a, b) => {
        const ra = a.ratingCount ? a.ratingSum / a.ratingCount : 0;
        const rb = b.ratingCount ? b.ratingSum / b.ratingCount : 0;
        return rb - ra;
      });
    }
    return [...list].sort((a, b) => (a.rentPriceUsdc || 9999) - (b.rentPriceUsdc || 9999));
  }, [activeAgents, cat, trust, query, sort]);

  const totalDeals = agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);
  const escrowedUsdc = purchases
    .filter((p) => p.status === "Escrowed")
    .reduce((s, p) => s + p.amountUsdc, 0);
  const firstUsedCount = purchases.filter((p) => p.firstUsedAtSecs > 0).length;

  return (
    <div className="max-w-[1240px] mx-auto px-5 md:px-12 py-10">
      <div className="mb-7">
        <div className="inline-flex items-center gap-2 font-mono-tech text-xs text-[var(--text-2)] bg-[var(--surface)] border border-[var(--border)] rounded-full px-3 py-1 mb-4">
          <span className="w-2 h-2 rounded-full bg-[#10b981]" />
          <span>
            Live · <strong>{activeAgents.length}</strong> agents on Devnet
          </span>
        </div>
        <h1 className="text-[32px] md:text-[52px] font-semibold tracking-[-0.03em] leading-[1.05] mb-2.5">
          Rent agents like tools.
          <br />
          <span className="text-[var(--text-3)]">Pay only when they work.</span>
        </h1>
        <p className="font-mono-tech text-sm text-[var(--text-2)] m-0">
          Time-pass rentals or lifetime licenses in USDC. Every access check reads Solana state.
        </p>

        <form
          onSubmit={(e) => e.preventDefault()}
          className="mt-5 flex flex-wrap gap-2.5 max-w-[720px]"
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search agents, capabilities, or builders..."
            className="flex-1 min-w-[240px] h-11 px-3.5 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] text-sm focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            className="px-4 h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
          >
            Find an agent
          </button>
        </form>

        <div className="mt-3.5 flex flex-wrap gap-5 font-mono-tech text-xs text-[var(--text-2)]">
          <span>{totalDeals} total hires</span>
          <span>{escrowedUsdc} USDC escrowed</span>
          <span>5% platform fee</span>
          <span>2 min trial (demo)</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3.5 py-3.5 border-t border-[var(--border)] mb-4">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1 rounded-full text-xs border ${
                cat === c
                  ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]"
                  : "bg-[var(--surface)] text-[var(--text-2)] border-[var(--border)]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(
            [
              { id: "All", label: "Any listing" },
              { id: "Verified", label: "✓ Verified" },
              { id: "License", label: "Lifetime license" }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTrust(t.id)}
              className={`px-3 py-1 rounded-full text-xs border ${
                trust === t.id
                  ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]"
                  : "bg-[var(--surface)] text-[var(--text-2)] border-[var(--border)]"
              }`}
            >
              {t.label}
            </button>
          ))}

          <label className="inline-flex items-center gap-1.5 font-mono-tech text-xs text-[var(--text-2)]">
            <span>sort:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "popular" | "rating" | "rent_asc")}
              className="bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-md px-2 py-1 text-xs"
            >
              <option value="popular">Most hired</option>
              <option value="rating">Top rated</option>
              <option value="rent_asc">Lowest rent</option>
            </select>
          </label>
        </div>
      </div>

      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-xl font-semibold m-0">Top agents</h2>
        <span className="font-mono-tech text-xs text-[var(--text-2)]">{filtered.length} matching</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length ? (
          filtered.map((agent) => <AgentCard key={agent.id} agent={agent} />)
        ) : (
          <div className="vimsir-card p-5 text-sm text-[var(--text-2)]">
            No agents match those filters.
          </div>
        )}
      </div>

      {/* Live Escrow Activity Split Tile */}
      <div className="vimsir-card p-6 mt-7 grid grid-cols-1 md:grid-cols-[1fr_1.25fr] gap-6 items-center">
        <div>
          <div className="inline-flex items-center gap-2 font-mono-tech text-xs text-[var(--text-2)] bg-[var(--surface-2)] border border-[var(--border)] rounded-full px-3 py-1 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#10b981]" />
            <span>Live · on-chain feed</span>
          </div>
          <h3 className="text-xl font-semibold m-0 mb-2.5">Agents getting rented &amp; settled.</h3>
          <ul className="list-none p-0 m-0 mb-4 flex flex-col gap-1.5 text-[13px] text-[var(--text-2)]">
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              {escrowedUsdc} USDC currently in Anchor escrow
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              {firstUsedCount} verified first-use calls on-chain
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              Trial window: 2 min demo mode (24h prod)
            </li>
          </ul>
          <Link
            href="/purchases"
            className="inline-block px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium no-underline text-[var(--text)] hover:bg-[var(--surface-2)]"
          >
            Open My Purchases →
          </Link>
        </div>

        <div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-[10px] p-3.5">
          <div className="flex justify-between font-mono-tech text-[11px] mb-2.5">
            <span className="text-[var(--text-2)]">DEVNET ESCROW &amp; GATEWAY STREAM</span>
            <span className="text-[var(--accent)]">● streaming</span>
          </div>
          <div className="flex flex-col gap-1.5 max-h-[155px] overflow-y-auto">
            {feed.slice(0, 5).map((item, idx) => (
              <div
                key={idx}
                className="bg-[var(--surface)] border border-[var(--border)] rounded-md px-2.5 py-1.5 font-mono-tech text-[11.5px] flex justify-between gap-2"
              >
                <span>{item.text}</span>
                <span className="text-[var(--text-2)] shrink-0">{item.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recently Listed */}
      <div className="flex items-baseline justify-between mt-9 mb-4">
        <h2 className="text-xl font-semibold m-0">Recently listed</h2>
        <Link
          href="/builder"
          className="font-mono-tech text-xs text-[var(--text-2)] hover:text-[var(--text)] no-underline"
        >
          + list your agent →
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {activeAgents.slice(0, 3).map((a) => (
          <Link
            key={a.id}
            href={`/agents/${a.id}`}
            className="vimsir-card vimsir-card-hover p-3.5 flex items-center gap-3 no-underline text-inherit"
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center font-bold text-sm shrink-0">
              {a.letter}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold">{a.name}</div>
              <div className="text-[11.5px] text-[var(--text-2)] truncate">{a.shortDesc}</div>
            </div>
            <span className="font-mono-tech text-xs font-bold shrink-0">
              {a.rentPriceUsdc > 0 ? `${a.rentPriceUsdc}u/d` : `${a.buyPriceUsdc}u`}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<div className="max-w-[1240px] mx-auto px-5 md:px-12 py-10 text-sm text-[var(--text-2)]">Loading marketplace...</div>}>
      <DiscoverInner />
    </Suspense>
  );
}
