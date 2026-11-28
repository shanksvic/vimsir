import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "../components/SiteHeader";
import { ToastBar } from "../components/ToastBar";
import { VimsirProvider } from "../components/VimsirProvider";
import { WalletContextProvider } from "../components/WalletContextProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vimsir — Rent or buy AI agents in USDC",
  description:
    "Solana Devnet marketplace where builders list AI agents and buyers rent time passes or buy lifetime licenses in USDC with Anchor escrow."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <body>
        <WalletContextProvider>
          <VimsirProvider>
            <SiteHeader />
            <main>{children}</main>
            <ToastBar />
          </VimsirProvider>
        </WalletContextProvider>
      </body>
    </html>
  );
}
