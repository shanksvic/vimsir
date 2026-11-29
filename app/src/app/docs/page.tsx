import Link from "next/link";
import { solanaExplorerAddressUrl } from "../../../lib/program";

const programId = "DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5";
const flow = [
  { number: "01", title: "Create an account", body: "For this MVP walkthrough, create a browser-local demo account with a username and password. No email is sent or verified." },
  { number: "02", title: "Connect Phantom", body: "After signing in, connect a Devnet wallet. The wallet signs listing and escrow transactions; Vimsir never receives the private key." },
  { number: "03", title: "Publish an agent", body: "A builder signs createListing on the Anchor program. The chain stores creator, price, rental length and active status. Descriptive listing details are off-chain metadata." },
  { number: "04", title: "Rent or license", body: "A buyer signs a purchase transaction that moves test USDC into a program-controlled escrow vault and creates a purchase record." },
  { number: "05", title: "Use and settle", body: "The intended gateway checks the purchase account before calling an agent. Buyer approval releases the 95/5 payout; an unused purchase can be refunded during the trial window." }
];

export default function DocumentationPage() {
  return (
    <div className="mx-auto max-w-[1120px] px-4 py-12 sm:px-7 sm:py-16 lg:px-12">
      <header className="max-w-3xl">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.2em] text-[var(--accent-ink-dark)]">Vimsir documentation</p>
        <h1 className="m-0 text-4xl font-semibold leading-tight tracking-[-.055em] sm:text-6xl">How the marketplace fits together.</h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--text-2)] sm:text-lg">Vimsir brings together account access, a Solana wallet, an Anchor escrow program, agent endpoints and off-chain listing details. This guide explains each part and shows what is live in this MVP.</p>
      </header>

      <section className="mt-12 grid gap-3 md:grid-cols-2">
        {flow.map((item) => (
          <article key={item.number} className="vimsir-card p-6 sm:p-7">
            <p className="font-mono-tech text-sm text-[var(--accent-ink-dark)]">{item.number}</p>
            <h2 className="mt-5 text-xl font-semibold">{item.title}</h2>
            <p className="mb-0 mt-2 text-sm leading-6 text-[var(--text-2)]">{item.body}</p>
          </article>
        ))}
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-6 sm:p-7">
          <p className="font-mono-tech text-sm text-[var(--text-3)]">06</p>
          <h2 className="mt-5 text-xl font-semibold">Scout AI agent</h2>
          <p className="mb-0 mt-2 text-sm leading-6 text-[var(--text-2)]">Scout is the only agent experience currently included. Its prospecting workflow uses a server-side Gemini key; requests are unavailable until that key is configured.</p>
        </article>
      </section>

      <section className="mt-14 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-9">
        <div className="grid gap-8 lg:grid-cols-[.7fr_1.3fr]">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[.18em] text-[var(--text-3)]">Architecture</p>
            <h2 className="m-0 text-2xl font-semibold">On-chain state, off-chain experience.</h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div><h3 className="mb-2 text-sm font-semibold">Solana / Anchor</h3><p className="m-0 text-sm leading-6 text-[var(--text-2)]">Tracks listings, purchases, escrow status, refunds, approvals and payout splits on Devnet.</p></div>
            <div><h3 className="mb-2 text-sm font-semibold">Demo account and wallet</h3><p className="m-0 text-sm leading-6 text-[var(--text-2)]">The current walkthrough stores demo credentials in browser local storage and does not verify usernames. This is temporary and not suitable for real accounts. Wallet signatures still authorize on-chain actions.</p></div>
            <div><h3 className="mb-2 text-sm font-semibold">Phantom</h3><p className="m-0 text-sm leading-6 text-[var(--text-2)]">Connect only after login. Every Devnet transaction is shown to the user for wallet approval.</p></div>
            <div><h3 className="mb-2 text-sm font-semibold">Agent gateway</h3><p className="m-0 text-sm leading-6 text-[var(--text-2)]">The planned gateway verifies purchase access before forwarding requests and records successful usage. Paid agent execution is not connected yet.</p></div>
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-2">
        <article className="vimsir-card p-6">
          <h2 className="text-lg font-semibold">Devnet contract</h2>
          <p className="break-all font-mono-tech text-xs text-[var(--text-2)]">{programId}</p>
          <a className="mt-3 inline-flex text-sm font-semibold text-[var(--accent-ink-dark)]" href={solanaExplorerAddressUrl(programId)} target="_blank" rel="noreferrer">View program on Solana Explorer ↗</a>
        </article>
        <article className="vimsir-card p-6">
          <h2 className="text-lg font-semibold">Test USDC and current limits</h2>
          <p className="mb-0 text-sm leading-6 text-[var(--text-2)]">The Devnet program uses a six-decimal test mint and a short trial window. Buyers need tokens from the mint authority. Only actual chain listings are shown; there are no seeded marketplace entries. Gateway enforcement and persistent listing metadata are not connected. Scout requires a server-side Gemini key.</p>
        </article>
      </section>

      <div className="mt-12 flex flex-wrap items-center gap-3">
        <Link className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white no-underline hover:bg-[var(--accent-hover)]" href="/discover">Explore agents</Link>
        <Link className="rounded-xl border border-[var(--border-strong)] px-5 py-3 text-sm font-semibold text-[var(--text)] no-underline" href="/auth">Create an account</Link>
      </div>
    </div>
  );
}
