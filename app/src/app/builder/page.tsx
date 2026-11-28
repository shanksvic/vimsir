"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { FEE_BPS, useVimsir } from "../../components/VimsirProvider";

export default function BuilderPage() {
  const {
    agents,
    purchases,
    authUser,
    activeWalletAddress,
    canClaim,
    switchAccount,
    createListing,
    toggleListingActive,
    claimAfterWindow,
    showToast
  } = useVimsir();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Lead Gen");
  const [description, setDescription] = useState("");
  const [endpointUrl, setEndpointUrl] = useState("https://agent.builder.dev/vimsir");
  const [inputHint, setInputHint] = useState('{"topic": "Solana escrow pitch"}');
  const [rentPrice, setRentPrice] = useState("6");
  const [rentDays, setRentDays] = useState("7");
  const [buyPrice, setBuyPrice] = useState("60");
  const [submitting, setSubmitting] = useState(false);

  const myListings = agents.filter(
    (a) =>
      (activeWalletAddress && a.creatorWallet === activeWalletAddress) ||
      (authUser && (a.creatorWallet === `auth:${authUser.id}` || a.builderName === authUser.name))
  );
  const myIds = new Set(myListings.map((a) => a.id));
  const incomingOrders = purchases.filter((p) => myIds.has(p.listingId));

  const totalRentals = myListings.reduce((s, a) => s + a.rentalsCount, 0);
  const totalLicenses = myListings.reduce((s, a) => s + a.licensesCount, 0);
  const totalEarned = myListings.reduce((s, a) => s + a.totalEarnedUsdc, 0);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createListing({
      name,
      category,
      description,
      endpointUrl,
      inputHint,
      rentPriceUsdc: Number(rentPrice) || 0,
      rentDays: Number(rentDays) || 7,
      buyPriceUsdc: Number(buyPrice) || 0
    });
    setSubmitting(false);

    if (!res.ok) {
      showToast(res.error || "Failed to publish listing.");
      return;
    }

    setName("");
    setDescription("");
    showToast(`Published "${res.listing?.name}"!`);
  };

  return (
    <div className="max-w-[1240px] mx-auto px-5 md:px-12 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight m-0 mb-1">Builder Studio</h1>
          <p className="font-mono-tech text-sm text-[var(--text-2)] m-0">
            Publish an agent on-chain, manage pricing &amp; status, and claim expired-window payouts.
          </p>
        </div>
        <div className="font-mono-tech text-xs text-[var(--text-2)] flex flex-wrap items-center gap-2">
          {authUser ? (
            <span>
              Publishing as <strong>{authUser.name}</strong> ({authUser.role})
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  switchAccount("acc_tunde");
                  showToast("Loaded Demo Builder (Tunde Labs)");
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold"
              >
                Try Demo Builder →
              </button>
              <Link
                href="/auth"
                className="px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] font-medium no-underline"
              >
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="vimsir-card rounded-2xl grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border)] mb-7">
        <div className="p-5">
          <div className="font-mono-tech text-2xl font-bold">{myListings.length}</div>
          <div className="text-xs text-[var(--text-2)] mt-0.5">your listings</div>
        </div>
        <div className="p-5">
          <div className="font-mono-tech text-2xl font-bold">{totalRentals}</div>
          <div className="text-xs text-[var(--text-2)] mt-0.5">rentals sold</div>
        </div>
        <div className="p-5">
          <div className="font-mono-tech text-2xl font-bold">{totalLicenses}</div>
          <div className="text-xs text-[var(--text-2)] mt-0.5">licenses sold</div>
        </div>
        <div className="p-5">
          <div className="font-mono-tech text-2xl font-bold">{totalEarned.toFixed(2)} USDC</div>
          <div className="text-xs text-[var(--text-2)] mt-0.5">net earned</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] gap-6 items-start">
        <form onSubmit={handlePublish} className="vimsir-card p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold m-0">Create a new listing</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setName("CodeReview Pro");
                  setCategory("Dev Tools");
                  setDescription("Reviews Solana Anchor pull requests for signer checks, arithmetic safety, and PDA constraints.");
                  setEndpointUrl("https://agent.builder.dev/codereview");
                  setInputHint('{"repo":"vimsir","pr":42}');
                  setRentPrice("8");
                  setRentDays("7");
                  setBuyPrice("95");
                  showToast("Filled sample agent details.");
                }}
                className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text)]"
              >
                Fill sample
              </button>
              <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]">
                create_listing
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">
                Agent name (≤32 chars)
              </label>
              <input
                type="text"
                maxLength={32}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. PitchDeck AI"
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
              >
                <option value="Lead Gen">Lead Gen</option>
                <option value="Security">Security</option>
                <option value="Sales">Sales</option>
                <option value="Dev Tools">Dev Tools</option>
                <option value="Demo">Demo</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[var(--text-2)]">Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what your agent delivers and what buyers should expect."
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">
                Private Endpoint URL{" "}
                <span className="font-mono-tech text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--warn-bg)] text-[var(--warn)]">
                  listing_secrets
                </span>
              </label>
              <input
                type="url"
                required
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">Sample Input JSON</label>
              <input
                type="text"
                required
                value={inputHint}
                onChange={(e) => setInputHint(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm font-mono-tech"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">Rent (USDC/day)</label>
              <input
                type="number"
                min={0}
                value={rentPrice}
                onChange={(e) => setRentPrice(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">Pass days (1–30)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={rentDays}
                onChange={(e) => setRentDays(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-2)]">Buy license (USDC)</label>
              <input
                type="number"
                min={0}
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Publishing..." : "Sign & publish listing →"}
            </button>
            <span className="font-mono-tech text-[11.5px] text-[var(--text-2)]">
              Set rent or buy to 0 to disable that option.
            </span>
          </div>
        </form>

        <div className="flex flex-col gap-4">
          <div className="vimsir-card p-5">
            <h3 className="text-[15px] font-semibold m-0 mb-3">Your listings</h3>
            {myListings.length === 0 ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-[13px] text-[var(--text-2)] m-0">
                  No listings under this account yet. Publish your first agent on the left or load the demo builder studio.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    switchAccount("acc_tunde");
                    showToast("Loaded Tunde Labs demo listings");
                  }}
                  className="self-start px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium hover:bg-[var(--surface-2)]"
                >
                  Load Tunde Labs listings
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {myListings.map((a) => (
                  <div key={a.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-1.5">
                        <span>{a.name}</span>
                        <span className="font-mono-tech text-[11px] px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]">
                          {a.active ? "Active" : "Paused"}
                        </span>
                      </div>
                      <div className="font-mono-tech text-[11px] text-[var(--text-2)]">
                        {a.rentPriceUsdc}u/day · {a.buyPriceUsdc}u license · {a.totalEarnedUsdc.toFixed(2)} USDC earned
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        toggleListingActive(a.id);
                        showToast(`${a.name} is now ${a.active ? "Paused" : "Active"}.`);
                      }}
                      className="px-3 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium"
                    >
                      {a.active ? "Pause" : "Activate"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="vimsir-card p-5">
            <h3 className="text-[15px] font-semibold m-0 mb-3">Incoming escrow orders</h3>
            {incomingOrders.length === 0 ? (
              <p className="text-[13px] text-[var(--text-2)] m-0">No incoming orders yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {incomingOrders.map((p) => {
                  const a = agents.find((x) => x.id === p.listingId);
                  const payout = p.amountUsdc * (1 - FEE_BPS / 10000);
                  const claimable = canClaim(p);
                  return (
                    <div key={p.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold">
                          {a?.name} <span className="font-mono-tech text-[11px] text-[var(--text-2)]">({p.kind})</span>
                        </div>
                        <div className="font-mono-tech text-[11px] text-[var(--text-2)]">
                          {p.amountUsdc} USDC · {p.status} · {p.firstUsedAtSecs > 0 ? "Used" : "Unused"}
                        </div>
                      </div>
                      {p.status === "Escrowed" ? (
                        <button
                          type="button"
                          disabled={!claimable}
                          onClick={() => {
                            const res = claimAfterWindow(p.id);
                            showToast(res.ok ? `Claimed ${payout.toFixed(2)} USDC!` : res.error || "Blocked");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold disabled:opacity-45"
                        >
                          {claimable ? `Claim ${payout.toFixed(2)}u` : "In trial window"}
                        </button>
                      ) : (
                        <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-2)]">
                          {p.status}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
