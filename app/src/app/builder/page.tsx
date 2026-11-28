"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useVimsir } from "../../components/VimsirProvider";

export default function BuilderPage() {
  const { agents, purchases, authUser, activeWalletAddress, canClaim, createListing, toggleListingActive, claimAfterWindow, showToast } = useVimsir();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Research");
  const [description, setDescription] = useState("");
  const [endpointUrl, setEndpointUrl] = useState("");
  const [inputHint, setInputHint] = useState("");
  const [rentPrice, setRentPrice] = useState("");
  const [rentDays, setRentDays] = useState("7");
  const [buyPrice, setBuyPrice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const myListings = agents.filter((agent) => activeWalletAddress && agent.creatorWallet === activeWalletAddress);
  const listingIds = new Set(myListings.map((agent) => agent.id));
  const incoming = purchases.filter((purchase) => activeWalletAddress && purchase.creatorWallet === activeWalletAddress && listingIds.has(purchase.listingId));

  const publish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSubmitting(true);
    const result = await createListing({ name, category, description, endpointUrl, inputHint, rentPriceUsdc: Number(rentPrice) || 0, rentDays: Number(rentDays) || 1, buyPriceUsdc: Number(buyPrice) || 0 });
    setSubmitting(false);
    if (!result.ok) { showToast(result.error || "Could not create listing."); return; }
    setName(""); setDescription(""); setEndpointUrl(""); setInputHint(""); setRentPrice(""); setBuyPrice("");
    showToast(`On-chain listing created: ${result.listing?.name}`);
  };

  if (!authUser) return <div className="mx-auto max-w-[900px] px-4 py-12"><div className="vimsir-card p-6"><h1 className="m-0 text-xl font-semibold">Sign in to publish agents</h1><p className="mb-4 mt-2 text-sm text-[var(--text-2)]">A builder account and connected Devnet wallet are required.</p><Link href="/auth" className="inline-flex rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white no-underline">Sign in →</Link></div></div>;
  if (!authUser.isOrg) return <div className="mx-auto max-w-[900px] px-4 py-12"><div className="vimsir-card p-6"><h1 className="m-0 text-xl font-semibold">Builder access required</h1><p className="mb-4 mt-2 text-sm text-[var(--text-2)]">Your account is registered as a buyer. Sign up with a Builder role to publish listings.</p><Link href="/auth" className="text-sm font-semibold text-[var(--accent-ink-dark)] no-underline">Account settings →</Link></div></div>;

  return <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-7 sm:py-12 lg:px-12">
    <header className="mb-7"><p className="mb-2 text-xs uppercase tracking-[.18em] text-[var(--accent)]">Creator workspace</p><h1 className="m-0 text-3xl font-semibold tracking-[-.045em]">Builder Studio</h1><p className="mb-0 mt-2 text-sm text-[var(--text-2)]">Publish and manage listings on Solana Devnet.</p></header>
    {!activeWalletAddress && <div className="mb-5 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] p-4 text-sm text-[var(--text-2)]">Connect Phantom after signing in to create an on-chain listing.</div>}
    <div className="mb-7 flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><span className="text-sm text-[var(--text-2)]">Your on-chain listings</span><span className="font-mono-tech text-xl font-semibold">{myListings.length}</span></div>
    <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
      <form onSubmit={publish} className="vimsir-card flex flex-col gap-4 p-5 sm:p-6">
        <div><h2 className="m-0 text-lg font-semibold">Publish an agent</h2><p className="mb-0 mt-1 text-xs text-[var(--text-2)]">Listing metadata is stored off-chain; ownership and pricing are created on-chain.</p></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Agent name<input maxLength={32} required value={name} onChange={(event) => setName(event.target.value)} className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Category<select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal">{["Research", "Security", "Sales", "Development", "Productivity"].map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Description<textarea rows={3} required value={description} onChange={(event) => setDescription(event.target.value)} className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm font-normal" /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Agent endpoint URL<input type="url" required value={endpointUrl} onChange={(event) => setEndpointUrl(event.target.value)} placeholder="https://your-agent.example.com/run" className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Input schema<input type="text" required value={inputHint} onChange={(event) => setInputHint(event.target.value)} placeholder='{"query":"string"}' className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 font-mono-tech text-xs font-normal" /></label></div>
        <div className="grid gap-3 sm:grid-cols-3"><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Rent price (USDC)<input type="number" min={0} step="0.01" value={rentPrice} onChange={(event) => setRentPrice(event.target.value)} className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Access period (days)<input type="number" min={1} max={30} value={rentDays} onChange={(event) => setRentDays(event.target.value)} className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">License (USDC)<input type="number" min={0} step="0.01" value={buyPrice} onChange={(event) => setBuyPrice(event.target.value)} className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label></div>
        <button type="submit" disabled={submitting || !activeWalletAddress} className="self-start rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "Waiting for wallet…" : "Create listing on Devnet"}</button>
      </form>
      <div className="flex flex-col gap-5"><section className="vimsir-card p-5 sm:p-6"><h2 className="m-0 text-lg font-semibold">Your listings</h2>{myListings.length === 0 ? <p className="mb-0 mt-3 text-sm text-[var(--text-2)]">No listings are associated with this wallet.</p> : <div className="mt-3 divide-y divide-[var(--border)]">{myListings.map((agent) => <div key={agent.id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><div className="min-w-0"><p className="m-0 truncate text-sm font-semibold">{agent.name}</p><p className="mb-0 mt-1 text-xs text-[var(--text-2)]">{agent.rentPriceUsdc} USDC rent · {agent.buyPriceUsdc} USDC license</p></div><button type="button" onClick={async () => { const result = await toggleListingActive(agent.id); showToast(result.ok ? "Listing status updated on Devnet." : result.error || "Could not update listing."); }} className="rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs">{agent.active ? "Pause" : "Activate"}</button></div>)}</div>}</section>
        <section className="vimsir-card p-5 sm:p-6"><h2 className="m-0 text-lg font-semibold">Escrow activity</h2>{incoming.length === 0 ? <p className="mb-0 mt-3 text-sm text-[var(--text-2)]">No purchases are associated with your listings.</p> : <div className="mt-3 divide-y divide-[var(--border)]">{incoming.map((purchase) => { const agent = agents.find((item) => item.id === purchase.listingId); return <div key={purchase.id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><div><p className="m-0 text-sm font-semibold">{agent?.name || "Agent listing"}</p><p className="mb-0 mt-1 text-xs text-[var(--text-2)]">{purchase.amountUsdc} USDC · {purchase.status}</p></div>{purchase.status === "Escrowed" && canClaim(purchase) && <button type="button" onClick={async () => { const result = await claimAfterWindow(purchase.id); showToast(result.ok ? "Escrow claim confirmed." : result.error || "Claim failed."); }} className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white">Claim escrow</button>}</div>; })}</div>}</section></div>
    </div>
    <p className="mt-6 text-xs leading-5 text-[var(--text-3)]">The shared listing metadata endpoint is not configured yet. Each listing transaction is recorded on Devnet; its profile stays in this browser until metadata storage is connected.</p>
  </div>;
}
