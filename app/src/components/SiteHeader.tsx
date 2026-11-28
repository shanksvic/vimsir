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
  const { authUser, purchases, activeWalletAddress, hasAccess, signOut, showToast } = useVimsir();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const activePurchasesCount = purchases.filter((purchase) =>
    activeWalletAddress && purchase.buyerWallet === activeWalletAddress && purchase.status !== "Refunded" && hasAccess(purchase)
  ).length;
  const navLinks = [
    { href: "/discover", label: "Discover" },
    { href: "/docs", label: "Documentation" },
    ...(!isLanding && authUser ? [
      { href: "/purchases", label: "My Purchases", badge: activePurchasesCount },
      { href: "/builder", label: "Builder Studio" }
    ] : [])
  ];

  const linkClass = (href: string) => `text-[13.5px] font-medium whitespace-nowrap no-underline transition-colors ${pathname.startsWith(href) ? "text-[var(--text)]" : "text-[var(--text-2)] hover:text-[var(--text)]"}`;

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[var(--border)] bg-[var(--bg)]/90 text-[var(--text)] backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 md:px-10">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setMobileNavOpen((open) => !open)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] md:hidden" aria-label="Toggle navigation" aria-expanded={mobileNavOpen}>{mobileNavOpen ? "✕" : "☰"}</button>
          <Link href="/" className="vimsir-wordmark shrink-0 text-inherit no-underline">vimsir</Link>
        </div>
        <nav className="hidden items-center gap-5 md:flex" aria-label="Primary navigation">
          {navLinks.map((item) => <Link key={item.href} href={item.href} className={linkClass(item.href)}>{item.label}{item.badge ? <span className="ml-1.5 font-mono-tech text-[11px] text-[var(--accent)]">({item.badge})</span> : null}</Link>)}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {authUser && <div className="hidden sm:block"><WalletMultiButton /></div>}
          <div className="relative" ref={menuRef}>
            {authUser ? <button type="button" onClick={() => setMenuOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[13px] font-medium"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-bg)] text-xs font-bold text-[var(--accent-ink-dark)]">{authUser.name.charAt(0).toUpperCase()}</span><span className="hidden sm:inline">{authUser.name.split(" ")[0]}</span><span className="text-[10px] opacity-60">▾</span></button> : <Link href="/auth" className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-semibold text-white no-underline hover:bg-[var(--accent-hover)]">Sign in</Link>}
            {menuOpen && authUser && <div className="vimsir-card absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] p-2 text-[var(--text)] shadow-lg"><div className="px-2.5 py-2"><div className="truncate text-[13px] font-semibold">{authUser.name}</div><div className="truncate font-mono-tech text-[11px] text-[var(--text-2)]">{authUser.email} · {authUser.role}</div><div className="mt-1 truncate font-mono-tech text-[10.5px] text-[var(--text-3)]">{activeWalletAddress ? `Wallet: ${activeWalletAddress}` : "No wallet connected"}</div></div><div className="my-1.5 border-t border-[var(--border)]"/><Link href="/auth" onClick={() => setMenuOpen(false)} className="block rounded-lg px-2.5 py-2 text-[13px] text-[var(--text-2)] no-underline hover:bg-[var(--surface-2)]">Account &amp; wallet settings</Link><div className="my-1.5 border-t border-[var(--border)]"/><button type="button" onClick={async () => { await signOut(); setMenuOpen(false); showToast("Signed out."); router.refresh(); }} className="w-full rounded-lg px-2.5 py-2 text-left text-[13px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--danger)]">Sign out</button></div>}
          </div>
        </div>
      </div>
      {mobileNavOpen && <div className="flex flex-col gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[var(--text)] shadow-lg md:hidden">{navLinks.map((item) => <Link key={item.href} href={item.href} className="flex justify-between py-2 text-sm font-medium text-inherit no-underline"><span>{item.label}</span>{item.badge ? <span className="font-mono-tech text-xs">({item.badge})</span> : null}</Link>)}{authUser && <div className="border-t border-[var(--border)] pt-2.5 sm:hidden"><WalletMultiButton /></div>}</div>}
    </header>
  );
}
