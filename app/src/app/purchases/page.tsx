"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import Link from "next/link";
import { useState } from "react";
import { DEMO_TRIAL_SECS, FEE_BPS, useVimsir } from "../../components/VimsirProvider";
import { invokeAgentViaGateway } from "../../../lib/api";
import { solanaExplorerTxUrl } from "../../../lib/program";
import type { PurchaseRecord } from "../../../lib/types";

export default function PurchasesPage() {
  const wallet = useWallet();
  const {
    agents,
    purchases,
    authUser,
    activeWalletAddress,
    simNowSecs,
    hasAccess,
    isTrialOpen,
    canRefund,
    switchAccount,
    advanceSimClock,
    markPurchaseUsed,
    markPurchaseFailed,
    approvePurchase,
    refundPurchase,
    showToast
  } = useVimsir();

  const [filter, setFilter] = useState<"All" | "In Trial" | "Active" | "Refunded" | "Expired">("All");
  const [invokeTarget, setInvokeTarget] = useState<PurchaseRecord | null>(null);
  const [invokeInput, setInvokeInput] = useState("{}");
  const [scoutInput, setScoutInput] = useState({ sells: "", targets: "", location: "" });
  const [invokeRunning, setInvokeRunning] = useState(false);
  const [invokeTrace, setInvokeTrace] = useState<string[]>([]);
  const [invokeOutput, setInvokeOutput] = useState<{ ok: boolean; text: string } | null>(null);

  const [approveTarget, setApproveTarget] = useState<PurchaseRecord | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  if (!authUser && !activeWalletAddress) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 py-8 sm:py-10">
        <div className="vimsir-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold m-0">Sign in to view your purchases</h2>
            <p className="text-sm text-[var(--text-2)] m-0 mt-1">
              Sign in with your Vimsir account or connect your Phantom wallet on Solana Devnet to manage rentals, licenses, and escrow settlements.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                switchAccount("acc_maya");
                showToast("Loaded Demo Buyer purchases (250 USDC)");
              }}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
            >
              Launch Demo Buyer →
            </button>
            <Link
              href="/auth"
              className="px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] text-sm font-medium no-underline"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const buyerKey = activeWalletAddress || authUser?.id || "";
  const mine = purchases
    .filter((p) => !buyerKey || p.buyerWallet === buyerKey)
    .filter((p) => {
      const access = hasAccess(p);
      if (filter === "In Trial") return p.status === "Escrowed" && access;
      if (filter === "Active") return p.status === "Released" && access;
      if (filter === "Refunded") return p.status === "Refunded";
      if (filter === "Expired") return p.status !== "Refunded" && !access;
      return true;
    });

  const openInvoke = (p: PurchaseRecord) => {
    const a = agents.find((x) => x.id === p.listingId);
    setInvokeTarget(p);
    setInvokeInput(JSON.stringify(a?.defaultInput || {}, null, 2));
    setScoutInput({ sells: String(a?.defaultInput?.sells || ""), targets: String(a?.defaultInput?.targets || ""), location: String(a?.defaultInput?.location || "") });
    setInvokeTrace([]);
    setInvokeOutput(null);
  };

  const runGateway = async () => {
    if (!invokeTarget) return;
    const a = agents.find((x) => x.id === invokeTarget.listingId);
    if (!a) return;

    let parsed: Record<string, unknown>;
    try {
      parsed = invokeTarget.listingId === "scout" ? scoutInput : JSON.parse(invokeInput);
    } catch {
      showToast("Enter valid JSON.");
      return;
    }

    setInvokeRunning(true);
    setInvokeOutput(null);
    setInvokeTrace([
      `1. Checking your demo purchase...`,
      `2. Checking simulated access (${invokeTarget.kind}, ${invokeTarget.status})...`,
      "3. Running the demo agent..."
    ]);

    const res = await invokeAgentViaGateway({
      agent: a,
      purchasePubkey: invokeTarget.onchainPubkey,
      kind: invokeTarget.kind,
      walletPublicKey: activeWalletAddress || undefined,
      signMessage: wallet.signMessage,
      input: parsed
    });

    setInvokeRunning(false);
    if (res.ok) {
      markPurchaseUsed(invokeTarget.id);
      setInvokeTrace([
        "✓ Demo purchase confirmed",
        `✓ Demo access confirmed (${invokeTarget.kind})`,
        `✓ 3. ${res.status} OK (${res.mode}) · Demo usage was recorded`
      ]);
      setInvokeOutput({ ok: true, text: JSON.stringify(res.output, null, 2) });
    } else {
      markPurchaseFailed(invokeTarget.id);
      setInvokeTrace([
        "✓ Demo purchase confirmed",
        `✓ Demo access confirmed (${invokeTarget.kind})`,
        `✕ 3. HTTP ${res.status} — no on-chain transaction was sent (demo mode)`
      ]);
      setInvokeOutput({ ok: false, text: res.error || "Upstream error" });
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 md:px-12 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight m-0 mb-1">My purchases</h1>
          <p className="font-mono-tech text-sm text-[var(--text-2)] m-0">
            Try agents from your demo purchases and explore the approve and refund experience.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              advanceSimClock(125, "Simulated clock advanced +2m (trial windows closed)");
              showToast("Clock +2m: demo trial windows closed (builders can claim).");
            }}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium hover:bg-[var(--surface-2)]"
          >
            ⏩ +2m Trial Window
          </button>
          <button
            type="button"
            onClick={() => {
              advanceSimClock(8 * 86400, "Simulated clock advanced +8d (rentals expired)");
              showToast("Clock +8d: time-pass rentals expired; licenses remain Active.");
            }}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium hover:bg-[var(--surface-2)]"
          >
            ⏩ +8d Expiry
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {(["All", "In Trial", "Active", "Refunded", "Expired"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filter === f
                ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]"
                : "bg-[var(--surface)] text-[var(--text-2)] border-[var(--border)] hover:text-[var(--text)]"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {mine.length === 0 ? (
          <div className="vimsir-card p-5 text-sm text-[var(--text-2)]">
            No purchases in this filter. Visit{" "}
            <Link href="/discover" className="text-[var(--accent)] font-semibold">
              Discover
            </Link>{" "}
            to rent or license an agent.
          </div>
        ) : (
          mine.map((p) => {
            const agent = agents.find((a) => a.id === p.listingId);
            const access = hasAccess(p);
            const refundAllowed = canRefund(p);
            const secsLeft = Math.max(0, p.createdAtSecs + DEMO_TRIAL_SECS - simNowSecs);

            return (
              <div
                key={p.id}
                className="vimsir-card p-4 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center font-bold shrink-0">
                    {agent?.letter || "A"}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold flex items-center gap-2 flex-wrap">
                      <span>{agent?.name || p.listingId}</span>
                      <span className="font-mono-tech text-xs text-[var(--text-2)] font-normal">
                        · {p.kind}
                      </span>
                    </div>
                    <div className="font-mono-tech text-[11.5px] text-[var(--text-2)] mt-0.5 flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                      <span>
                        {p.kind === "Rental" ? `${p.days}d pass` : "Lifetime"} · {p.amountUsdc} USDC ·{" "}
                        {p.firstUsedAtSecs > 0
                          ? "Used in demo"
                          : p.failedAttempt
                          ? "Last call failed (unused)"
                          : "Unused"}
                      </span>
                      {p.txSignature && (
                        <a
                          href={solanaExplorerTxUrl(p.txSignature)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--identity)] hover:underline no-underline"
                        >
                          Explorer ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap sm:justify-end">
                  {p.status === "Refunded" ? (
                    <span className="font-mono-tech text-xs font-medium text-[var(--text-2)]">
                      Refunded
                    </span>
                  ) : !access ? (
                    <>
                      <span className="font-mono-tech text-xs font-medium text-[var(--danger)]">
                        Expired
                      </span>
                      <Link
                        href={`/agents/${p.listingId}`}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] text-xs font-medium no-underline text-[var(--text)]"
                      >
                        Rent again
                      </Link>
                    </>
                  ) : p.status === "Escrowed" ? (
                    <>
                      <span className="font-mono-tech text-xs font-medium text-[var(--warn)]">
                        {isTrialOpen(p) ? `Trial · ${secsLeft}s left` : "Trial ended"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openInvoke(p)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                      >
                        Use agent
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setApproveTarget(p);
                          setRating(5);
                          setReviewText("");
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] text-xs font-medium"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={!refundAllowed}
                        onClick={async () => {
                          const res = await refundPurchase(p.id);
                          showToast(res.ok ? `Refund confirmed for ${p.amountUsdc} USDC.` : res.error || "Refund failed");
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] text-xs font-medium disabled:opacity-40"
                        title={
                          refundAllowed
                            ? "Refund 100% USDC"
                            : "Disabled: already used or trial window expired"
                        }
                      >
                        Refund
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="font-mono-tech text-xs font-medium text-[var(--verified)]">
                        {p.rating ? `Active · ${p.rating}★` : "Active"}
                      </span>
                      <button
                        type="button"
                        onClick={() => openInvoke(p)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                      >
                        Use agent
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Gateway Invoke Modal */}
      {invokeTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-5">
          <div className="vimsir-card max-w-[560px] w-full p-5 sm:p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setInvokeTarget(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]"
              aria-label="Close"
            >
              ✕
            </button>
            <h2 className="text-lg sm:text-xl font-semibold m-0 mb-1 pr-10">
              Gateway: {agents.find((a) => a.id === invokeTarget.listingId)?.name}
            </h2>
            <p className="font-mono-tech text-xs text-[var(--text-2)] m-0 mb-4 break-all">
{invokeTarget.listingId === "scout" ? "Scout · Gemini-powered demo · Verify suggestions before use" : "Sample agent · simulated demo flow"}
            </p>

            {invokeTarget.listingId === "scout" ? (
              <>
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                {([
                  ["sells", "What do you offer?", "e.g. Website design"],
                  ["targets", "Who do you want to reach?", "e.g. Independent dentists"],
                  ["location", "Where should you focus?", "e.g. Lagos, Nigeria"]
                ] as const).map(([key, label, placeholder]) => (
                  <label key={key} className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">
                    {label}
                    <input value={scoutInput[key]} onChange={(event) => setScoutInput((current) => ({ ...current, [key]: event.target.value }))} placeholder={placeholder} maxLength={160} className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" />
                  </label>
                ))}
              </div>
              <p className="mb-4 text-xs leading-5 text-[var(--text-3)]">Your brief is sent to Gemini to create the plan. Don’t include confidential information.</p>
              </>
            ) : (
              <>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--text-2)]">Sample JSON input</label>
                <textarea rows={4} value={invokeInput} onChange={(event) => setInvokeInput(event.target.value)} className="mb-3 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-3 font-mono-tech text-xs" />
              </>
            )}

            <button
              type="button"
              disabled={invokeRunning}
              onClick={runGateway}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold disabled:opacity-50"
            >
              {invokeRunning ? "Generating your plan..." : invokeTarget.listingId === "scout" ? "Run Scout with Gemini →" : "Run demo agent →"}
            </button>

            {invokeTrace.length > 0 && (
              <div className="mt-3.5 bg-[#09090b] border border-[var(--border)] text-[#e4e4e7] rounded-xl p-3 font-mono-tech text-xs flex flex-col gap-1">
                {invokeTrace.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith("✓")
                        ? "text-[#34d399]"
                        : line.startsWith("✕")
                        ? "text-[#f87171]"
                        : ""
                    }
                  >
                    {line}
                  </div>
                ))}
              </div>
            )}

            {invokeOutput && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono-tech text-[11px] text-[var(--text-2)]">
                    {invokeOutput.ok ? "GATEWAY RESPONSE (200 OK)" : "GATEWAY ERROR"}
                  </span>
                  {invokeOutput.ok && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(invokeOutput.text);
                        showToast("Copied response JSON.");
                      }}
                      className="font-mono-tech text-[11px] px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-2)] hover:text-[var(--text)]"
                    >
                      Copy JSON
                    </button>
                  )}
                </div>
                <pre
                  className={`rounded-xl p-3 font-mono-tech text-xs whitespace-pre-wrap max-h-56 overflow-y-auto border ${
                    invokeOutput.ok
                      ? "bg-[var(--surface-2)] border-[var(--border)] text-[var(--text)]"
                      : "bg-[var(--danger-bg)] border-[var(--danger)]/40 text-[var(--danger)]"
                  }`}
                >
                  {invokeOutput.text}
                </pre>

                {invokeTarget.status === "Escrowed" && (
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    {invokeOutput.ok ? (
                      <button
                        type="button"
                        onClick={() => {
                          const target = invokeTarget;
                          setInvokeTarget(null);
                          setApproveTarget(target);
                          setRating(5);
                          setReviewText("");
                        }}
                        className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
                      >
                        Approve &amp; release payout →
                      </button>
                    ) : canRefund(invokeTarget) ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await refundPurchase(invokeTarget.id);
                          showToast(res.ok ? `Refund confirmed for ${invokeTarget.amountUsdc} USDC.` : res.error || "Refund failed");
                          if (res.ok) setInvokeTarget(null);
                        }}
                        className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold"
                      >
                        Claim 100% refund ({invokeTarget.amountUsdc} USDC) →
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Approve & Rating Modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-5">
          <div className="vimsir-card max-w-[480px] w-full p-5 sm:p-6 relative">
            <button
              type="button"
              onClick={() => setApproveTarget(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]"
              aria-label="Close"
            >
              ✕
            </button>
            <h2 className="text-lg sm:text-xl font-semibold m-0 mb-1.5 pr-10">Approve &amp; Release Escrow</h2>
            <p className="text-sm text-[var(--text-2)] m-0 mb-3">
              Releases{" "}
              <strong>
                {(approveTarget.amountUsdc * (1 - FEE_BPS / 10000)).toFixed(2)} USDC
              </strong>{" "}
              to builder and{" "}
              <strong>
                {((approveTarget.amountUsdc * FEE_BPS) / 10000).toFixed(2)} USDC
              </strong>{" "}
              (5%) to treasury.
            </p>

            <div className="grid grid-cols-5 sm:flex gap-2 my-3.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`py-1.5 sm:px-3 rounded-lg font-mono-tech text-xs border ${
                    rating === n
                      ? "border-[var(--accent)] bg-[var(--accent-bg)] text-[var(--accent-ink-dark)] font-bold"
                      : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-2)]"
                  }`}
                >
                  {n} ★
                </button>
              ))}
            </div>

            <input
              type="text"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Optional short review..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm mb-4"
            />

            <button
              type="button"
              onClick={async () => {
                const res = await approvePurchase(approveTarget.id, rating, reviewText);
                if (!res.ok) { showToast(res.error || "Approval failed."); return; }
                setApproveTarget(null);
                showToast("Escrow approval confirmed.");
              }}
              className="w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
            >
              Confirm approve({rating}) →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
