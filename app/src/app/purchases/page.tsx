"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FEE_BPS, useVimsir } from "../../components/VimsirProvider";
import { solanaExplorerTxUrl } from "../../../lib/program";
import type { PurchaseRecord } from "../../../lib/types";

type PurchaseFilter = "All" | "In trial" | "Active" | "Refunded" | "Expired";

export default function PurchasesPage() {
  const { agents, purchases, authUser, activeWalletAddress, hasAccess, isTrialOpen, canRefund, canClaim, approvePurchase, refundPurchase, claimAfterWindow, showToast } = useVimsir();
  const [filter, setFilter] = useState<PurchaseFilter>("All");
  const [busyId, setBusyId] = useState<string | null>(null);
  const mine = useMemo(() => purchases.filter((purchase) => activeWalletAddress && (purchase.buyerWallet === activeWalletAddress || purchase.creatorWallet === activeWalletAddress)).filter((purchase) => {
    const access = hasAccess(purchase);
    if (filter === "In trial") return purchase.status === "Escrowed" && isTrialOpen(purchase);
    if (filter === "Active") return purchase.status !== "Refunded" && access && purchase.status !== "Escrowed";
    if (filter === "Refunded") return purchase.status === "Refunded";
    if (filter === "Expired") return purchase.status !== "Refunded" && !access;
    return true;
  }), [purchases, activeWalletAddress, filter, hasAccess, isTrialOpen]);

  const act = async (purchase: PurchaseRecord, action: "approve" | "refund" | "claim") => {
    setBusyId(purchase.id);
    const result = action === "approve" ? await approvePurchase(purchase.id, 5) : action === "refund" ? await refundPurchase(purchase.id) : await claimAfterWindow(purchase.id);
    setBusyId(null);
    showToast(result.ok ? "Devnet transaction confirmed." : result.error || "Transaction failed.");
  };

  if (!authUser) return <div className="mx-auto max-w-[900px] px-4 py-12"><div className="vimsir-card p-6"><h1 className="m-0 text-xl font-semibold">Sign in to view purchases</h1><p className="mb-4 mt-2 text-sm text-[var(--text-2)]">Purchase history is tied to your account and wallet.</p><Link href="/auth" className="inline-flex rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white no-underline">Sign in →</Link></div></div>;

  return <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-7 sm:py-12 lg:px-12">
    <header className="mb-7"><p className="mb-2 text-xs uppercase tracking-[.18em] text-[var(--accent)]">Workspace</p><h1 className="m-0 text-3xl font-semibold tracking-[-.045em]">My purchases</h1><p className="mb-0 mt-2 max-w-2xl text-sm leading-6 text-[var(--text-2)]">Review Devnet escrow transactions linked to your connected wallet.</p></header>
    {!activeWalletAddress && <div className="mb-5 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] p-4 text-sm text-[var(--text-2)]">Connect Phantom from the header to view wallet transactions.</div>}
    <div className="mb-5 flex flex-wrap gap-1.5">{(["All", "In trial", "Active", "Refunded", "Expired"] as const).map((item) => <button key={item} type="button" onClick={() => setFilter(item)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${filter === item ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]" : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-2)]"}`}>{item}</button>)}</div>
    {mine.length === 0 ? <div className="vimsir-card p-6"><h2 className="m-0 text-lg font-semibold">No transactions found</h2><p className="mb-4 mt-2 text-sm text-[var(--text-2)]">When you purchase a listed agent, its escrow record will appear here.</p><Link href="/discover" className="text-sm font-semibold text-[var(--accent-ink-dark)] no-underline">Browse agents →</Link></div> : <div className="flex flex-col gap-3">{mine.map((purchase) => {
      const agent = agents.find((item) => item.id === purchase.listingId);
      const isBuyer = purchase.buyerWallet === activeWalletAddress;
      const claimable = canClaim(purchase);
      const refundable = isBuyer && canRefund(purchase);
      const buyerCanApprove = isBuyer && purchase.status === "Escrowed";
      const builderPayout = purchase.amountUsdc * (1 - FEE_BPS / 10_000);
      return <article key={purchase.id} className="vimsir-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-base font-semibold">{agent?.name || "Agent purchase"}</h2><span className="rounded-md bg-[var(--surface-2)] px-2 py-1 text-xs text-[var(--text-2)]">{purchase.kind}</span><span className="text-xs text-[var(--text-2)]">{purchase.status}</span></div><p className="mb-0 mt-2 text-sm text-[var(--text-2)]">{purchase.kind === "Rental" ? `${purchase.days}-day access` : "Lifetime license"} · {purchase.amountUsdc} USDC · {isBuyer ? "Buyer" : "Builder"}</p><div className="mt-2 flex flex-wrap gap-3 text-xs"><a className="text-[var(--accent-ink-dark)] no-underline" href={solanaExplorerTxUrl(purchase.txSignature || "")} target="_blank" rel="noreferrer">Purchase transaction ↗</a>{purchase.settlementTxSignature && <a className="text-[var(--accent-ink-dark)] no-underline" href={solanaExplorerTxUrl(purchase.settlementTxSignature)} target="_blank" rel="noreferrer">Settlement transaction ↗</a>}</div></div><div className="flex flex-wrap items-center gap-2">{buyerCanApprove && <button disabled={busyId === purchase.id} onClick={() => act(purchase, "approve")} className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50">Approve · release {builderPayout.toFixed(2)} USDC</button>}{refundable && <button disabled={busyId === purchase.id} onClick={() => act(purchase, "refund")} className="rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold disabled:opacity-50">Refund</button>}{!isBuyer && claimable && <button disabled={busyId === purchase.id} onClick={() => act(purchase, "claim")} className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50">Claim {builderPayout.toFixed(2)} USDC</button>}{busyId === purchase.id && <span className="text-xs text-[var(--text-2)]">Waiting for wallet…</span>}</div></article>;
    })}</div>}
    <p className="mt-6 text-xs leading-5 text-[var(--text-3)]">Agent execution and cross-device purchase indexing require the marketplace gateway and indexer, which are not connected yet.</p>
  </div>;
}
