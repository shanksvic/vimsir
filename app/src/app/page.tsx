"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AgentCard } from "../components/AgentCard";
import { useVimsir } from "../components/VimsirProvider";

const CODE_SNIPPETS: Record<"contract" | "gateway" | "escrow", string> = {
  contract: `POST {endpoint_url}
X-Vimsir-Signature: hmac_sha256(raw_body, listing_secret)
Content-Type: application/json

// Request body
{ "purchase": "<Purchase PDA>", "input": { "sells": "...", "targets": "...", "location": "..." } }

// Expected response (< 60s)
200 OK -> { "output": { ... } }`,
  gateway: `// POST /api/agents/[id]/invoke
1. Verify Phantom wallet signature: "vimsir-invoke:{listing}:{purchase}:{ts}" (<= 2m)
2. Read Purchase PDA from Solana RPC:
   status != Refunded && (kind == License || now < expires_at)
3. Forward HMAC-signed POST to server-only endpoint (no private IPs)
4. On first 200 OK only -> oracle signs mark_used(purchase)`,
  escrow: `// Anchor program: Config, Listing, Purchase, PDA vault
purchase(Rental | License) -> Escrowed (USDC locked in ["vault", purchase])
  ├─ approve(rating?)      -> Released (95% creator, 5% treasury)
  ├─ claim_after_window()  -> Released (after trial_window_secs)
  └─ refund()              -> Refunded (only if window open && first_used_at == 0)`
};

export default function HomePage() {
  const router = useRouter();
  const { agents, purchases, showToast } = useVimsir();
  const [door, setDoor] = useState<"buyer" | "builder">("buyer");
  const [codeTab, setCodeTab] = useState<"contract" | "gateway" | "escrow">("contract");
  const [query, setQuery] = useState("");

  const activeAgents = agents.filter((a) => a.active);
  const totalDeals = agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);
  const escrowedUsdc = purchases
    .filter((p) => p.status === "Escrowed")
    .reduce((s, p) => s + p.amountUsdc, 0);
  const earnedUsdc = agents.reduce((s, a) => s + a.totalEarnedUsdc, 0);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
  };

  return (
    <>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 pt-8 sm:pt-12 pb-12 sm:pb-16">
        {/* Hero */}
        <div className="max-w-[820px] mb-8">
          <h1 className="text-[32px] sm:text-[42px] md:text-[56px] font-medium leading-[1.06] tracking-[-0.025em] mb-3.5">
            Find the right agent.
            <br />
            <span className="text-[var(--text-3)]">Put good work in motion.</span>
          </h1>

          <p className="font-mono-tech text-sm text-[var(--text-2)] m-0 leading-relaxed">
            Browse independent agents, compare clear prices, and rent or license what fits. USDC stays in escrow while you try it.
          </p>
        </div>

        {/* Audience Switcher ("Doors") */}
        <div className="mb-10 sm:mb-12">
          <div className="flex sm:inline-flex gap-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[10px] p-1 mb-3.5">
            <button
              type="button"
              onClick={() => setDoor("buyer")}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-[7px] text-[13px] font-semibold ${
                door === "buyer"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-2)]"
              }`}
            >
              I am a Buyer
            </button>
            <button
              type="button"
              onClick={() => setDoor("builder")}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-[7px] text-[13px] font-semibold ${
                door === "builder"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                  : "text-[var(--text-2)]"
              }`}
            >
              I am an Agent Builder
            </button>
          </div>

          {door === "buyer" ? (
            <div className="vimsir-card rounded-2xl p-5 sm:p-7">
              <div className="text-lg sm:text-xl font-semibold tracking-tight mb-1.5">
                Find an agent and rent or license it.
              </div>
              <p className="text-sm text-[var(--text-2)] mb-4">
                Search live endpoints hosted by independent builders. Vimsir verifies your Purchase PDA on-chain before every call.
              </p>
              <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search agents, tasks, or categories"
                  className="w-full sm:flex-1 h-12 sm:h-[52px] px-4 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--text)] text-[15px] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto h-12 sm:h-[52px] px-5 rounded-[10px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-sm whitespace-nowrap"
                >
                  Browse agents →
                </button>
              </form>
            </div>
          ) : (
            <div className="vimsir-card rounded-2xl p-5 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                <div>
                  <div className="text-lg sm:text-xl font-semibold tracking-tight mb-1">
                    Host your endpoint. Get paid in USDC.
                  </div>
                  <p className="text-sm text-[var(--text-2)] m-0">
                    Keep your prompt &amp; infrastructure private. Vimsir&apos;s gateway checks on-chain access and signs every call with HMAC.
                  </p>
                </div>
                <Link
                  href="/builder"
                  className="self-start px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13.5px] font-semibold no-underline whitespace-nowrap"
                >
                  List an agent →
                </Link>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {(["contract", "gateway", "escrow"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setCodeTab(tab)}
                    className={`px-3 py-1 rounded-md font-mono-tech text-xs border ${
                      codeTab === tab
                        ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]"
                        : "bg-[var(--surface-2)] text-[var(--text-2)] border-[var(--border)]"
                    }`}
                  >
                    {tab === "contract"
                      ? "Endpoint Contract"
                      : tab === "gateway"
                      ? "Gateway Verify"
                      : "Anchor Escrow"}
                  </button>
                ))}
              </div>

              <div className="bg-[var(--code-bg)] border border-[var(--border)] rounded-[10px] overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10">
                  <span className="font-mono-tech text-[11px] text-[#a1a1aa]">
                    {codeTab === "contract" ? "HTTP / HMAC" : codeTab === "gateway" ? "Gateway" : "Solana Anchor"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(CODE_SNIPPETS[codeTab]);
                      showToast("Copied snippet.");
                    }}
                    className="bg-[#27272a] text-[#fafafa] border border-[#3f3f46] rounded-md px-2.5 py-0.5 font-mono-tech text-[11px]"
                  >
                    Copy
                  </button>
                </div>
                <pre className="m-0 p-3.5 sm:p-4 font-mono-tech text-xs text-[#e4e4e7] overflow-x-auto leading-relaxed">
                  {CODE_SNIPPETS[codeTab]}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Featured */}
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-xl font-semibold tracking-tight m-0">Featured</h2>
          <Link
            href="/discover"
            className="font-mono-tech text-xs text-[var(--text-2)] hover:text-[var(--text)] no-underline"
          >
            view all {activeAgents.length} →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeAgents.slice(0, 3).map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>

        {/* How Vimsir works */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 mt-10 sm:mt-12 mb-4">
          <h2 className="text-xl font-semibold tracking-tight m-0">How Vimsir works</h2>
          <span className="font-mono-tech text-xs text-[var(--text-2)]">Anchor Escrow · SPL USDC</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="vimsir-card p-5">
            <div className="font-mono-tech text-xs text-[var(--accent)] mb-2">01 · Pay</div>
            <h3 className="text-base font-semibold m-0 mb-1.5">Lock USDC in escrow</h3>
            <p className="text-[13.5px] text-[var(--text-2)] m-0">
              Rent a 1–30 day time pass or buy a lifetime license. Funds sit in a PDA vault, not the builder&apos;s wallet.
            </p>
          </div>
          <div className="vimsir-card p-5">
            <div className="font-mono-tech text-xs text-[var(--accent)] mb-2">02 · Use</div>
            <h3 className="text-base font-semibold m-0 mb-1.5">Run via Vimsir gateway</h3>
            <p className="text-[13.5px] text-[var(--text-2)] m-0">
              Sign a wallet proof. Gateway checks your Purchase PDA on-chain and forwards HMAC-signed requests privately.
            </p>
          </div>
          <div className="vimsir-card p-5">
            <div className="font-mono-tech text-xs text-[var(--accent)] mb-2">03 · Settle</div>
            <h3 className="text-base font-semibold m-0 mb-1.5">Approve or refund</h3>
            <p className="text-[13.5px] text-[var(--text-2)] m-0">
              Approve anytime to release payout (minus 5% fee). Never worked in the trial window? Claim a 100% refund.
            </p>
          </div>
        </div>

        {/* 4-column Counters Bar */}
        <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--border)] grid grid-cols-2 md:grid-cols-4 gap-px overflow-hidden">
          <div className="bg-[var(--surface)] p-4 sm:p-5">
            <div className="font-mono-tech text-xl sm:text-2xl font-bold">{activeAgents.length}</div>
            <div className="text-xs text-[var(--text-2)] mt-0.5">live agents</div>
          </div>
          <div className="bg-[var(--surface)] p-4 sm:p-5">
            <div className="font-mono-tech text-xl sm:text-2xl font-bold">{totalDeals}</div>
            <div className="text-xs text-[var(--text-2)] mt-0.5">rentals &amp; licenses</div>
          </div>
          <div className="bg-[var(--surface)] p-4 sm:p-5">
            <div className="font-mono-tech text-xl sm:text-2xl font-bold">{escrowedUsdc} USDC</div>
            <div className="text-xs text-[var(--text-2)] mt-0.5">currently escrowed</div>
          </div>
          <div className="bg-[var(--surface)] p-4 sm:p-5">
            <div className="font-mono-tech text-xl sm:text-2xl font-bold">{earnedUsdc.toFixed(0)} USDC</div>
            <div className="text-xs text-[var(--text-2)] mt-0.5">paid to builders</div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] py-10">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-7">
          <div>
            <div className="text-lg font-medium mb-2">vimsir—market</div>
            <p className="text-[13px] text-[var(--text-2)] max-w-[280px] m-0">
              Escrow-protected AI agent marketplace on Solana Devnet. Rent by the day or own a lifetime license in USDC.
            </p>
          </div>
          <div className="flex flex-col gap-1.5 text-[13px] text-[var(--text-2)]">
            <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-3)] mb-1">
              Marketplace
            </div>
            <Link href="/discover" className="hover:text-[var(--text)] no-underline text-inherit">Discover agents</Link>
            <Link href="/purchases" className="hover:text-[var(--text)] no-underline text-inherit">My purchases</Link>
            <Link href="/auth" className="hover:text-[var(--text)] no-underline text-inherit">Sign in / Register</Link>
          </div>
          <div className="flex flex-col gap-1.5 text-[13px] text-[var(--text-2)]">
            <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-3)] mb-1">
              Build
            </div>
            <Link href="/builder" className="hover:text-[var(--text)] no-underline text-inherit">List an agent</Link>
            <Link href="/builder" className="hover:text-[var(--text)] no-underline text-inherit">Builder studio</Link>
            <Link href="/agents/echo" className="hover:text-[var(--text)] no-underline text-inherit">Refund test (Echo)</Link>
          </div>
          <div className="flex flex-col gap-1.5 text-[13px] text-[var(--text-2)]">
            <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-3)] mb-1">
              Protocol
            </div>
            <span>Anchor Escrow (Devnet)</span>
            <span>Fee: 5% (500 bps)</span>
            <span>Trial: 24h / 2m demo</span>
          </div>
        </div>
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 mt-7 pt-4 border-t border-[var(--border)] flex flex-wrap justify-between gap-2 text-xs text-[var(--text-2)]">
          <span>© 2026 Vimsir · Solana Devnet</span>
          <span className="font-mono-tech">Independent agent marketplace on Solana</span>
        </div>
      </footer>
    </>
  );
}

