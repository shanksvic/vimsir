"use client";

import type { User } from "@supabase/supabase-js";
import { useConnection, useWallet, type AnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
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
import { approveOnChain, claimOnChain, createListingOnChain, isOnChainConfigured, purchaseOnChain, refundOnChain, updateListingOnChain } from "../../lib/program";
import { getSupabaseClient } from "../../lib/supabase";
import type {
  AgentListing,
  AuthUserProfile,
  DemoAccount,
  PurchaseKind,
  PurchaseRecord,
  UserRole
} from "../../lib/types";

const STORAGE_KEY = "vimsir_live_app_v1";
export const FEE_BPS = 500; // 5%
export const DEMO_TRIAL_SECS = 120; // 2 min demo trial window

interface PersistedState {
  theme: "light" | "dark";
  darkDefaultApplied?: boolean;
  simNowSecs: number;
  currentUserId: string | null;
  accounts: DemoAccount[];
  agents: AgentListing[];
  purchases: PurchaseRecord[];
  feed: { time: string; text: string }[];
}

function isPublicKeyAddress(value: string): boolean {
  try { new PublicKey(value); return true; } catch { return false; }
}

function mapSupabaseUser(user: User): AuthUserProfile {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const role: UserRole = meta.role === "Builder" || meta.is_org === true ? "Builder" : "Buyer";
  const email = user.email || "";
  const rawName = typeof meta.full_name === "string" ? meta.full_name.trim() : "";
  const name = rawName || email.split("@")[0] || "Vimsir User";
  const walletAddress = typeof meta.wallet_address === "string" ? meta.wallet_address : null;

  return {
    id: user.id,
    email,
    name,
    role,
    isOrg: role === "Builder",
    walletAddress,
    source: "supabase"
  };
}

function buildSeedState(): PersistedState {
  const now = Math.floor(Date.now() / 1000);
  return {
    theme: "dark",
    darkDefaultApplied: true,
    simNowSecs: now,
    currentUserId: null,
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
          "Scout turns a business brief into a focused prospecting plan with search queries, qualification signals, and a tailored outreach draft. Gemini-generated suggestions are illustrative and should be verified before use.",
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
      { time: "2m ago", text: "Echo sample failure -> simulated refund of 1 USDC" },
      { time: "14m ago", text: "AnchorWatch License (180 USDC) -> Approved 5★" }
    ]
  };
}

interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsConfirmation?: boolean;
  mode?: "supabase" | "demo";
  user?: AuthUserProfile;
}

interface VimsirContextValue {
  theme: "light" | "dark";
  toggleTheme: () => void;
  onChainReady: boolean;
  supabaseConfigured: boolean;
  authLoading: boolean;
  authUser: AuthUserProfile | null;
  isAuthenticated: boolean;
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
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  linkWalletToAccount: () => Promise<{ ok: boolean; error?: string }>;
  airdropTestUsdc: (amount?: number) => void;
  resetDemoState: () => void;
  advanceSimClock: (seconds: number, note: string) => void;
  hasAccess: (p: PurchaseRecord) => boolean;
  isTrialOpen: (p: PurchaseRecord) => boolean;
  canRefund: (p: PurchaseRecord) => boolean;
  canClaim: (p: PurchaseRecord) => boolean;
  purchaseAgent: (agent: AgentListing, kind: PurchaseKind, days: number) => Promise<{ ok: boolean; error?: string; purchase?: PurchaseRecord }>;
  markPurchaseUsed: (purchaseId: string) => void;
  markPurchaseFailed: (purchaseId: string) => void;
  approvePurchase: (purchaseId: string, rating: number, reviewText?: string) => Promise<{ ok: boolean; error?: string }>;
  refundPurchase: (purchaseId: string) => Promise<{ ok: boolean; error?: string }>;
  claimAfterWindow: (purchaseId: string) => Promise<{ ok: boolean; error?: string }>;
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
  toggleListingActive: (agentId: string) => Promise<{ ok: boolean; error?: string }>;
}

const VimsirContext = createContext<VimsirContextValue | null>(null);

export function VimsirProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const walletSigner = wallet.publicKey && wallet.signTransaction && wallet.signAllTransactions ? wallet as unknown as AnchorWallet : null;
  const supabaseClient = useMemo(() => getSupabaseClient(), []);
  const supabaseConfigured = Boolean(supabaseClient);
  const [state, setState] = useState<PersistedState>(() => buildSeedState());
  const [hydrated, setHydrated] = useState(false);
  const [authLoading, setAuthLoading] = useState<boolean>(supabaseConfigured);
  const [supabaseUser, setSupabaseUser] = useState<AuthUserProfile | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && Array.isArray(parsed.agents) && Array.isArray(parsed.accounts)) {
          setState(
            parsed.darkDefaultApplied
              ? parsed
              : { ...parsed, theme: "dark", darkDefaultApplied: true }
          );
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!supabaseClient) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    supabaseClient.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSupabaseUser(data.session?.user ? mapSupabaseUser(data.session.user) : null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: sub } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setSupabaseUser(session?.user ? mapSupabaseUser(session.user) : null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabaseClient]);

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

  const authUser = useMemo<AuthUserProfile | null>(() => {
    if (supabaseUser) return supabaseUser;
    if (currentAccount) {
      return {
        id: currentAccount.id,
        email: currentAccount.email,
        name: currentAccount.name,
        role: currentAccount.isOrg ? "Builder" : "Buyer",
        isOrg: currentAccount.isOrg,
        walletAddress: currentAccount.wallet,
        source: "demo"
      };
    }
    return null;
  }, [supabaseUser, currentAccount]);

  const isAuthenticated = Boolean(authUser);

  const activeWalletAddress = useMemo(() => {
    if (wallet.publicKey) return wallet.publicKey.toBase58();
    if (supabaseUser) return supabaseUser.walletAddress || null;
    return currentAccount ? currentAccount.wallet : null;
  }, [wallet.publicKey, supabaseUser, currentAccount]);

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

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const cleanEmail = email.trim();
      if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: cleanEmail,
          password
        });
        if (error) return { ok: false, error: error.message, mode: "supabase" };
        const profile = data.user ? mapSupabaseUser(data.user) : undefined;
        if (profile) setSupabaseUser(profile);
        setState((prev) => ({ ...prev, currentUserId: null }));
        return { ok: true, mode: "supabase", user: profile };
      }

      const match = state.accounts.find((a) => a.email.toLowerCase() === cleanEmail.toLowerCase());
      if (match) {
        setState((prev) => ({ ...prev, currentUserId: match.id }));
        return {
          ok: true,
          mode: "demo",
          user: {
            id: match.id,
            email: match.email,
            name: match.name,
            role: match.isOrg ? "Builder" : "Buyer",
            isOrg: match.isOrg,
            walletAddress: match.wallet,
            source: "demo"
          }
        };
      }

      const created = signUpDemoAccount({
        name: cleanEmail.split("@")[0] || "Vimsir User",
        email: cleanEmail,
        isOrg: false
      });
      return {
        ok: true,
        mode: "demo",
        user: {
          id: created.id,
          email: created.email,
          name: created.name,
          role: "Buyer",
          isOrg: false,
          walletAddress: created.wallet,
          source: "demo"
        }
      };
    },
    [supabaseClient, state.accounts, signUpDemoAccount]
  );

  const signUpWithEmail = useCallback(
    async ({
      name,
      email,
      password,
      role
    }: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
    }): Promise<AuthActionResult> => {
      const cleanEmail = email.trim();
      const cleanName = name.trim();
      if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: cleanName,
              role,
              is_org: role === "Builder"
            }
          }
        });
        if (error) return { ok: false, error: error.message, mode: "supabase" };
        const profile = data.user ? mapSupabaseUser(data.user) : undefined;
        if (data.session && profile) {
          setSupabaseUser(profile);
          setState((prev) => ({ ...prev, currentUserId: null }));
          return { ok: true, mode: "supabase", needsConfirmation: false, user: profile };
        }
        return { ok: true, mode: "supabase", needsConfirmation: true, user: profile };
      }

      const created = signUpDemoAccount({
        name: cleanName,
        email: cleanEmail,
        isOrg: role === "Builder"
      });
      return {
        ok: true,
        mode: "demo",
        needsConfirmation: false,
        user: {
          id: created.id,
          email: created.email,
          name: created.name,
          role,
          isOrg: role === "Builder",
          walletAddress: created.wallet,
          source: "demo"
        }
      };
    },
    [supabaseClient, signUpDemoAccount]
  );

  const signOut = useCallback(async () => {
    if (supabaseClient) {
      await supabaseClient.auth.signOut().catch(() => undefined);
    }
    setSupabaseUser(null);
    setState((prev) => ({ ...prev, currentUserId: null }));
  }, [supabaseClient]);

  const linkWalletToAccount = useCallback(async () => {
    if (!wallet.publicKey) {
      return { ok: false, error: "Connect Phantom wallet first." };
    }
    const pubkey = wallet.publicKey.toBase58();
    if (supabaseClient && supabaseUser) {
      const { data, error } = await supabaseClient.auth.updateUser({
        data: { wallet_address: pubkey }
      });
      if (error) return { ok: false, error: error.message };
      if (data.user) setSupabaseUser(mapSupabaseUser(data.user));
      return { ok: true };
    }
    return { ok: false, error: "Sign in with Supabase first." };
  }, [wallet.publicKey, supabaseClient, supabaseUser]);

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
    (p: PurchaseRecord) => {
      const now = isPublicKeyAddress(p.onchainPubkey) ? Math.floor(Date.now() / 1000) : state.simNowSecs;
      return p.status === "Escrowed" && now <= p.createdAtSecs + (p.trialWindowSecs ?? DEMO_TRIAL_SECS);
    },
    [state.simNowSecs]
  );

  const canRefund = useCallback(
    (p: PurchaseRecord) => isTrialOpen(p) && p.firstUsedAtSecs === 0,
    [isTrialOpen]
  );

  const canClaim = useCallback(
    (p: PurchaseRecord) => {
      const now = isPublicKeyAddress(p.onchainPubkey) ? Math.floor(Date.now() / 1000) : state.simNowSecs;
      return p.status === "Escrowed" && now > p.createdAtSecs + (p.trialWindowSecs ?? DEMO_TRIAL_SECS);
    },
    [state.simNowSecs]
  );

  const purchaseAgent = useCallback(
    async (agent: AgentListing, kind: PurchaseKind, days: number) => {
      if (!authUser) return { ok: false, error: "Sign in before making a purchase." };
      if (isPublicKeyAddress(agent.onchainPubkey)) {
        if (!walletSigner) return { ok: false, error: "Connect Phantom after signing in to purchase this Devnet listing." };
        try {
          const result = await purchaseOnChain({ connection, wallet: walletSigner, listingPubkey: agent.onchainPubkey, kind });
          const effectiveDays = kind === "Rental" ? agent.rentDays : 0;
          const amount = kind === "Rental" ? agent.rentPriceUsdc : agent.buyPriceUsdc;
          const now = Math.floor(Date.now() / 1000);
          const purchase: PurchaseRecord = {
            id: `pur_${result.nonce}`, onchainPubkey: result.purchasePubkey, listingId: agent.id,
            listingPubkey: agent.onchainPubkey, buyerWallet: walletSigner.publicKey.toBase58(), creatorWallet: agent.creatorWallet,
            kind, days: result.rentDays || effectiveDays, amountUsdc: result.amountUsdc, status: "Escrowed", createdAtSecs: now,
            expiresAtSecs: kind === "Rental" ? now + (result.rentDays || effectiveDays) * 86400 : 0, firstUsedAtSecs: 0,
            rating: 0, failedAttempt: false, txSignature: result.signature, trialWindowSecs: result.trialWindowSecs
          };
          setState((prev) => ({ ...prev, purchases: [purchase, ...prev.purchases], feed: [{ time: "just now", text: `${agent.name} ${kind} confirmed on Devnet` }, ...prev.feed].slice(0, 12) }));
          return { ok: true, purchase };
        } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet purchase failed." }; }
      }
      const amount = kind === "Rental" ? agent.rentPriceUsdc * days : agent.buyPriceUsdc;
      if (amount <= 0) return { ok: false, error: "Option unavailable for this listing." };
      if (!currentAccount) return { ok: false, error: "Sign in to start a demo buyer session." };
      if (currentAccount.usdcBalance < amount) return { ok: false, error: `Insufficient demo USDC (${currentAccount.usdcBalance.toFixed(2)} < ${amount}).` };
      const buyer = activeWalletAddress || authUser.id;
      const purchase: PurchaseRecord = {
        id: `pur_${Date.now().toString(36)}`, onchainPubkey: `Pur${Date.now().toString(36)}Devnet`, listingId: agent.id,
        listingPubkey: agent.onchainPubkey, buyerWallet: buyer, creatorWallet: agent.creatorWallet, kind,
        days: kind === "Rental" ? days : 0, amountUsdc: amount, status: "Escrowed", createdAtSecs: state.simNowSecs,
        expiresAtSecs: kind === "Rental" ? state.simNowSecs + days * 86400 : 0, firstUsedAtSecs: 0,
        rating: 0, failedAttempt: false, txSignature: `demoTx${Date.now().toString(36)}`
      };
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => a.id === prev.currentUserId ? { ...a, usdcBalance: a.usdcBalance - amount } : a),
        agents: prev.agents.map((ag) => ag.id === agent.id ? { ...ag, rentalsCount: kind === "Rental" ? ag.rentalsCount + 1 : ag.rentalsCount, licensesCount: kind === "License" ? ag.licensesCount + 1 : ag.licensesCount } : ag),
        purchases: [purchase, ...prev.purchases],
        feed: [{ time: "just now", text: `${agent.name} ${kind} (${amount} USDC) -> simulated escrow` }, ...prev.feed].slice(0, 12)
      }));
      return { ok: true, purchase };
    },
    [authUser, currentAccount, walletSigner, activeWalletAddress, state.simNowSecs, connection]
  );

  const markPurchaseUsed = useCallback((purchaseId: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId && p.firstUsedAtSecs === 0
          ? { ...p, firstUsedAtSecs: prev.simNowSecs }
          : p
      ),
      feed: [{ time: "just now", text: `Demo run recorded for ${purchaseId}` }, ...prev.feed].slice(0, 12)
    }));
  }, []);

  const markPurchaseFailed = useCallback((purchaseId: string) => {
    setState((prev) => ({
      ...prev,
      purchases: prev.purchases.map((p) =>
        p.id === purchaseId ? { ...p, failedAttempt: true } : p
      ),
      feed: [
        { time: "just now", text: `Sample agent failed -> demo refund remains available` },
        ...prev.feed
      ].slice(0, 12)
    }));
  }, []);

  const approvePurchase = useCallback(
    async (purchaseId: string, rating: number, reviewText?: string) => {
      const target = state.purchases.find((p) => p.id === purchaseId);
      if (!target || target.status !== "Escrowed") return { ok: false, error: "This purchase is no longer escrowed." };
      if (isPublicKeyAddress(target.onchainPubkey)) {
        if (!walletSigner) return { ok: false, error: "Connect the purchasing wallet before approving." };
        try {
          const signature = await approveOnChain({ connection, wallet: walletSigner, purchasePubkey: target.onchainPubkey, rating });
          setState((prev) => ({ ...prev, purchases: prev.purchases.map((p) => p.id === purchaseId ? { ...p, status: "Released", rating, settlementTxSignature: signature } : p), feed: [{ time: "just now", text: `Escrow approved on Devnet (${signature.slice(0, 8)}...)` }, ...prev.feed].slice(0, 12) }));
          return { ok: true };
        } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet approval failed." }; }
      }
      setState((prev) => {
        const current = prev.purchases.find((p) => p.id === purchaseId);
        if (!current || current.status !== "Escrowed") return prev;
        const payout = current.amountUsdc * (1 - FEE_BPS / 10000);
        const author = authUser?.name || prev.accounts.find((a) => a.id === prev.currentUserId)?.name || "Buyer";
        return {
          ...prev,
          purchases: prev.purchases.map((p) => p.id === purchaseId ? { ...p, status: "Released", rating } : p),
          agents: prev.agents.map((ag) => ag.id === current.listingId ? { ...ag, totalEarnedUsdc: ag.totalEarnedUsdc + payout, ratingSum: rating > 0 ? ag.ratingSum + rating : ag.ratingSum, ratingCount: rating > 0 ? ag.ratingCount + 1 : ag.ratingCount, reviews: reviewText?.trim() ? [{ author, rating: rating || 5, text: reviewText.trim() }, ...ag.reviews] : ag.reviews } : ag),
          accounts: prev.accounts.map((ac) => ac.wallet === current.creatorWallet ? { ...ac, usdcBalance: ac.usdcBalance + payout } : ac),
          feed: [{ time: "just now", text: `Demo approval (${rating} stars), ${payout.toFixed(2)} USDC simulated` }, ...prev.feed].slice(0, 12)
        };
      });
      return { ok: true };
    },
    [authUser?.name, state.purchases, walletSigner, connection]
  );

  const refundPurchase = useCallback(
    async (purchaseId: string) => {
      const target = state.purchases.find((p) => p.id === purchaseId);
      if (!target || !canRefund(target)) return { ok: false, error: "Refund rejected: already used or trial window expired." };
      if (isPublicKeyAddress(target.onchainPubkey)) {
        if (!walletSigner) return { ok: false, error: "Connect the purchasing wallet before requesting a refund." };
        try {
          const signature = await refundOnChain({ connection, wallet: walletSigner, purchasePubkey: target.onchainPubkey });
          setState((prev) => ({ ...prev, purchases: prev.purchases.map((p) => p.id === purchaseId ? { ...p, status: "Refunded", settlementTxSignature: signature } : p), feed: [{ time: "just now", text: `Refund confirmed on Devnet (${signature.slice(0, 8)}...)` }, ...prev.feed].slice(0, 12) }));
          return { ok: true };
        } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet refund failed." }; }
      }
      setState((prev) => ({ ...prev, purchases: prev.purchases.map((p) => p.id === purchaseId ? { ...p, status: "Refunded" } : p), accounts: prev.accounts.map((a) => a.wallet === target.buyerWallet ? { ...a, usdcBalance: a.usdcBalance + target.amountUsdc } : a), feed: [{ time: "just now", text: `Demo refund ${target.amountUsdc} USDC simulated` }, ...prev.feed].slice(0, 12) }));
      return { ok: true };
    },
    [state.purchases, canRefund, walletSigner, connection]
  );

  const claimAfterWindow = useCallback(
    async (purchaseId: string) => {
      const target = state.purchases.find((p) => p.id === purchaseId);
      if (!target || !canClaim(target)) return { ok: false, error: "Trial window is still open." };
      if (isPublicKeyAddress(target.onchainPubkey)) {
        if (!walletSigner) return { ok: false, error: "Connect the creator wallet before claiming escrow." };
        try {
          const signature = await claimOnChain({ connection, wallet: walletSigner, purchasePubkey: target.onchainPubkey });
          setState((prev) => ({ ...prev, purchases: prev.purchases.map((p) => p.id === purchaseId ? { ...p, status: "Released", settlementTxSignature: signature } : p), feed: [{ time: "just now", text: `Creator claim confirmed on Devnet (${signature.slice(0, 8)}...)` }, ...prev.feed].slice(0, 12) }));
          return { ok: true };
        } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet claim failed." }; }
      }
      const payout = target.amountUsdc * (1 - FEE_BPS / 10000);
      setState((prev) => ({ ...prev, purchases: prev.purchases.map((p) => p.id === purchaseId ? { ...p, status: "Released" } : p), agents: prev.agents.map((ag) => ag.id === target.listingId ? { ...ag, totalEarnedUsdc: ag.totalEarnedUsdc + payout } : ag), accounts: prev.accounts.map((a) => a.wallet === target.creatorWallet ? { ...a, usdcBalance: a.usdcBalance + payout } : a), feed: [{ time: "just now", text: `Demo claim ${payout.toFixed(2)} USDC simulated` }, ...prev.feed].slice(0, 12) }));
      return { ok: true };
    },
    [state.purchases, canClaim, walletSigner, connection]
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
      if (!authUser) return { ok: false, error: "Sign in before publishing an agent." };
      if (!authUser.isOrg) return { ok: false, error: "Switch to a Builder account to publish an agent." };
      if (!walletSigner) return { ok: false, error: "Connect Phantom after signing in to publish on Devnet." };
      const creatorWallet = walletSigner.publicKey.toBase58();
      if (input.rentPriceUsdc < 0 || input.buyPriceUsdc < 0) return { ok: false, error: "Prices cannot be negative." };
      if (input.rentPriceUsdc <= 0 && input.buyPriceUsdc <= 0) {
        return { ok: false, error: "Set at least one of rent price or buy price > 0." };
      }

      const listingId = Date.now();
      let onchainPubkey: string;
      try {
        const result = await createListingOnChain({ connection, wallet: walletSigner, listingId, rentPriceUsdc: input.rentPriceUsdc, rentDays: input.rentDays, buyPriceUsdc: input.buyPriceUsdc });
        onchainPubkey = result.listingPubkey;
      } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet listing failed." }; }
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
        builderName: authUser?.name || `${creatorWallet.slice(0, 4)}...${creatorWallet.slice(-4)}`,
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
    [authUser, walletSigner, connection]
  );

  const toggleListingActive = useCallback(async (agentId: string) => {
    const listing = state.agents.find((agent) => agent.id === agentId);
    if (!listing) return { ok: false, error: "Listing not found." };
    if (isPublicKeyAddress(listing.onchainPubkey)) {
      if (!walletSigner) return { ok: false, error: "Connect the creator wallet before changing listing status." };
      try {
        await updateListingOnChain({ connection, wallet: walletSigner, listingPubkey: listing.onchainPubkey, active: !listing.active });
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : "Devnet listing update failed." };
      }
    }
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((agent) => agent.id === agentId ? { ...agent, active: !agent.active } : agent)
    }));
    return { ok: true };
  }, [state.agents, walletSigner, connection]);

  const value: VimsirContextValue = {
    theme: state.theme,
    toggleTheme,
    onChainReady: isOnChainConfigured(),
    supabaseConfigured,
    authLoading,
    authUser,
    isAuthenticated,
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
    signInWithEmail,
    signUpWithEmail,
    signOut,
    linkWalletToAccount,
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
