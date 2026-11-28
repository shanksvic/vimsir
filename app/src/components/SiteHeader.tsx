"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useVimsir } from "./VimsirProvider";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const isLanding = pathname === "/";
  const {
    theme,
    toggleTheme,
    authUser,
    accounts,
    currentAccount,
    purchases,
    activeWalletAddress,
    hasAccess,
    switchAccount,
    signOut,
    airdropTestUsdc,
    resetDemoState,
    showToast
  } = useVimsir();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const activePurchasesCount = purchases.filter(
    (p) =>
      activeWalletAddress &&
      p.buyerWallet === activeWalletAddress &&
      p.status !== "Refunded" &&
      hasAccess(p)
  ).length;

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/purchases", label: "My Purchases", badge: activePurchasesCount },
    { href: "/builder", label: "Builder Studio" }
  ];

  return (
    <>
      {isLanding && !noticeDismissed && (
        <div className="bg-[#18181b] text-[#e4e4e7] border-b border-white/10 text-xs">
          <div className="max-w-[1240px] mx-auto px-5 md:px-10 py-2 flex items-center justify-between gap-3">
            <span>
              <strong>Solana Devnet</strong> · Escrow-protected AI agent marketplace — browse agents freely, then sign in or connect Phantom to transact.
            </span>
            <button
              type="button"
              onClick={() => setNoticeDismissed(true)}
              className="text-[#a1a1aa] hover:text-white px-1.5"
              aria-label="Dismiss notice"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <header
        className={`h-14 sticky top-0 z-40 transition-colors ${
          isLanding
            ? "bg-[#2d2d2d] text-white border-b border-white/10"
            : "border-b border-[var(--border)] backdrop-blur-md bg-[var(--bg)]/90 text-[var(--text)]"
        }`}
      >
        <div className="max-w-[1240px] h-full mx-auto px-5 md:px-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className={`md:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border ${
                isLanding
                  ? "bg-white/10 border-white/15 text-white"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)]"
              }`}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? "✕" : "☰"}
            </button>

            <Link href="/" className="inline-flex items-center gap-2.5 shrink-0 no-underline text-inherit">
              <span
                className={`w-7 h-7 rounded flex items-center justify-center ${
                  isLanding ? "bg-white text-[#18181b]" : "bg-[var(--text)] text-[var(--bg)]"
                }`}
              >
                <svg width="15" height="15" viewBox="0 0 18 18" fill="none">
                  <path
                    d="M3.5 4.5L9 13.5L14.5 4.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="text-[19px] font-medium tracking-tight whitespace-nowrap">
                vimsir<span className="opacity-45 mx-0.5">—</span>market
              </span>
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-5" aria-label="Primary">
            {navLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href) || (item.href === "/discover" && pathname.startsWith("/agents"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-[13.5px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                    isLanding
                      ? active
                        ? "text-white"
                        : "text-white/70 hover:text-white"
                      : active
                      ? "text-[var(--text)]"
                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.label}
                  {item.badge ? (
                    <span className="font-mono-tech text-[11px] text-[var(--accent)]">({item.badge})</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 font-mono-tech text-[11.5px] px-2.5 py-1 rounded-full border ${
                isLanding
                  ? "bg-white/10 border-white/15 text-[#e4e4e7]"
                  : "bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-2)]"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              Devnet
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border whitespace-nowrap ${
                isLanding
                  ? "bg-white/10 border-white/15 text-white hover:bg-white/15"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)]"
              }`}
              title="Toggle Light / Dark theme"
            >
              <span>{theme === "dark" ? "☾" : "☀"}</span>
              <span className="hidden sm:inline">{theme === "dark" ? "Dark" : "Light"}</span>
            </button>

            <div className="hidden sm:block">
              <WalletMultiButton />
            </div>

            <div className="relative" ref={menuRef}>
              {authUser ? (
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className={`inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-lg border text-[13px] font-medium whitespace-nowrap ${
                    isLanding
                      ? "bg-white/12 border-white/20 text-white"
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)]"
                  }`}
                >
                  <span
                    className={`w-7 h-7 flex items-center justify-center font-bold text-xs ${
                      authUser.isOrg
                        ? "rounded-lg bg-[#ede9fe] text-[#5b21b6]"
                        : "rounded-full bg-[var(--accent-bg)] text-[var(--accent-ink-dark)]"
                    }`}
                  >
                    {authUser.name.charAt(0).toUpperCase()}
                  </span>
                  <span>{authUser.name.split(" ")[0]}</span>
                  {currentAccount ? (
                    <span className="font-mono-tech text-[11.5px] text-[#10b981]">
                      {currentAccount.usdcBalance.toFixed(0)} USDC
                    </span>
                  ) : (
                    <span className="font-mono-tech text-[11px] opacity-75">
                      {authUser.role}
                    </span>
                  )}
                  <span className="text-[10px] opacity-60">▾</span>
                </button>
              ) : (
                <Link
                  href="/auth"
                  className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap no-underline ${
                    isLanding ? "bg-white text-[#0a0a0a]" : "bg-[var(--accent)] text-white"
                  }`}
                >
                  Sign in
                </Link>
              )}

              {menuOpen && authUser && (
                <div className="absolute right-0 mt-2 w-72 vimsir-card p-2 shadow-lg z-50 text-[var(--text)]">
                  <div className="px-2.5 py-2">
                    <div className="text-[13px] font-semibold leading-tight truncate">{authUser.name}</div>
                    <div className="font-mono-tech text-[11px] text-[var(--text-2)] truncate">
                      {authUser.email} · {authUser.role}
                    </div>
                    <div className="font-mono-tech text-[10.5px] text-[var(--text-3)] mt-1 truncate">
                      {activeWalletAddress ? `Wallet: ${activeWalletAddress}` : "No wallet connected"}
                    </div>
                  </div>

                  <div className="border-t border-[var(--border)] my-1.5" />

                  <Link
                    href="/auth"
                    onClick={() => setMenuOpen(false)}
                    className="block w-full text-left px-2.5 py-2 rounded-lg text-[13px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] no-underline"
                  >
                    Account &amp; Wallet settings
                  </Link>
                  <Link
                    href={authUser.isOrg ? "/builder" : "/purchases"}
                    onClick={() => setMenuOpen(false)}
                    className="block w-full text-left px-2.5 py-2 rounded-lg text-[13px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] no-underline"
                  >
                    {authUser.isOrg ? "Open Builder Studio" : "Open My Purchases"}
                  </Link>

                  {authUser.source === "demo" && (
                    <>
                      <div className="border-t border-[var(--border)] my-1.5" />
                      <div className="font-mono-tech text-[10.5px] uppercase tracking-wider text-[var(--text-3)] px-2.5 py-1">
                        Local Sandbox
                      </div>
                      {accounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            switchAccount(acc.id);
                            setMenuOpen(false);
                            showToast(`Switched sandbox account to ${acc.name}`);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-2)] text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{acc.name}</div>
                            <div className="font-mono-tech text-[10.5px] text-[var(--text-2)]">
                              {acc.role} · {acc.usdcBalance.toFixed(0)} USDC
                            </div>
                          </div>
                          <span className="text-xs">{acc.id === currentAccount?.id ? "✓" : ""}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          airdropTestUsdc(100);
                          showToast("Airdropped +100 Test USDC");
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                      >
                        + Airdrop 100 Test USDC
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetDemoState();
                          setMenuOpen(false);
                          showToast("Sandbox data reset.");
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                      >
                        ↺ Reset sandbox data
                      </button>
                    </>
                  )}

                  <div className="border-t border-[var(--border)] my-1.5" />
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      setMenuOpen(false);
                      showToast("Signed out.");
                      router.refresh();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-[13px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--danger)]"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {mobileNavOpen && (
          <div
            className={`md:hidden border-b px-5 py-3 flex flex-col gap-2 ${
              isLanding
                ? "bg-[#242424] border-white/10 text-white"
                : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)]"
            }`}
          >
            {navLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href) || (item.href === "/discover" && pathname.startsWith("/agents"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`py-1.5 text-sm font-medium no-underline flex items-center justify-between ${
                    active ? "text-[var(--accent)]" : "text-inherit"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge ? <span className="font-mono-tech text-xs">({item.badge})</span> : null}
                </Link>
              );
            })}
            <div className="pt-2 border-t border-[var(--border)]/40 sm:hidden">
              <WalletMultiButton />
            </div>
          </div>
        )}
      </header>
    </>
  );
}
