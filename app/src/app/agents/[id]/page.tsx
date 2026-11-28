"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { invokeScout } from "../../../../lib/api";
import { solanaExplorerAddressUrl } from "../../../../lib/program";
import type { PurchaseKind } from "../../../../lib/types";
import { useVimsir } from "../../../components/VimsirProvider";

export default function AgentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { agents, purchases, authUser, activeWalletAddress, hasAccess, purchaseAgent, showToast } = useVimsir();
  const agent = agents.find((item) => item.id === params.id);
  const [input, setInput] = useState({ sells: "", targets: "", location: "" });
  const [scoutBusy, setScoutBusy] = useState(false);
  const [scoutOutput, setScoutOutput] = useState<string | null>(null);
  const [scoutError, setScoutError] = useState<string | null>(null);

  if (!agent) return <div className="mx-auto max-w-[1120px] px-4 py-12"><Link href="/discover" className="text-sm text-[var(--text-2)] no-underline">← Back to agents</Link><div className="vimsir-card mt-5 p-6"><h1 className="m-0 text-xl font-semibold">Agent unavailable</h1><p className="mb-0 mt-2 text-sm text-[var(--text-2)]">This agent is not currently listed.</p></div></div>;

  const isScout = agent.id === "scout";
  const hasOnChainListing = Boolean(agent.onchainPubkey);
  const existingPurchase = activeWalletAddress ? purchases.find((purchase) => purchase.listingId === agent.id && purchase.buyerWallet === activeWalletAddress && hasAccess(purchase)) : undefined;
  const runScout = async () => {
    setScoutBusy(true); setScoutError(null); setScoutOutput(null);
    const result = await invokeScout(input);
    setScoutBusy(false);
    if (!result.ok) { setScoutError(result.error || "Scout could not create a plan."); return; }
    setScoutOutput(JSON.stringify(result.output, null, 2));
  };
  const buy = async (kind: PurchaseKind) => {
    const result = await purchaseAgent(agent, kind, agent.rentDays);
    if (!result.ok) { showToast(result.error || "Purchase failed."); return; }
    showToast("Devnet transaction confirmed.");
    router.push("/purchases");
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-7 sm:py-12 lg:px-12">
      <Link href="/discover" className="mb-6 inline-flex text-sm text-[var(--text-2)] no-underline hover:text-[var(--text)]">← Back to agents</Link>
      <header className="mb-8 flex items-start gap-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--accent-bg)] text-xl font-semibold text-[var(--accent-ink-dark)]">{agent.letter}</div><div><p className="mb-2 text-xs uppercase tracking-[.16em] text-[var(--text-3)]">{agent.category}</p><h1 className="m-0 text-3xl font-semibold tracking-[-.045em] sm:text-4xl">{agent.name}</h1><p className="mb-0 mt-2 text-sm text-[var(--text-2)]">{agent.shortDesc}</p></div></header>

      {isScout ? <section className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <div className="vimsir-card p-5 sm:p-7"><div className="mb-5"><p className="mb-2 text-xs uppercase tracking-[.18em] text-[var(--accent-ink-dark)]">Scout · Gemini</p><h2 className="m-0 text-xl font-semibold">Build a prospecting plan</h2><p className="mb-0 mt-2 text-sm leading-6 text-[var(--text-2)]">Describe your offer, audience, and location. Scout returns a research plan and outreach draft. It does not browse the web or verify companies.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">{([ ["sells", "What do you offer?", "Website design"], ["targets", "Who do you want to reach?", "Independent dentists"], ["location", "Where should you focus?", "Lagos, Nigeria"] ] as const).map(([key, label, placeholder]) => <label key={key} className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">{label}<input value={input[key]} onChange={(event) => setInput((current) => ({ ...current, [key]: event.target.value }))} placeholder={placeholder} maxLength={160} className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label>)}</div>
          <p className="mb-4 mt-4 text-xs leading-5 text-[var(--text-3)]">Avoid entering confidential information. AI-generated suggestions should be reviewed before use.</p>
          <button type="button" disabled={scoutBusy || !input.sells.trim() || !input.targets.trim() || !input.location.trim()} onClick={runScout} className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{scoutBusy ? "Preparing plan…" : "Create plan"}</button>
          {scoutError && <div role="alert" className="mt-5 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] p-4 text-sm text-[var(--text-2)]"><strong className="block text-[var(--text)]">Scout is unavailable</strong><span className="mt-1 block">{scoutError}</span></div>}
          {scoutOutput && <div className="mt-5"><h3 className="text-sm font-semibold">Scout plan</h3><pre className="max-h-[520px] overflow-auto whitespace-pre-wrap rounded-xl border border-[var(--border)] bg-[var(--code-bg)] p-4 font-mono-tech text-xs leading-6">{scoutOutput}</pre></div>}
        </div>
        <aside className="vimsir-card h-fit p-5 sm:p-6"><h2 className="m-0 text-lg font-semibold">Integration status</h2><p className="mb-0 mt-3 text-sm leading-6 text-[var(--text-2)]">Scout uses Gemini through a server-side API route. Add <code className="font-mono-tech">GEMINI_API_KEY</code> to the Vercel project to enable generated plans.</p><Link href="/docs" className="mt-5 inline-flex text-sm font-semibold text-[var(--accent-ink-dark)] no-underline">Read the integration docs →</Link></aside>
      </section> : <section className="grid gap-6 lg:grid-cols-[1fr_.8fr]">
        <div className="vimsir-card p-5 sm:p-7"><h2 className="m-0 text-lg font-semibold">About this agent</h2><p className="mb-0 mt-3 text-sm leading-7 text-[var(--text-2)]">{agent.longDesc}</p></div>
        <div className="vimsir-card h-fit p-5 sm:p-6"><h2 className="m-0 text-lg font-semibold">Access</h2>{existingPurchase ? <div className="mt-3"><p className="text-sm text-[var(--text-2)]">You have active access through a {existingPurchase.kind.toLowerCase()}.</p><Link href="/purchases" className="mt-3 inline-flex text-sm font-semibold text-[var(--accent-ink-dark)] no-underline">View purchase →</Link></div> : hasOnChainListing ? <div className="mt-4 flex flex-col gap-3"><p className="m-0 text-sm text-[var(--text-2)]">{agent.rentPriceUsdc > 0 ? `Rent for ${agent.rentDays} days · ${agent.rentPriceUsdc} USDC` : "Rental unavailable"}</p>{agent.rentPriceUsdc > 0 && <button onClick={() => buy("Rental")} className="rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white">Rent on Devnet</button>}<p className="m-0 text-sm text-[var(--text-2)]">{agent.buyPriceUsdc > 0 ? `Lifetime license · ${agent.buyPriceUsdc} USDC` : "Lifetime license unavailable"}</p>{agent.buyPriceUsdc > 0 && <button onClick={() => buy("License")} className="rounded-xl border border-[var(--border-strong)] px-4 py-3 text-sm font-semibold">Buy license</button>}{!authUser && <Link href="/auth" className="text-sm font-semibold text-[var(--accent-ink-dark)] no-underline">Sign in to continue →</Link>}<a href={solanaExplorerAddressUrl(agent.onchainPubkey)} target="_blank" rel="noreferrer" className="text-xs text-[var(--text-2)] no-underline">View Solana listing ↗</a></div> : <p className="mb-0 mt-3 text-sm leading-6 text-[var(--text-2)]">This agent does not have an active on-chain listing.</p>}</div>
      </section>}
    </div>
  );
}
