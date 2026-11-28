"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useVimsir } from "../../../components/VimsirProvider";
import { solanaExplorerAddressUrl } from "../../../../lib/program";
import type { PurchaseKind } from "../../../../lib/types";

export default function AgentDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { agents, purchases, authUser, currentAccount, activeWalletAddress, hasAccess, switchAccount, purchaseAgent, showToast } = useVimsir();

  const agent = agents.find((a) => a.id === params.id);
  const [selectedDays, setSelectedDays] = useState(agent?.rentDays || 7);
  const [checkoutKind, setCheckoutKind] = useState<PurchaseKind | null>(null);

  if (!agent) {
    return (
      <div className="max-w-[1240px] mx-auto px-5 md:px-12 py-10">
        <Link
          href="/discover"
          className="inline-block mb-4 font-mono-tech text-xs text-[var(--text-2)] hover:text-[var(--text)] no-underline"
        >
          ← Back to Discover
        </Link>
        <div className="vimsir-card p-6">
          <h1 className="text-lg font-semibold m-0 mb-1">Listing not found</h1>
          <p className="text-sm text-[var(--text-2)] m-0">
            No agent listing matched ID <code className="font-mono-tech">{params.id}</code>.
          </p>
        </div>
      </div>
    );
  }

  const isOnChainListing = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(agent.onchainPubkey);
  const rentTotal = agent.rentPriceUsdc * (isOnChainListing ? 1 : selectedDays);
  const rentalOptions = isOnChainListing ? [agent.rentDays] : [1, 7, 30];
  const rating = agent.ratingCount > 0 ? `${(agent.ratingSum / agent.ratingCount).toFixed(1)}★` : "New";
  const existingPurchase = activeWalletAddress
    ? purchases.find(
        (p) => p.listingId === agent.id && p.buyerWallet === activeWalletAddress && hasAccess(p)
      )
    : undefined;

  const handleConfirmCheckout = async () => {
    if (!checkoutKind) return;
    const res = await purchaseAgent(agent, checkoutKind, selectedDays);
    if (!res.ok) {
      showToast(res.error || "Purchase failed.");
      return;
    }
    setCheckoutKind(null);
    showToast(res.purchase?.txSignature?.startsWith("demoTx")
      ? `Demo checkout complete for ${agent.name}. No payment was sent.`
      : `Transaction confirmed on Solana Devnet.`);
    router.push("/purchases");
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 py-8 sm:py-10">
      <Link
        href="/discover"
        className="inline-block mb-4 font-mono-tech text-xs text-[var(--text-2)] hover:text-[var(--text)] no-underline"
      >
        ← Back to Discover
      </Link>

      <div className="flex items-start sm:items-center gap-3.5">
        <div className="relative shrink-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center font-bold text-lg sm:text-xl">
            {agent.letter}
          </div>
          <span className="w-3 h-3 rounded-full bg-[#10b981] border-2 border-[var(--surface)] absolute -bottom-0.5 -right-0.5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight m-0 break-words">
            {agent.name}
          </h1>
          <div className="mt-1 font-mono-tech text-xs text-[var(--text-2)] flex items-center gap-x-2 gap-y-1 flex-wrap">
            <span>{agent.category}</span>
            <span>·</span>
            <span>Hosted by {agent.builderName}</span>
            <span>·</span>
            <a
              href={solanaExplorerAddressUrl(agent.onchainPubkey)}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--identity)] hover:underline no-underline"
            >
              {isOnChainListing ? "View live Devnet listing" : "Sample listing · Devnet design"}
            </a>
          </div>
        </div>
      </div>

      {/* 4 Metrics Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-6">
        <div className="vimsir-card p-4">
          <div className="font-mono-tech text-[10.5px] uppercase text-[var(--text-3)]">Rentals</div>
          <div className="font-mono-tech text-lg font-bold mt-1">{agent.rentalsCount}</div>
        </div>
        <div className="vimsir-card p-4">
          <div className="font-mono-tech text-[10.5px] uppercase text-[var(--text-3)]">Licenses</div>
          <div className="font-mono-tech text-lg font-bold mt-1">{agent.licensesCount}</div>
        </div>
        <div className="vimsir-card p-4">
          <div className="font-mono-tech text-[10.5px] uppercase text-[var(--text-3)]">Trial Window</div>
          <div className="font-mono-tech text-lg font-bold mt-1">2 min</div>
        </div>
        <div className="vimsir-card p-4">
          <div className="font-mono-tech text-[10.5px] uppercase text-[var(--text-3)]">Reputation</div>
          <div className="font-mono-tech text-lg font-bold mt-1">{rating}</div>
        </div>
      </div>

      {/* 2-Column Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_0.9fr] gap-6 items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <div className="vimsir-card p-5">
            <h3 className="text-base font-semibold m-0 mb-2">Overview</h3>
            <p className="text-sm text-[var(--text-2)] m-0 mb-4 leading-relaxed">{agent.longDesc}</p>
            <div className="font-mono-tech text-xs text-[var(--text-2)] mb-1.5">Sample request input:</div>
            <pre className="m-0 p-3 rounded-lg bg-[var(--surface-2)] font-mono-tech text-xs overflow-x-auto">
              {JSON.stringify(agent.defaultInput, null, 2)}
            </pre>
          </div>

          <div className="vimsir-card p-5">
            <h3 className="text-base font-semibold m-0 mb-3">How payment protection is designed</h3>
            <div className="flex flex-col gap-2.5 text-[13.5px] text-[var(--text-2)]">
              <div>
                <strong className="text-[var(--text)]">Escrow concept:</strong> In the planned live version, USDC would move to PDA{" "}
                <code className="text-xs">[&quot;vault&quot;, purchase]</code>, never directly to the builder.
              </div>
              <div>
                <strong className="text-[var(--text)]">First-use protection:</strong> The live version records{" "}
                <code className="text-xs">first_used_at</code> after a 200 OK response. Unused failing calls stay 100% refundable inside the trial window.
              </div>
              <div>
                <strong className="text-[var(--text)]">Builder claim:</strong> In the live version, if you neither approve nor refund before the window ends, the builder can call{" "}
                <code className="text-xs">claim_after_window</code>.
              </div>
            </div>
          </div>

          <div className="vimsir-card p-5">
            <h3 className="text-base font-semibold m-0 mb-3">
              Buyer reviews ({agent.reviews.length})
            </h3>
            {agent.reviews.length ? (
              <div className="divide-y divide-[var(--border)]">
                {agent.reviews.map((r, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex justify-between text-[13px]">
                      <strong>{r.author}</strong>
                      <span className="font-mono-tech text-xs">{r.rating} ★</span>
                    </div>
                    <p className="text-[13px] text-[var(--text-2)] m-0 mt-0.5">{r.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-[var(--text-2)] m-0">No reviews yet.</p>
            )}
          </div>
        </div>

        {/* Checkout Sidebar */}
        <div className="flex flex-col gap-4 min-w-0">
          {existingPurchase && (
            <div className="vimsir-card p-4 border-[var(--accent)]/40 bg-[var(--accent-bg)]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[11px] uppercase text-[var(--accent-ink-dark)] font-bold">
                  Active {existingPurchase.kind} · {existingPurchase.status}
                </div>
                <div className="text-xs text-[var(--text-2)] mt-0.5">
                  Ready to invoke via gateway.
                </div>
              </div>
              <Link
                href="/purchases"
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold no-underline shrink-0"
              >
                Use now →
              </Link>
            </div>
          )}

          <div className="vimsir-card p-5">
            <div className="font-mono-tech text-[11px] uppercase text-[var(--text-2)]">Rent a time pass</div>
            <div className={`grid gap-2 my-3 ${rentalOptions.length === 1 ? "grid-cols-1" : "grid-cols-3"}`}>
              {rentalOptions.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDays(d)}
                  className={`py-2 rounded-lg text-[13px] font-semibold border ${
                    selectedDays === d
                      ? "border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-ink-dark)]"
                      : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-2)]"
                  }`}
                >
                  {d} {d === 1 ? "day" : "days"}
                </button>
              ))}
            </div>

            <div className="flex justify-between items-baseline mb-3.5">
              <span className="text-sm text-[var(--text-2)]">{isOnChainListing ? "Escrow deposit" : "Demo checkout total"}</span>
              <strong className="font-mono-tech text-[22px]">
                {agent.rentPriceUsdc > 0 ? `${rentTotal} USDC` : "Disabled"}
              </strong>
            </div>

            <button
              type="button"
              disabled={agent.rentPriceUsdc <= 0}
              onClick={() => setCheckoutKind("Rental")}
              className="w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-[13.5px] font-semibold disabled:opacity-45"
            >
              {agent.rentPriceUsdc > 0
                ? `Rent for ${selectedDays} ${selectedDays === 1 ? "day" : "days"} →`
                : "Rental disabled"}
            </button>

            <div className="border-t border-[var(--border)] my-4" />

            <div className="flex justify-between items-baseline mb-3.5">
              <span className="text-sm text-[var(--text-2)]">Lifetime license</span>
              <strong className="font-mono-tech text-lg">
                {agent.buyPriceUsdc > 0 ? `${agent.buyPriceUsdc} USDC` : "Disabled"}
              </strong>
            </div>

            <button
              type="button"
              disabled={agent.buyPriceUsdc <= 0}
              onClick={() => setCheckoutKind("License")}
              className="w-full py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] hover:border-[var(--accent)] text-[var(--text)] text-[13.5px] font-medium disabled:opacity-45"
            >
              {agent.buyPriceUsdc > 0 ? "Buy lifetime license →" : "License disabled"}
            </button>

            <p className="font-mono-tech text-[11px] text-[var(--text-2)] m-0 mt-3.5">
              5% platform fee (500 bps) applies only when payout is released.
            </p>
          </div>

          <div className="vimsir-card p-5">
            <div className="font-mono-tech text-[11px] uppercase text-[var(--text-2)] mb-1.5">
              Endpoint safety
            </div>
            <p className="text-[13px] text-[var(--text-2)] m-0">
              {isOnChainListing
                ? "This listing uses the Devnet escrow program. Agent invocation through an access-checking gateway is still being integrated."
                : "Sample agents use the interactive demo flow. Agent invocation through an access-checking gateway is still being integrated."}
            </p>
          </div>
        </div>
      </div>

      {/* Checkout Confirmation Modal */}
      {checkoutKind && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-5">
          <div className="vimsir-card max-w-[520px] w-full p-5 sm:p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setCheckoutKind(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]"
              aria-label="Close"
            >
              ✕
            </button>
            <h2 className="text-lg sm:text-xl font-semibold m-0 mb-1.5 pr-10">Confirm {checkoutKind} {isOnChainListing ? "Devnet transaction" : "demo checkout"}</h2>
            <p className="text-[13px] text-[var(--text-2)] m-0 mb-4 break-words">
              {currentAccount
                ? `${currentAccount.name} · Balance: ${currentAccount.usdcBalance.toFixed(2)} USDC`
                : authUser
                ? `${authUser.name} (${authUser.email})${activeWalletAddress ? ` · Wallet: ${activeWalletAddress}` : ""}`
                : activeWalletAddress
                ? `Wallet: ${activeWalletAddress}`
                : "Sign in or connect Phantom first."}
            </p>

            <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--border)] p-4 mb-5 flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-2">
                <span>Agent</span>
                <strong>{agent.name}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>Access type</span>
                <strong>
                  {checkoutKind === "Rental" ? `Time pass (${selectedDays}d)` : "Lifetime license"}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span>{isOnChainListing ? "Escrow amount" : "Demo checkout total"}</span>
                <strong className="font-mono-tech">
                  {checkoutKind === "Rental" ? rentTotal : agent.buyPriceUsdc} USDC
                </strong>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-[var(--text-2)] pt-1 border-t border-[var(--border)]">
                <span>Trial window · Platform fee</span>
                <span className="font-mono-tech">{isOnChainListing ? "2 sec Devnet · 5%" : "2 min demo · 5%"}</span>
              </div>
            </div>

            {!authUser && !activeWalletAddress ? (
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutKind(null)}
                  className="px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-medium"
                >
                  Cancel
                </button>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Link
                    href="/auth"
                    className="px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-medium text-center no-underline text-[var(--text)]"
                  >
                    Sign in
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      switchAccount("acc_maya");
                      showToast("Activated Demo Buyer wallet (250 USDC)");
                    }}
                    className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
                  >
                    Use Demo Buyer (250 USDC) →
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutKind(null)}
                  className="px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCheckout}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
                >
                  Complete demo checkout →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
