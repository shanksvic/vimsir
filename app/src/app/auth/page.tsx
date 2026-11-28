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
  const {
    supabaseConfigured,
    authLoading,
    authUser,
    accounts,
    agents,
    feed,
    switchAccount,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    linkWalletToAccount,
    showToast
  } = useVimsir();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [siEmail, setSiEmail] = useState("");
  const [siPassword, setSiPassword] = useState("");
  const [suName, setSuName] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suPassword, setSuPassword] = useState("");
  const [suRole, setSuRole] = useState<UserRole>("Buyer");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [sandboxOpen, setSandboxOpen] = useState(false);

  const totalDeals = agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);

  const handleSignInEmail = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    const res = await signInWithEmail(siEmail, siPassword);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || "Unable to sign in. Check your email and password.");
      return;
    }

    showToast(`Signed in as ${res.user?.name || siEmail}`);
    router.push(res.user?.isOrg ? "/builder" : "/discover");
  };

  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (suPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    const res = await signUpWithEmail({
      name: suName,
      email: suEmail,
      password: suPassword,
      role: suRole
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || "Could not create account.");
      return;
    }

    if (res.needsConfirmation) {
      setInfoMsg(
        `Account created for ${suEmail}. Check your inbox to confirm your email address, then sign in.`
      );
      setMode("signin");
      setSiEmail(suEmail);
      setSiPassword("");
      return;
    }

    showToast(`Welcome to Vimsir, ${res.user?.name || suName}!`);
    router.push(suRole === "Builder" ? "/builder" : "/discover");
  };

  return (
    <div className="min-h-[calc(100vh-56px)] grid grid-cols-1 lg:grid-cols-2">
      {/* Left Light Form Panel */}
      <div className="bg-[var(--bg)] px-6 py-10 flex items-center justify-center">
        <div className="w-full max-w-[420px]">
          <Link
            href="/discover"
            className="inline-block mb-4 font-mono-tech text-xs text-[var(--text-2)] hover:text-[var(--text)] no-underline"
          >
            ← back to discover
          </Link>

          {authLoading ? (
            <div className="vimsir-card p-6 text-sm text-[var(--text-2)]">
              Checking active session...
            </div>
          ) : authUser ? (
            <div className="vimsir-card p-6 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`w-10 h-10 flex items-center justify-center font-bold text-sm ${
                    authUser.isOrg
                      ? "rounded-xl bg-[#ede9fe] text-[#5b21b6]"
                      : "rounded-full bg-[var(--accent-bg)] text-[var(--accent-ink-dark)]"
                  }`}
                >
                  {authUser.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-base font-semibold truncate">{authUser.name}</div>
                  <div className="font-mono-tech text-xs text-[var(--text-2)] truncate">
                    {authUser.email} · {authUser.role}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--border)] p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tech text-[var(--text-2)]">AUTH SESSION</span>
                  <span className="font-mono-tech font-semibold text-[var(--verified)]">
                    {authUser.source === "supabase" ? "Supabase Auth" : "Local Sandbox"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-mono-tech text-[var(--text-2)]">PHANTOM WALLET</span>
                  <span className="font-mono-tech truncate">
                    {wallet.publicKey
                      ? `${wallet.publicKey.toBase58().slice(0, 4)}...${wallet.publicKey.toBase58().slice(-4)}`
                      : authUser.walletAddress
                      ? `${authUser.walletAddress.slice(0, 4)}...${authUser.walletAddress.slice(-4)}`
                      : "Not connected"}
                  </span>
                </div>
                {wallet.publicKey && authUser.source === "supabase" && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await linkWalletToAccount();
                      showToast(res.ok ? "Phantom wallet saved to your profile." : res.error || "Failed to link wallet.");
                    }}
                    className="mt-1 w-full py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-medium hover:bg-[var(--bg)]"
                  >
                    Save connected wallet to account
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <WalletMultiButton />
                <Link
                  href={authUser.isOrg ? "/builder" : "/purchases"}
                  className="px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold no-underline"
                >
                  {authUser.isOrg ? "Open Builder Studio →" : "Open My Purchases →"}
                </Link>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  showToast("Signed out.");
                }}
                className="w-full py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-xs font-medium text-[var(--danger)]"
              >
                Sign out
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[9px] p-1 mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-md text-[13px] font-semibold ${
                    mode === "signin"
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                      : "text-[var(--text-2)]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg(null);
                  }}
                  className={`py-1.5 rounded-md text-[13px] font-semibold ${
                    mode === "signup"
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                      : "text-[var(--text-2)]"
                  }`}
                >
                  Create account
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger)]"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="mb-4 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-bg)] px-3.5 py-2.5 text-xs text-[var(--accent-ink-dark)]"
                >
                  {infoMsg}
                </div>
              )}

              {mode === "signin" ? (
                <>
                  <h1 className="text-2xl font-semibold tracking-tight m-0 mb-1.5">Sign in to Vimsir</h1>
                  <p className="text-[13.5px] text-[var(--text-2)] m-0 mb-4">
                    Access your purchases, agent listings, and Devnet checkout. Connect Phantom anytime for on-chain signing.
                  </p>

                  <form onSubmit={handleSignInEmail} className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="signin-email" className="text-xs font-semibold text-[var(--text-2)]">
                        Email
                      </label>
                      <input
                        id="signin-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={siEmail}
                        onChange={(e) => setSiEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="signin-password" className="text-xs font-semibold text-[var(--text-2)]">
                        Password
                      </label>
                      <input
                        id="signin-password"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={siPassword}
                        onChange={(e) => setSiPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold disabled:opacity-50"
                    >
                      {submitting ? "Signing in..." : "Sign in →"}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <h1 className="text-2xl font-semibold tracking-tight m-0 mb-1.5">Create your Vimsir account</h1>
                  <p className="text-[13.5px] text-[var(--text-2)] m-0 mb-4">
                    Choose a Buyer or Agent Builder profile. You can link your Phantom wallet after signing in.
                  </p>

                  <form onSubmit={handleSignUp} className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="signup-name" className="text-xs font-semibold text-[var(--text-2)]">
                        Display name
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={suName}
                        onChange={(e) => setSuName(e.target.value)}
                        placeholder="e.g. Ada Obi"
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="signup-email" className="text-xs font-semibold text-[var(--text-2)]">
                        Email
                      </label>
                      <input
                        id="signup-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={suEmail}
                        onChange={(e) => setSuEmail(e.target.value)}
                        placeholder="ada@studio.dev"
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="signup-password" className="text-xs font-semibold text-[var(--text-2)]">
                        Password (min 6 characters)
                      </label>
                      <input
                        id="signup-password"
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={suPassword}
                        onChange={(e) => setSuPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="signup-role" className="text-xs font-semibold text-[var(--text-2)]">
                        Account role
                      </label>
                      <select
                        id="signup-role"
                        value={suRole}
                        onChange={(e) => setSuRole(e.target.value as UserRole)}
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
                      >
                        <option value="Buyer">Buyer · Rent &amp; license agents</option>
                        <option value="Builder">Builder · List &amp; monetize agents</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold disabled:opacity-50"
                    >
                      {submitting ? "Creating account..." : "Create account →"}
                    </button>
                  </form>
                </>
              )}

              {!supabaseConfigured && (
                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setSandboxOpen((v) => !v)}
                    className="w-full flex items-center justify-between font-mono-tech text-[11px] text-[var(--text-2)] hover:text-[var(--text)]"
                  >
                    <span>LOCAL SANDBOX FALLBACK (NO SUPABASE ENV)</span>
                    <span>{sandboxOpen ? "−" : "+"}</span>
                  </button>

                  {sandboxOpen && (
                    <div className="mt-2.5 flex flex-col gap-2">
                      {accounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            switchAccount(acc.id);
                            showToast(`Signed in to local sandbox as ${acc.name}`);
                            router.push(acc.isOrg ? "/builder" : "/discover");
                          }}
                          className="w-full vimsir-card px-3.5 py-2.5 flex items-center justify-between text-left hover:border-[var(--accent)]"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-7 h-7 flex items-center justify-center font-bold text-xs ${
                                acc.isOrg
                                  ? "rounded-lg bg-[#ede9fe] text-[#5b21b6]"
                                  : "rounded-full bg-[var(--accent-bg)] text-[var(--accent-ink-dark)]"
                              }`}
                            >
                              {acc.name.charAt(0)}
                            </span>
                            <div>
                              <div className="text-[13px] font-semibold leading-tight">{acc.name}</div>
                              <div className="font-mono-tech text-[11px] text-[var(--text-2)]">
                                {acc.email} · {acc.role}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
                            {acc.usdcBalance.toFixed(0)} USDC →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <div className="mt-5 flex items-center gap-2 font-mono-tech text-[11px] text-[var(--text-2)]">
            <span
              className={`w-2 h-2 rounded-full ${
                supabaseConfigured ? "bg-[#10b981]" : "bg-[#f59e0b]"
              }`}
            />
            <span>
              {supabaseConfigured
                ? "Supabase Auth connected · Solana Devnet Phantom supported"
                : "Local sandbox auth · Add NEXT_PUBLIC_SUPABASE_* in .env.local for live auth"}
            </span>
          </div>
        </div>
      </div>

      {/* Right Dark Streaming Panel */}
      <div className="relative bg-[#0a0a0a] text-[#fafafa] px-8 py-12 flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "40px 40px"
          }}
        />
        <div className="relative z-10 max-w-[460px] w-full">
          <div className="inline-flex items-center gap-2 font-mono-tech text-xs bg-[#18181b] border border-[#27272a] text-[#e4e4e7] rounded-full px-3 py-1 mb-4">
            <span className="w-2 h-2 rounded-full bg-[#10b981]" />
            <span>LIVE · DEVNET ESCROW</span>
          </div>
          <h2 className="text-[28px] leading-[1.15] font-semibold tracking-tight m-0 mb-3.5">
            Rent AI agents or monetize your own endpoints.
          </h2>
          <ul className="pl-4 m-0 mb-5 text-[#a1a1aa] text-[13.5px] flex flex-col gap-2">
            <li>
              <strong className="text-[#fafafa]">Account + Wallet security:</strong> Supabase manages your profile &amp; purchases; Phantom signs Solana transactions.
            </li>
            <li>
              <strong className="text-[#fafafa]">Trustless access:</strong> gateway verifies wallet signature and on-chain Purchase PDA before every call.
            </li>
            <li>
              <strong className="text-[#fafafa]">Zero-risk trial:</strong> unused failing agents stay 100% refundable inside the escrow trial window.
            </li>
          </ul>

          <div className="bg-[#111113] border border-[#27272a] rounded-xl p-3.5 mb-4">
            <div className="flex justify-between font-mono-tech text-[11px] mb-2.5">
              <span className="text-[#a1a1aa]">LIVE · MARKETPLACE FEED</span>
              <span className="text-[#10b981]">● streaming</span>
            </div>
            <div className="flex flex-col gap-1.5 font-mono-tech text-[11.5px] text-[#d4d4d8]">
              {feed.slice(0, 4).map((f, i) => (
                <div key={i}>
                  › {f.text} <span className="text-[#71717a]">({f.time})</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#111113] border border-[#27272a] rounded-[10px] p-3">
              <div className="font-mono-tech text-[10.5px] text-[#71717a]">AGENTS</div>
              <div className="font-mono-tech text-lg font-bold">{agents.length}</div>
            </div>
            <div className="bg-[#111113] border border-[#27272a] rounded-[10px] p-3">
              <div className="font-mono-tech text-[10.5px] text-[#71717a]">DEALS</div>
              <div className="font-mono-tech text-lg font-bold">{totalDeals}</div>
            </div>
            <div className="bg-[#111113] border border-[#27272a] rounded-[10px] p-3">
              <div className="font-mono-tech text-[10.5px] text-[#71717a]">FEE</div>
              <div className="font-mono-tech text-lg font-bold">5%</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
