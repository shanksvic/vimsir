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
import {
  approveOnChain,
  claimOnChain,
  createListingOnChain,
  isOnChainConfigured,
  purchaseOnChain,
  refundOnChain,
  updateListingOnChain
} from "../../lib/program";
import { getSupabaseClient } from "../../lib/supabase";
import type { AgentListing, AuthUserProfile, PurchaseKind, PurchaseRecord, UserRole } from "../../lib/types";

const STORAGE_KEY = "vimsir_state_v2";
const DEMO_ACCOUNTS_KEY = "vimsir_demo_accounts_v1";
const DEMO_SESSION_KEY = "vimsir_demo_session_v1";
export const FEE_BPS = 500;

interface PersistedState {
  theme: "dark";
  agents: AgentListing[];
  purchases: PurchaseRecord[];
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
  return { id: user.id, email, name, role, isOrg: role === "Builder", walletAddress, source: "supabase" };
}

function scoutListing(): AgentListing {
  return {
    id: "scout",
    onchainPubkey: "",
    listingId: 0,
    creatorWallet: "",
    builderName: "Vimsir",
    letter: "S",
    name: "Scout",
    category: "Research",
    shortDesc: "An AI research planner for shaping a focused prospecting brief.",
    longDesc: "Scout turns an offer, target audience, and location into a practical prospecting plan. Gemini integration is pending configuration. Scout does not search the live web or verify businesses.",
    inputHint: '{"sells":"","targets":"","location":""}',
    defaultInput: { sells: "", targets: "", location: "" },
    rentPriceUsdc: 0,
    rentDays: 0,
    buyPriceUsdc: 0,
    active: true,
    verified: false,
    onchainVerified: false,
    rentalsCount: 0,
    licensesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    totalEarnedUsdc: 0,
    reviews: []
  };
}

function initialState(): PersistedState {
  return { theme: "dark", agents: [scoutListing()], purchases: [] };
}

interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsConfirmation?: boolean;
  user?: AuthUserProfile;
}

interface VimsirContextValue {
  theme: "dark";
  toggleTheme: () => void;
  onChainReady: boolean;
  supabaseConfigured: boolean;
  authLoading: boolean;
  authUser: AuthUserProfile | null;
  isAuthenticated: boolean;
  activeWalletAddress: string | null;
  agents: AgentListing[];
  purchases: PurchaseRecord[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (params: { name: string; email: string; password: string; role: UserRole }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  linkWalletToAccount: () => Promise<{ ok: boolean; error?: string }>;
  hasAccess: (purchase: PurchaseRecord) => boolean;
  isTrialOpen: (purchase: PurchaseRecord) => boolean;
  canRefund: (purchase: PurchaseRecord) => boolean;
  canClaim: (purchase: PurchaseRecord) => boolean;
  purchaseAgent: (agent: AgentListing, kind: PurchaseKind, days: number) => Promise<{ ok: boolean; error?: string; purchase?: PurchaseRecord }>;
  approvePurchase: (purchaseId: string, rating: number, reviewText?: string) => Promise<{ ok: boolean; error?: string }>;
  refundPurchase: (purchaseId: string) => Promise<{ ok: boolean; error?: string }>;
  claimAfterWindow: (purchaseId: string) => Promise<{ ok: boolean; error?: string }>;
  createListing: (input: { name: string; category: string; description: string; endpointUrl: string; inputHint: string; rentPriceUsdc: number; rentDays: number; buyPriceUsdc: number }) => Promise<{ ok: boolean; error?: string; listing?: AgentListing }>;
  toggleListingActive: (agentId: string) => Promise<{ ok: boolean; error?: string }>;
}

const VimsirContext = createContext<VimsirContextValue | null>(null);

export function VimsirProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const walletSigner = wallet.publicKey && wallet.signTransaction && wallet.signAllTransactions
    ? wallet as unknown as AnchorWallet
    : null;
  const supabaseClient = useMemo(() => getSupabaseClient(), []);
  const supabaseConfigured = Boolean(supabaseClient);
  const [state, setState] = useState<PersistedState>(() => initialState());
  const [hydrated, setHydrated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem("vimsir_live_app_v1");
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<PersistedState>;
        const agents = Array.isArray(saved.agents) ? saved.agents.filter((agent) => agent.id === "scout" || isPublicKeyAddress(agent.onchainPubkey)) : [];
        const purchases = Array.isArray(saved.purchases) ? saved.purchases.filter((purchase) => isPublicKeyAddress(purchase.onchainPubkey) && Boolean(purchase.txSignature && purchase.txSignature.length >= 80)) : [];
        setState({ theme: "dark", agents: [scoutListing(), ...agents.filter((agent) => agent.id !== "scout")], purchases });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const session = localStorage.getItem(DEMO_SESSION_KEY);
      const raw = localStorage.getItem(DEMO_ACCOUNTS_KEY);
      const accounts = raw ? JSON.parse(raw) as Array<{ username: string; password: string; name: string; role: UserRole; id: string }> : [];
      const account = accounts.find((item) => item.id === session);
      setAuthUser(account ? { id: account.id, email: account.username, name: account.name, role: account.role, isOrg: account.role === "Builder", walletAddress: null, source: "demo" } : null);
    } catch { setAuthUser(null); }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute("data-theme", state.theme);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Storage is optional. */ }
  }, [state, hydrated]);

  useEffect(() => {
    let active = true;
    fetchLiveListings().then((listings) => {
      if (!active || listings.length === 0) return;
      setState((prev) => {
        const byKey = new Map(prev.agents.map((agent) => [agent.onchainPubkey, agent]));
        for (const listing of listings) byKey.set(listing.onchainPubkey, listing);
        return { ...prev, agents: [scoutListing(), ...Array.from(byKey.values()).filter((agent) => agent.id !== "scout")] };
      });
    });
    return () => { active = false; };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage((current) => current === message ? null : current), 3400);
  }, []);

  const activeWalletAddress = useMemo(() => {
    if (wallet.publicKey) return wallet.publicKey.toBase58();
    return authUser?.walletAddress || null;
  }, [wallet.publicKey, authUser]);

  const toggleTheme = useCallback(() => {}, []);

  const signInWithEmail = useCallback(async (username: string, password: string): Promise<AuthActionResult> => {
    try {
      const accounts = JSON.parse(localStorage.getItem(DEMO_ACCOUNTS_KEY) || "[]") as Array<{ username: string; password: string; name: string; role: UserRole; id: string }>;
      const account = accounts.find((item) => item.username === username.trim().toLowerCase() && item.password === password);
      if (!account) return { ok: false, error: "Username or password is incorrect." };
      localStorage.setItem(DEMO_SESSION_KEY, account.id);
      const user: AuthUserProfile = { id: account.id, email: account.username, name: account.name, role: account.role, isOrg: account.role === "Builder", walletAddress: null, source: "demo" };
      setAuthUser(user);
      return { ok: true, user };
    } catch { return { ok: false, error: "Could not read demo accounts in this browser." }; }
  }, []);

  const signUpWithEmail = useCallback(async ({ name, email, password, role }: { name: string; email: string; password: string; role: UserRole }): Promise<AuthActionResult> => {
    try {
      const username = email.trim().toLowerCase();
      const accounts = JSON.parse(localStorage.getItem(DEMO_ACCOUNTS_KEY) || "[]") as Array<{ username: string; password: string; name: string; role: UserRole; id: string }>;
      if (accounts.some((item) => item.username === username)) return { ok: false, error: "That username is already in use in this browser." };
      const account = { username, password, name: name.trim() || username, role, id: crypto.randomUUID() };
      accounts.push(account);
      localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
      localStorage.setItem(DEMO_SESSION_KEY, account.id);
      const user: AuthUserProfile = { id: account.id, email: username, name: account.name, role, isOrg: role === "Builder", walletAddress: null, source: "demo" };
      setAuthUser(user);
      return { ok: true, user };
    } catch { return { ok: false, error: "Browser storage is unavailable; enable local storage to use demo accounts." }; }
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(DEMO_SESSION_KEY);
    setAuthUser(null);
  }, [supabaseClient]);

  const linkWalletToAccount = useCallback(async () => {
    if (!wallet.publicKey) return { ok: false, error: "Connect Phantom first." };
    if (authUser?.source === "demo") return { ok: false, error: "Wallet linking is unavailable for browser demo accounts." };
    if (!supabaseClient || !authUser) return { ok: false, error: "Sign in with Supabase first." };
    if (!wallet.signMessage) return { ok: false, error: "This wallet cannot sign a verification message. Use Phantom to link your wallet." };
    const address = wallet.publicKey.toBase58();
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const message = `Link this Solana wallet to my Vimsir account.\n\nWallet: ${address}\nAccount: ${authUser.id}\nNonce: ${nonce}`;
    let signature: Uint8Array;
    try {
      signature = await wallet.signMessage(new TextEncoder().encode(message));
    } catch (cause) {
      return { ok: false, error: cause instanceof Error ? cause.message : "Wallet signature was declined." };
    }
    const signatureBase64 = btoa(String.fromCharCode(...signature));
    const { data, error } = await supabaseClient.auth.updateUser({ data: {
      wallet_address: address,
      wallet_link_proof: { message, signature: signatureBase64, linked_at: new Date().toISOString() }
    } });
    if (error) return { ok: false, error: error.message };
    if (data.user) setAuthUser(mapSupabaseUser(data.user));
    return { ok: true };
  }, [wallet.publicKey, wallet.signMessage, supabaseClient, authUser]);

  const hasAccess = useCallback((purchase: PurchaseRecord) => {
    if (purchase.status === "Refunded") return false;
    if (purchase.kind === "License") return true;
    return Math.floor(Date.now() / 1000) < purchase.expiresAtSecs;
  }, []);

  const isTrialOpen = useCallback((purchase: PurchaseRecord) => {
    const trial = purchase.trialWindowSecs ?? 0;
    return purchase.status === "Escrowed" && Math.floor(Date.now() / 1000) <= purchase.createdAtSecs + trial;
  }, []);

  const canRefund = useCallback((purchase: PurchaseRecord) => isTrialOpen(purchase) && purchase.firstUsedAtSecs === 0, [isTrialOpen]);
  const canClaim = useCallback((purchase: PurchaseRecord) => purchase.status === "Escrowed" && !isTrialOpen(purchase), [isTrialOpen]);

  const purchaseAgent = useCallback(async (agent: AgentListing, kind: PurchaseKind, _days: number) => {
    if (!authUser) return { ok: false, error: "Sign in before making a purchase." };
    if (!isPublicKeyAddress(agent.onchainPubkey)) return { ok: false, error: "This agent is not published on Solana yet." };
    if (!walletSigner) return { ok: false, error: "Connect Phantom after signing in to purchase this Devnet listing." };
    try {
      const result = await purchaseOnChain({ connection, wallet: walletSigner, listingPubkey: agent.onchainPubkey, kind });
      const now = Math.floor(Date.now() / 1000);
      const purchase: PurchaseRecord = {
        id: result.purchasePubkey,
        onchainPubkey: result.purchasePubkey,
        listingId: agent.id,
        listingPubkey: agent.onchainPubkey,
        buyerWallet: walletSigner.publicKey.toBase58(),
        creatorWallet: agent.creatorWallet,
        kind,
        days: result.rentDays,
        amountUsdc: result.amountUsdc,
        status: "Escrowed",
        createdAtSecs: now,
        expiresAtSecs: kind === "Rental" ? now + result.rentDays * 86400 : 0,
        firstUsedAtSecs: 0,
        rating: 0,
        txSignature: result.signature,
        trialWindowSecs: result.trialWindowSecs
      };
      setState((prev) => ({ ...prev, purchases: [purchase, ...prev.purchases] }));
      return { ok: true, purchase };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Devnet purchase failed." };
    }
  }, [authUser, walletSigner, connection]);

  const approvePurchase = useCallback(async (purchaseId: string, rating: number, _reviewText?: string) => {
    const purchase = state.purchases.find((item) => item.id === purchaseId);
    if (!purchase || purchase.status !== "Escrowed") return { ok: false, error: "This purchase is no longer escrowed." };
    if (!walletSigner) return { ok: false, error: "Connect the purchasing wallet before approving." };
    try {
      const signature = await approveOnChain({ connection, wallet: walletSigner, purchasePubkey: purchase.onchainPubkey, rating });
      setState((prev) => ({ ...prev, purchases: prev.purchases.map((item) => item.id === purchaseId ? { ...item, status: "Released", rating, settlementTxSignature: signature } : item) }));
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet approval failed." }; }
  }, [state.purchases, walletSigner, connection]);

  const refundPurchase = useCallback(async (purchaseId: string) => {
    const purchase = state.purchases.find((item) => item.id === purchaseId);
    if (!purchase || !canRefund(purchase)) return { ok: false, error: "Refund unavailable: the trial ended or the agent was used." };
    if (!walletSigner) return { ok: false, error: "Connect the purchasing wallet before requesting a refund." };
    try {
      const signature = await refundOnChain({ connection, wallet: walletSigner, purchasePubkey: purchase.onchainPubkey });
      setState((prev) => ({ ...prev, purchases: prev.purchases.map((item) => item.id === purchaseId ? { ...item, status: "Refunded", settlementTxSignature: signature } : item) }));
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet refund failed." }; }
  }, [state.purchases, canRefund, walletSigner, connection]);

  const claimAfterWindow = useCallback(async (purchaseId: string) => {
    const purchase = state.purchases.find((item) => item.id === purchaseId);
    if (!purchase || !canClaim(purchase)) return { ok: false, error: "The trial window has not ended." };
    if (!walletSigner) return { ok: false, error: "Connect the creator wallet before claiming escrow." };
    try {
      const signature = await claimOnChain({ connection, wallet: walletSigner, purchasePubkey: purchase.onchainPubkey });
      setState((prev) => ({ ...prev, purchases: prev.purchases.map((item) => item.id === purchaseId ? { ...item, status: "Released", settlementTxSignature: signature } : item) }));
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet claim failed." }; }
  }, [state.purchases, canClaim, walletSigner, connection]);

  const createListing = useCallback(async (input: { name: string; category: string; description: string; endpointUrl: string; inputHint: string; rentPriceUsdc: number; rentDays: number; buyPriceUsdc: number }) => {
    if (!authUser) return { ok: false, error: "Sign in before publishing an agent." };
    if (!authUser.isOrg) return { ok: false, error: "Choose a Builder account to publish an agent." };
    if (!walletSigner) return { ok: false, error: "Connect Phantom after signing in to publish on Devnet." };
    const creatorWallet = walletSigner.publicKey.toBase58();
    if (input.rentPriceUsdc < 0 || input.buyPriceUsdc < 0 || (input.rentPriceUsdc <= 0 && input.buyPriceUsdc <= 0)) return { ok: false, error: "Set a positive rent or license price." };
    const listingId = Date.now();
    let onchainPubkey: string;
    try {
      ({ listingPubkey: onchainPubkey } = await createListingOnChain({ connection, wallet: walletSigner, listingId, rentPriceUsdc: input.rentPriceUsdc, rentDays: input.rentDays, buyPriceUsdc: input.buyPriceUsdc }));
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet listing failed." }; }
    const metadata = await saveListingMetadata({ onchainPubkey, creatorWallet, listingId, name: input.name.trim(), description: input.description.trim(), category: input.category, inputHint: input.inputHint, endpointUrl: input.endpointUrl.trim() });
    const defaultInput = (() => { try { const value = JSON.parse(input.inputHint); return value && typeof value === "object" ? value as Record<string, unknown> : {}; } catch { return {}; } })();
    const listing: AgentListing = {
      id: `ag_${onchainPubkey}`,
      onchainPubkey,
      listingId,
      creatorWallet,
      builderName: authUser.name,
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
      verified: false,
      onchainVerified: true,
      rentalsCount: 0,
      licensesCount: 0,
      ratingSum: 0,
      ratingCount: 0,
      totalEarnedUsdc: 0,
      reviews: []
    };
    setState((prev) => ({ ...prev, agents: [listing, ...prev.agents.filter((item) => item.id !== listing.id)] }));
    if (!metadata.ok) showToast(`Listing is live on Devnet, but its profile was not saved: ${metadata.error}`);
    return { ok: true, listing };
  }, [authUser, walletSigner, connection, showToast]);

  const toggleListingActive = useCallback(async (agentId: string) => {
    const listing = state.agents.find((item) => item.id === agentId);
    if (!listing || !isPublicKeyAddress(listing.onchainPubkey)) return { ok: false, error: "This agent has no on-chain listing." };
    if (!walletSigner) return { ok: false, error: "Connect the creator wallet before changing listing status." };
    try {
      await updateListingOnChain({ connection, wallet: walletSigner, listingPubkey: listing.onchainPubkey, active: !listing.active });
      setState((prev) => ({ ...prev, agents: prev.agents.map((item) => item.id === agentId ? { ...item, active: !item.active } : item) }));
      return { ok: true };
    } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Devnet listing update failed." }; }
  }, [state.agents, walletSigner, connection]);

  const value: VimsirContextValue = {
    theme: state.theme,
    toggleTheme,
    onChainReady: isOnChainConfigured(),
    supabaseConfigured,
    authLoading,
    authUser,
    isAuthenticated: Boolean(authUser),
    activeWalletAddress,
    agents: state.agents,
    purchases: state.purchases,
    toastMessage,
    showToast,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    linkWalletToAccount,
    hasAccess,
    isTrialOpen,
    canRefund,
    canClaim,
    purchaseAgent,
    approvePurchase,
    refundPurchase,
    claimAfterWindow,
    createListing,
    toggleListingActive
  };

  return <VimsirContext.Provider value={value}>{children}</VimsirContext.Provider>;
}

export function useVimsir() {
  const context = useContext(VimsirContext);
  if (!context) throw new Error("useVimsir must be used inside VimsirProvider");
  return context;
}
