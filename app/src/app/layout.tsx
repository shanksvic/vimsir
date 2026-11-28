import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "../components/SiteHeader";
import { ToastBar } from "../components/ToastBar";
import { VimsirProvider } from "../components/VimsirProvider";
import { WalletContextProvider } from "../components/WalletContextProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vimsir — Discover useful AI agents",
  description:
    "Discover AI agents and creator listings on Solana through Vimsir."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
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
