"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useVimsir } from "../../components/VimsirProvider";

export default function AuthPage() {
  const router = useRouter();
  const { accounts, agents, feed, switchAccount, signUpDemoAccount, showToast } = useVimsir();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [siEmail, setSiEmail] = useState("");
  const [siPassword, setSiPassword] = useState("demo-password");
  const [suName, setSuName] = useState("");
  const [suEmail, setSuEmail] = useState("");
  const [suRole, setSuRole] = useState<"Buyer" | "Builder">("Buyer");

  const totalDeals = agents.reduce((s, a) => s + a.rentalsCount + a.licensesCount, 0);

  const handleSignInEmail = (e: FormEvent) => {
    e.preventDefault();
    const match = accounts.find((a) => a.email.toLowerCase() === siEmail.trim().toLowerCase());
    if (match) {
      switchAccount(match.id);
      showToast(`Signed in as ${match.name}`);
      router.push("/discover");
      return;
    }
    const created = signUpDemoAccount({
      name: siEmail.split("@")[0] || "Demo User",
      email: siEmail,
      isOrg: false
    });
    showToast(`Signed in as ${created.name} (150 Test USDC)`);
    router.push("/discover");
  };

  const handleSignUp = (e: FormEvent) => {
    e.preventDefault();
    const isOrg = suRole === "Builder";
    const created = signUpDemoAccount({ name: suName, email: suEmail, isOrg });
    showToast(`Created ${created.name} with 150 Test USDC!`);
    router.push(isOrg ? "/builder" : "/discover");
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

          <div className="grid grid-cols-2 gap-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-[9px] p-1 mb-5">
            <button
              type="button"
              onClick={() => setMode("signin")}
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
              onClick={() => setMode("signup")}
              className={`py-1.5 rounded-md text-[13px] font-semibold ${
                mode === "signup"
                  ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                  : "text-[var(--text-2)]"
              }`}
            >
              Create account
            </button>
          </div>

          {mode === "signin" ? (
            <>
              <h1 className="text-2xl font-semibold tracking-tight m-0 mb-1.5">Sign in to Vimsir</h1>
              <p className="text-[13.5px] text-[var(--text-2)] m-0 mb-4">
                Pick a pre-funded demo account below or sign in with email.
              </p>

              <div className="flex flex-col gap-2">
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      switchAccount(acc.id);
                      showToast(`Signed in as ${acc.name}`);
                      router.push("/discover");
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

              <div className="flex items-center gap-2.5 my-4 font-mono-tech text-[11px] text-[var(--text-3)]">
                <span className="flex-1 h-px bg-[var(--border)]" />
                <span>OR WITH EMAIL</span>
                <span className="flex-1 h-px bg-[var(--border)]" />
              </div>

              <form onSubmit={handleSignInEmail} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[var(--text-2)]">Work email</label>
                  <input
                    type="email"
                    required
                    value={siEmail}
                    onChange={(e) => setSiEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[var(--text-2)]">Password</label>
                  <input
                    type="password"
                    required
                    value={siPassword}
                    onChange={(e) => setSiPassword(e.target.value)}
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
                >
                  Sign in with email →
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight m-0 mb-1.5">Create a demo account</h1>
              <p className="text-[13.5px] text-[var(--text-2)] m-0 mb-4">
                Generates a simulated Devnet wallet funded with 150.00 Test USDC.
              </p>

              <form onSubmit={handleSignUp} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[var(--text-2)]">Display name</label>
                  <input
                    type="text"
                    required
                    value={suName}
                    onChange={(e) => setSuName(e.target.value)}
                    placeholder="e.g. Ada Obi"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[var(--text-2)]">Work email</label>
                  <input
                    type="email"
                    required
                    value={suEmail}
                    onChange={(e) => setSuEmail(e.target.value)}
                    placeholder="ada@studio.dev"
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[var(--text-2)]">Account type</label>
                  <select
                    value={suRole}
                    onChange={(e) => setSuRole(e.target.value as "Buyer" | "Builder")}
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
                  >
                    <option value="Buyer">Personal · Buyer</option>
                    <option value="Builder">Organization · Agent Builder</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
                >
                  Create account &amp; fund 150 USDC →
                </button>
              </form>
            </>
          )}

          <div className="mt-5 flex items-center gap-2 font-mono-tech text-[11px] text-[var(--text-2)]">
            <span className="w-2 h-2 rounded-full bg-[#10b981]" />
            <span>Solana Devnet · Phantom wallet &amp; demo accounts supported</span>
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
              <strong className="text-[#fafafa]">One account, full flow:</strong> switch seamlessly between Buyer and Builder accounts.
            </li>
            <li>
              <strong className="text-[#fafafa]">Trustless access:</strong> gateway verifies wallet signature and on-chain Purchase PDA.
            </li>
            <li>
              <strong className="text-[#fafafa]">Zero-risk trial:</strong> unused failing agents refund 100% of USDC automatically.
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
