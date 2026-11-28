"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { fetchLiveListings, saveListingMetadata } from "../../lib/api";
import { isOnChainConfigured } from "../../lib/program";
import type {
  AgentListing,
  DemoAccount,
  PurchaseKind,
  PurchaseRecord
} from "../../lib/types";

const STORAGE_KEY = "vimsir_live_app_v1";
export const FEE_BPS = 500; // 5%
export const DEMO_TRIAL_SECS = 120; // 2 min demo trial window

interface PersistedState {
  theme: "light" | "dark";
  simNowSecs: number;
  currentUserId: string | null;
  accounts: DemoAccount[];
  agents: AgentListing[];
  purchases: PurchaseRecord[];
  feed: { time: string; text: string }[];
}

function buildSeedState(): PersistedState {
  const now = Math.floor(Date.now() / 1000);
  return {
    theme: "light",
    simNowSecs: now,
    currentUserId: "acc_maya",
    accounts: [
      {
        id: "acc_maya",
        name: "Maya Chen",
        email: "maya@acme.co",
        role: "Buyer · Personal",
        isOrg: false,
        wallet: "7xKp9mQ2vR4bN8cE1dF3gH5jL7kM9nP2qR4sT6uV8wX",
        usdcBalance: 250
      },
      {
        id: "acc_tunde",
        name: "Tunde Labs",
        email: "tunde@vimsir.dev",
        role: "Builder · Organization",
        isOrg: true,
        wallet: "4nVb2wRz8yK1mP5qS7tU9vW3xY6zA2bC4dE8fG1hJ3kL",
        usdcBalance: 410
      }
    ],
    agents: [
      {
        id: "scout",
        onchainPubkey: "LstScout11111111111111111111111111111111111",
        listingId: 1,
        creatorWallet: "4nVb2wRz8yK1mP5qS7tU9vW3xY6zA2bC4dE8fG1hJ3kL",
        builderName: "Tunde Labs",
        letter: "S",
        name: "Scout",
        category: "Lead Gen",
        shortDesc:
          "Finds matching local businesses via Firecrawl, flags missing/weak websites, and scores top 10 leads.",
        longDesc:
          "Scout searches and scrapes matching local businesses with Firecrawl, flags missing or outdated websites, and returns the top 10 ranked leads with confidence scores.",
        inputHint: '{"sells":"SEO websites","targets":"dentists","location":"Lagos"}',
        defaultInput: { sells: "SEO websites", targets: "dentists", location: "Lagos" },
        rentPriceUsdc: 5,
        oldRentPriceUsdc: 8,
        rentDays: 7,
        buyPriceUsdc: 120,
        active: true,
        verified: true,
        onchainVerified: true,
        rentalsCount: 14,
        licensesCount: 5,
        ratingSum: 24,
        ratingCount: 5,
        totalEarnedUsdc: 285,
        failsDemo: false,
        reviews: [
          { author: "Maya Chen", rating: 5, text: "Returned 10 solid dental leads in 14 seconds." },
          { author: "Kola Dev", rating: 5, text: "Clean JSON output and accurate website checks." }
        ]
      },
      {
        id: "echo",
        onchainPubkey: "LstEcho222222222222222222222222222222222222",
        listingId: 2,
        creatorWallet: "4nVb2wRz8yK1mP5qS7tU9vW3xY6zA2bC4dE8fG1hJ3kL",
        builderName: "Tunde Labs",
        letter: "E",
        name: "Echo (Broken Demo)",
        category: "Demo",
        shortDesc:
          "Deliberately failing demo agent (returns 502) so you can test unused escrow refunds.",
        longDesc:
          "Echo always fails upstream. Use it to verify that Vimsir's oracle never calls mark_used on failed requests, keeping your 100% USDC refund unlocked inside the trial window.",
        inputHint: '{"ping":"test failure path"}',
        defaultInput: { ping: "test failure path" },
        rentPriceUsdc: 1,
        rentDays: 1,
        buyPriceUsdc: 10,
        active: true,
        verified: false,
        onchainVerified: true,
        rentalsCount: 6,
        licensesCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        totalEarnedUsdc: 0,
        failsDemo: true,
        reviews: []
      },
      {
        id: "auditor",
        onchainPubkey: "LstAudit33333333333333333333333333333333333",
        listingId: 3,
        creatorWallet: "9pLm6kYt11111111111111111111111111111111111",
        builderName: "SolGuard",
        letter: "A",
        name: "AnchorWatch",
        category: "Security",
        shortDesc:
          "Audits Anchor Rust instructions for missing signer checks, PDA collisions, and unchecked math.",
        longDesc:
          "Automated static & heuristic security reviewer tailored for Solana Anchor programs. Checks signer constraints, vault authority seeds, and terminal state transitions.",
        inputHint: '{"instruction":"approve","checks":["signer","checked_math"]}',
        defaultInput: { instruction: "approve", checks: ["signer", "checked_math"] },
        rentPriceUsdc: 9,
        oldRentPriceUsdc: 14,
        rentDays: 7,
        buyPriceUsdc: 180,
        active: true,
        verified: true,
        onchainVerified: true,
        rentalsCount: 19,
        licensesCount: 8,
        ratingSum: 48,
        ratingCount: 10,
        totalEarnedUsdc: 812.25,
        failsDemo: false,
        reviews: [
          { author: "Tunde Labs", rating: 5, text: "Caught a missing has_one constraint before devnet deploy." }
        ]
      },
      {
        id: "copyforge",
        onchainPubkey: "LstCopy444444444444444444444444444444444444",
        listingId: 4,
        creatorWallet: "2wQa8zXc11111111111111111111111111111111111",
        builderName: "Studio K",
        letter: "C",
        name: "CopyForge",
        category: "Sales",
        shortDesc:
          "Generates high-converting SaaS hero copy and outbound email sequences. Rent-only listing (buy = 0).",
        longDesc:
          "Turn product briefs into landing copy and cold outreach tailored to your buyer persona. Demonstrates a rent-only listing where buy_price is set to 0.",
        inputHint: '{"product":"Vimsir","audience":"Indie AI builders"}',
        defaultInput: { product: "Vimsir", audience: "Indie AI builders" },
        rentPriceUsdc: 4,
        rentDays: 7,
        buyPriceUsdc: 0,
        active: true,
        verified: true,
        onchainVerified: false,
        rentalsCount: 11,
        licensesCount: 0,
        ratingSum: 36,
        ratingCount: 8,
        totalEarnedUsdc: 152,
        failsDemo: false,
        reviews: []
      }
    ],
    purchases: [
      {
        id: "pur_1",
        onchainPubkey: "PurScoutTrial111111111111111111111111111111",
        listingId: "scout",
        listingPubkey: "LstScout11111111111111111111111111111111111",
        buyerWallet: "7xKp9mQ2vR4bN8cE1dF3gH5jL7kM9nP2qR4sT6uV8wX",
        creatorWallet: "4nVb2wRz8yK1mP5qS7tU9vW3xY6zA2bC4dE8fG1hJ3kL",
        kind: "Rental",
        days: 7,
        amountUsdc: 35,
        status: "Escrowed",
        createdAtSecs: now - 30,
        expiresAtSecs: now + 7 * 86400 - 30,
        firstUsedAtSecs: 0,
        rating: 0,
        failedAttempt: false
      },
      {
        id: "pur_2",
        onchainPubkey: "PurAuditLic22222222222222222222222222222222",
        listingId: "auditor",
        listingPubkey: "LstAudit33333333333333333333333333333333333",
        buyerWallet: "7xKp9mQ2vR4bN8cE1dF3gH5jL7kM9nP2qR4sT6uV8wX",
        creatorWallet: "9pLm6kYt11111111111111111111111111111111111",
        kind: "License",
        days: 0,
        amountUsdc: 180,
        status: "Released",
        createdAtSecs: now - 4 * 86400,
        expiresAtSecs: 0,
        firstUsedAtSecs: now - 4 * 86400 + 45,
        rating: 5,
        failedAttempt: false
      },
      {
        id: "pur_3",
        onchainPubkey: "PurEchoRef333333333333333333333333333333333",
        listingId: "echo",
        listingPubkey: "LstEcho222222222222222222222222222222222222",
        buyerWallet: "7xKp9mQ2vR4bN8cE1dF3gH5jL7kM9nP2qR4sT6uV8wX",
        creatorWallet: "4nVb2wRz8yK1mP5qS7tU9vW3xY6zA2bC4dE8fG1hJ3kL",
        kind: "Rental",
        days: 1,
        amountUsdc: 1,
        status: "Refunded",
        createdAtSecs: now - 3600,
        expiresAtSecs: now + 86400 - 3600,
        firstUsedAtSecs: 0,
        rating: 0,
        failedAttempt: true
      }
    ],
    feed: [
      { time: "just now", text: "Scout rented (7d pass · 35 USDC) -> Escrowed" },
      { time: "2m ago", text: "Echo 502 error -> mark_used skipped -> Refunded 1 USDC" },
      { time: "14m ago", text: "AnchorWatch License (180 USDC) -> Approved 5★" }
    ]
  };
}

interface VimsirContextValue {
  theme: "light" | "dark";
  toggleTheme: () => void;
  onChainReady: boolean;
  simNowSecs: number;
  accounts: DemoAccount[];
  currentAccount: DemoAccount | null;
  activeWalletAddress: string | null;
  agents: AgentListing[];
  purchases: PurchaseRecord[];
  feed: { time: string; text: string }[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  switchAccount: (id: string | null) => void;
  signUpDemoAccount: (params: { name: string; email: string; isOrg: boolean }) => DemoAccount;
  airdropTestUsdc: (amount?: number) => void;
  resetDemoState: () => void;
  advanceSimClock: (seconds: number, note: string) => void;
  hasAccess: (p: PurchaseRecord) => boolean;
  isTrialOpen: (p: PurchaseRecord) => boolean;
  canRefund: (p: PurchaseRecord) => boolean;
  canClaim: (p: PurchaseRecord) => boolean;
  purchaseAgent: (agent: AgentListing, kind: PurchaseKind, days: number) => { ok: boolean; error?: string; purchase?: PurchaseRecord };
  markPurchaseUsed: (purchaseId: string) => void;
  markPurchaseFailed: (purchaseId: string) => void;
  approvePurchase: (purchaseId: string, rating: number, reviewText?: string) => void;
  refundPurchase: (purchaseId: string) => { ok: boolean; error?: string };
  claimAfterWindow: (purchaseId: string) => { ok: boolean; error?: string };
  createListing: (input: {
    name: string;
    category: string;
    description: string;
    endpointUrl: string;
    inputHint: string;
    rentPriceUsdc: number;
    rentDays: number;
    buyPriceUsdc: number;
  }) => Promise<{ ok: boolean; error?: string; listing?: AgentListing }>;
  toggleListingActive: (agentId: string) => void;
}

const VimsirContext = createContext<VimsirContextValue | null>(null);

export function VimsirProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const [state, setState] = useState<PersistedState>(() => buildSeedState());
  const [hydrated, setHydrated] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && Array.isArray(parsed.agents) && Array.isArray(parsed.accounts)) {
          setState(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-theme", state.theme);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state, hydrated]);

  // Attempt to load live listings from teammates' API/Supabase if available
  useEffect(() => {
    let active = true;
    fetchLiveListings().then((live) => {
      if (!active || !live || live.length === 0) return;
      setState((prev) => {
        const existingKeys = new Set(prev.agents.map((a) => a.onchainPubkey));
        const merged = [...prev.agents];
        for (const item of live) {
          if (!existingKeys.has(item.onchainPubkey)) merged.unshift(item);
        }
        return { ...prev, agents: merged };
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3400);
  }, []);

  const currentAccount = useMemo(
    () => state.accounts.find((a) => a.id === state.currentUserId) || null,
    [state.accounts, state.currentUserId]
  );

  const activeWalletAddress = useMemo(() => {
    if (wallet.publicKey) return wallet.publicKey.toBase58();
    return currentAccount ? currentAccount.wallet : null;
  }, [wallet.publicKey, currentAccount]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === "light" ? "dark" : "light" }));
  }, []);

  const switchAccount = useCallback((id: string | null) => {
    setState((prev) => ({ ...prev, currentUserId: id }));
  }, []);

  const signUpDemoAccount = useCallback(
    ({ name, email, isOrg }: { name: string; email: string; isOrg: boolean }) => {
      const created: DemoAccount = {
        id: `acc_${Date.now().toString(36)}`,
        name: name.trim(),
        email: email.trim(),
        role: isOrg ? "Builder · Organization" : "Buyer · Personal",
        isOrg,
        wallet: `${name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4) || "Vims"}8mDevnet${Date.now().toString(36).slice(-4)}`,
        usdcBalance: 150
      };
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, created],
        currentUserId: created.id,
        feed: [{ time: "just now", text: `New account ${created.name} funded with 150 Test USDC` }, ...prev.feed].slice(0, 12)
      }));
      return created;
    },
    []
  );

  const airdropTestUsdc = useCallback((amount = 100) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === prev.currentUserId ? { ...a, usdcBalance: a.usdcBalance + amount } : a
      )
    }));
  }, []);

  const resetDemoState = useCallback(() => {
    const fresh = buildSeedState();
    setState(fresh);
  }, []);

  const advanceSimClock = useCallback((seconds: number, note: string) => {
    setState((prev) => ({
      ...prev,
      simNowSecs: prev.simNowSecs + seconds,
      feed: [{ time: "just now", text: note }, ...prev.feed].slice(0, 12)
    }));
  }, []);

  const hasAccess = useCallback(
    (p: PurchaseRecord) => {
      if (p.status === "Refunded") return false;
      if (p.kind === "License") return true;
      return state.simNowSecs < p.expiresAtSecs;
    },
    [state.simNowSecs]
  );

  const isTrialOpen = useCallback(
    (p: PurchaseRecord) => p.status === "Escrowed" && state.simNowSecs <= p.createdAtSecs + DEMO_TRIAL_SECS,
    [state.simNowSecs]
  );

  const canRefund = useCallback(
    (p: PurchaseRecord) => isTrialOpen(p) && p.firstUsedAtSecs === 0,
    [isTrialOpen]
  );

  const canClaim = useCallback(
    (p: PurchaseRecord) => p.status === "Escrowed" && state.simNowSecs > p.createdAtSecs + DEMO_TRIAL_SECS,
    [state.simNowSecs]
  );

  const purchaseAgent = useCallback(
    (agent: AgentListing, kind: PurchaseKind, days: number) => {
      if (!currentAccount && !wallet.publicKey) {
        return { ok: false, error: "Sign in or connect Phantom first." };
      }
      const amount = kind === "Rental" ? agent.rentPriceUsdc * days : agent.buyPriceUsdc;
      if (amount <= 0) return { ok: false, error: "Option unavailable for this listing." };
      if (currentAccount && currentAccount.usdcBalance < amount) {
        return { ok: false, error: `Insufficient Test USDC (${currentAccount.usdcBalance.toFixed(2)} < ${amount}).` };
      }

      const buyer = activeWalletAddress || "7xKp9mQ2";
      const purchase: PurchaseRecord = {
        id: `pur_${Date.now().toString(36)}`,
        onchainPubkey: `Pur${Date.now().toString(36)}Devnet`,
        listingId: agent.id,
        listingPubkey: agent.onchainPubkey,
        buyerWallet: buyer,
        creatorWallet: agent.creatorWallet,
        kind,
        days: kind === "Rental" ? days : 0,
        amountUsdc: amount,
        status: "Escrowed",
        createdAtSecs: state.simNowSecs,
        expiresAtSecs: kind === "Rental" ? state.simNowSecs + days * 86400 : 0,
        firstUsedAtSecs: 0,
        rating: 0,
        failedAttempt: false,
        txSignature: `demoTx${Date.now().toString(36)}`
      };

      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === prev.currentUserId ? { ...a, usdcBalance: a.usdcBalance - amount } : a
        ),
        agents: prev.agents.map((ag) =>
          ag.id === agent.id
            ? {
                ...ag,
                rentalsCount: kind === "Rental" ? ag.rentalsCount + 1 : ag.rentalsCount,
                licensesCount: kind === "License" ? ag.licensesCount + 1 : ag.licensesCount
              }
            : ag
        ),
        purchases: [purchase, ...prev.purchases],
        feed: [
          { time: "just now", text: `${agent.name} ${kind} (${amount} USDC) -> Escrowed` },
          ...prev.feed
        ].slice(0, 12)
      }));

      return { ok: true, purchase };
    },
    [currentAccount, wallet.publicKey, activeWalletAddress, state.simNowSecs]
  );

  const markPurchaseUsed = useCallback((purchaseId: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId && p.firstUsedAtSecs === 0
          ? { ...p, firstUsedAtSecs: prev.simNowSecs }
          : p
      ),
      feed: [{ time: "just now", text: `Oracle recorded mark_used for ${purchaseId}` }, ...prev.feed].slice(0, 12)
    }));
  }, []);

  const markPurchaseFailed = useCallback((purchaseId: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId ? { ...p, failedAttempt: true } : p
      ),
      feed: [
        { time: "just now", text: `Gateway 502 error -> mark_used skipped (refund eligible)` },
        ...prev.feed
      ].slice(0, 12)
    }));
  }, []);

  const approvePurchase = useCallback(
    (purchaseId: string, rating: number, reviewText?: string) => {
      setState((prev) => {
        const target = prev.purchases.find((p) => p.id === purchaseId);
        if (!target || target.status !== "Escrowed") return prev;
        const payout = target.amountUsdc * (1 - FEE_BPS / 10000);
        const author = prev.accounts.find((a) => a.id === prev.currentUserId)?.name || "Buyer";

        return {
          ...prev,
          purchases: prev.purchases.map((p) =>
            p.id === purchaseId ? { ...p, status: "Released", rating } : p
          ),
          agents: prev.agents.map((ag) =>
            ag.id === target.listingId
              ? {
                  ...ag,
                  totalEarnedUsdc: ag.totalEarnedUsdc + payout,
                  ratingSum: rating > 0 ? ag.ratingSum + rating : ag.ratingSum,
                  ratingCount: rating > 0 ? ag.ratingCount + 1 : ag.ratingCount,
                  reviews:
                    reviewText && reviewText.trim()
                      ? [{ author, rating: rating || 5, text: reviewText.trim() }, ...ag.reviews]
                      : ag.reviews
                }
              : ag
          ),
          accounts: prev.accounts.map((ac) =>
            ac.wallet === target.creatorWallet
              ? { ...ac, usdcBalance: ac.usdcBalance + payout }
              : ac
          ),
          feed: [
            { time: "just now", text: `Approved ${purchaseId} (${rating}★) -> ${payout.toFixed(2)} USDC released` },
            ...prev.feed
          ].slice(0, 12)
        };
      });
    },
    []
  );

  const refundPurchase = useCallback(
    (purchaseId: string) => {
      const target = state.purchases.find((p) => p.id === purchaseId);
      if (!target || !canRefund(target)) {
        return { ok: false, error: "Refund rejected: already used or trial window expired." };
      }
      setState((prev) => ({
        ...prev,
        purchases: prev.purchases.map((p) =>
          p.id === purchaseId ? { ...p, status: "Refunded" } : p
        ),
        accounts: prev.accounts.map((a) =>
          a.wallet === target.buyerWallet ? { ...a, usdcBalance: a.usdcBalance + target.amountUsdc } : a
        ),
        feed: [
          { time: "just now", text: `Refunded ${target.amountUsdc} USDC in full (${purchaseId})` },
          ...prev.feed
        ].slice(0, 12)
      }));
      return { ok: true };
    },
    [state.purchases, canRefund]
  );

  const claimAfterWindow = useCallback(
    (purchaseId: string) => {
      const target = state.purchases.find((p) => p.id === purchaseId);
      if (!target || !canClaim(target)) {
        return { ok: false, error: "Trial window is still open." };
      }
      const payout = target.amountUsdc * (1 - FEE_BPS / 10000);
      setState((prev) => ({
        ...prev,
        purchases: prev.purchases.map((p) =>
          p.id === purchaseId ? { ...p, status: "Released" } : p
        ),
        agents: prev.agents.map((ag) =>
          ag.id === target.listingId
            ? { ...ag, totalEarnedUsdc: ag.totalEarnedUsdc + payout }
            : ag
        ),
        accounts: prev.accounts.map((a) =>
          a.wallet === target.creatorWallet ? { ...a, usdcBalance: a.usdcBalance + payout } : a
        ),
        feed: [
          { time: "just now", text: `Builder claimed ${payout.toFixed(2)} USDC after trial window` },
          ...prev.feed
        ].slice(0, 12)
      }));
      return { ok: true };
    },
    [state.purchases, canClaim]
  );

  const createListing = useCallback(
    async (input: {
      name: string;
      category: string;
      description: string;
      endpointUrl: string;
      inputHint: string;
      rentPriceUsdc: number;
      rentDays: number;
      buyPriceUsdc: number;
    }) => {
      const creatorWallet = activeWalletAddress;
      if (!creatorWallet) return { ok: false, error: "Sign in or connect Phantom first." };
      if (input.rentPriceUsdc <= 0 && input.buyPriceUsdc <= 0) {
        return { ok: false, error: "Set at least one of rent price or buy price > 0." };
      }

      const listingId = Math.floor(Date.now() / 1000);
      const onchainPubkey = `Lst${Date.now().toString(36)}Devnet`;
      const metaRes = await saveListingMetadata({
        onchainPubkey,
        creatorWallet,
        listingId,
        name: input.name.trim(),
        description: input.description.trim(),
        category: input.category,
        inputHint: input.inputHint,
        endpointUrl: input.endpointUrl.trim()
      });

      if (!metaRes.ok) {
        return { ok: false, error: metaRes.error || "Failed to save listing metadata." };
      }

      let defaultInput: Record<string, unknown> = { input: input.inputHint };
      try {
        const parsed = JSON.parse(input.inputHint);
        if (parsed && typeof parsed === "object") defaultInput = parsed;
      } catch {
        // keep wrapper
      }

      const newAgent: AgentListing = {
        id: `ag_${Date.now().toString(36)}`,
        onchainPubkey,
        listingId,
        creatorWallet,
        builderName: currentAccount?.name || `${creatorWallet.slice(0, 4)}...${creatorWallet.slice(-4)}`,
        letter: input.name.trim().charAt(0).toUpperCase(),
        name: input.name.trim(),
        category: input.category,
        shortDesc: input.description.trim(),
        longDesc: input.description.trim(),
        inputHint: input.inputHint,
        defaultInput,
        rentPriceUsdc: input.rentPriceUsdc,
        rentDays: input.rentDays,
        buyPriceUsdc: input.buyPriceUsdc,
        active: true,
        verified: true,
        onchainVerified: true,
        rentalsCount: 0,
        licensesCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        totalEarnedUsdc: 0,
        reviews: []
      };

      setState((prev) => ({
        ...prev,
        agents: [newAgent, ...prev.agents],
        feed: [
          { time: "just now", text: `${newAgent.builderName} listed "${newAgent.name}"` },
          ...prev.feed
        ].slice(0, 12)
      }));

      return { ok: true, listing: newAgent };
    },
    [activeWalletAddress, currentAccount]
  );

  const toggleListingActive = useCallback((agentId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => (a.id === agentId ? { ...a, active: !a.active } : a))
    }));
  }, []);

  const value: VimsirContextValue = {
    theme: state.theme,
    toggleTheme,
    onChainReady: isOnChainConfigured(),
    simNowSecs: state.simNowSecs,
    accounts: state.accounts,
    currentAccount,
    activeWalletAddress,
    agents: state.agents,
    purchases: state.purchases,
    feed: state.feed,
    toastMessage,
    showToast,
    switchAccount,
    signUpDemoAccount,
    airdropTestUsdc,
    resetDemoState,
    advanceSimClock,
    hasAccess,
    isTrialOpen,
    canRefund,
    canClaim,
    purchaseAgent,
    markPurchaseUsed,
    markPurchaseFailed,
    approvePurchase,
    refundPurchase,
    claimAfterWindow,
    createListing,
    toggleListingActive
  };

  return <VimsirContext.Provider value={value}>{children}</VimsirContext.Provider>;
}

export function useVimsir() {
  const ctx = useContext(VimsirContext);
  if (!ctx) throw new Error("useVimsir must be used inside VimsirProvider");
  return ctx;
}
