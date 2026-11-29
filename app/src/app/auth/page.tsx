"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useVimsir } from "../../components/VimsirProvider";
import type { UserRole } from "../../../lib/types";

export default function AuthPage() {
  const router = useRouter();
  const wallet = useWallet();
  const { authLoading, authUser, signInWithEmail, signUpWithEmail, signOut, linkWalletToAccount, showToast } = useVimsir();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("Buyer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const result = mode === "signin"
        ? await signInWithEmail(email, password)
        : await signUpWithEmail({ name, email, password, role });
      if (!result.ok) { setError(result.error || "Authentication failed."); return; }
      showToast(mode === "signin" ? "Signed in." : "Account created.");
      router.push(result.user?.isOrg ? "/builder" : "/discover");
    } catch {
      setError("Could not reach the authentication service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1120px] items-center gap-8 px-4 py-10 sm:px-7 lg:grid-cols-[1fr_.8fr] lg:px-12">
    <section className="vimsir-card mx-auto w-full max-w-[480px] p-5 sm:p-8">
      <Link href="/" className="mb-6 inline-flex text-sm text-[var(--text-2)] no-underline">← Back to Vimsir</Link>
      {authLoading ? <p className="text-sm text-[var(--text-2)]">Checking your account…</p> : authUser ? <div>
        <p className="mb-2 text-xs uppercase tracking-[.18em] text-[var(--accent)]">Demo account</p><h1 className="m-0 text-2xl font-semibold">Welcome, {authUser.name}</h1><p className="mt-2 text-sm text-[var(--text-2)]">{authUser.email} · {authUser.role}</p>
        <div className="my-5 flex flex-wrap items-center gap-3 border-y border-[var(--border)] py-5"><WalletMultiButton /><span className="text-xs text-[var(--text-2)]">Wallet connection is available after sign-in.</span></div>
        {authUser.walletAddress && <p className="mb-4 break-all rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-2)]">Linked wallet: <span className="font-mono text-[var(--text)]">{authUser.walletAddress}</span>{wallet.publicKey?.toBase58() === authUser.walletAddress ? " · connected" : " · connect this wallet to use it"}</p>}
        {wallet.publicKey && <button type="button" onClick={async () => { const result = await linkWalletToAccount(); showToast(result.ok ? "Wallet ownership verified and linked." : result.error || "Could not link wallet."); }} className="mb-4 w-full rounded-xl border border-[var(--border-strong)] px-4 py-2.5 text-sm">{wallet.publicKey.toBase58() === authUser.walletAddress ? "Verify / refresh wallet link" : "Sign to link this wallet"}</button>}
        <button type="button" onClick={async () => { await signOut(); showToast("Signed out."); }} className="w-full rounded-xl border border-[var(--border-strong)] px-4 py-2.5 text-sm text-[var(--text-2)]">Sign out</button>
      </div> : <>
        <p className="mb-2 text-xs uppercase tracking-[.18em] text-[var(--accent)]">Your Vimsir account</p><h1 className="m-0 text-2xl font-semibold tracking-[-.04em]">{mode === "signin" ? "Sign in" : "Create an account"}</h1><p className="mb-6 mt-2 text-sm leading-6 text-[var(--text-2)]">Access your Vimsir workspace. Connect a wallet after signing in when you need to transact.</p>
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1">{(["signin", "signup"] as const).map((item) => <button key={item} type="button" onClick={() => { setMode(item); setError(null); setNotice(null); }} className={`rounded-lg py-2 text-sm font-medium ${mode === item ? "bg-[var(--surface)] text-[var(--text)]" : "text-[var(--text-2)]"}`}>{item === "signin" ? "Sign in" : "Sign up"}</button>)}</div>
        <div role="status" className="mb-5 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] p-4"><p className="m-0 text-sm font-semibold text-[var(--text)]">Demo sign-in</p><p className="mb-0 mt-1 text-xs leading-5 text-[var(--text-2)]">Accounts are stored in this browser for the MVP walkthrough. Use any username and password; no email is sent or verified. This temporary demo flow is not secure for real accounts.</p></div>
        {error && <p role="alert" className="mb-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)]">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-bg)] p-3 text-sm text-[var(--accent-ink-dark)]">{notice}</p>}
        <form onSubmit={submit} className="flex flex-col gap-4">
          {mode === "signup" && <><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Display name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label><label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Account type<select value={role} onChange={(event) => setRole(event.target.value as UserRole)} className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal"><option value="Buyer">Buyer</option><option value="Builder">Builder</option></select></label></>}
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Username<input type="text" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" minLength={3} required className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[var(--text-2)]">Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} autoComplete={mode === "signin" ? "current-password" : "new-password"} required className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-normal" /></label>
          <button type="submit" disabled={submitting} className="mt-1 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
        </form>
      </>}
    </section>
    <aside className="mx-auto max-w-[480px] px-2 lg:px-8"><p className="mb-3 text-xs uppercase tracking-[.18em] text-[var(--accent)]">Account and wallet</p><h2 className="m-0 text-2xl font-semibold tracking-[-.04em]">One account. Wallet access when you need it.</h2><p className="mb-0 mt-3 text-sm leading-7 text-[var(--text-2)]">Demo accounts persist in this browser. Phantom signs Solana transactions separately. Connecting a wallet never shares its private key with Vimsir.</p><Link href="/docs" className="mt-6 inline-flex text-sm font-semibold text-[var(--accent-ink-dark)] no-underline">Read the integration guide →</Link></aside>
  </div>;
}
