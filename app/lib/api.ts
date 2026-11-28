import { buildInvokeSignatureMessage } from "./program";
import { getSupabaseClient } from "./supabase";
import type { AgentListing, GatewayInvokeResult, PurchaseKind } from "./types";

export interface CreateListingMetadataPayload {
  onchainPubkey: string;
  creatorWallet: string;
  listingId: number;
  name: string;
  description: string;
  category: string;
  inputHint: string;
  endpointUrl: string;
}

export async function fetchLiveListings(): Promise<AgentListing[]> {
  try {
    const response = await fetch("/api/listings", { cache: "no-store" });
    if (response.ok) {
      const payload = await response.json();
      if (Array.isArray(payload?.listings)) return payload.listings;
    }
  } catch {
    // Public catalog API is not deployed yet.
  }

  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase.from("listings").select("*").order("created_at", { ascending: false });
  if (error || !data) return [];

  return data.map((row) => ({
    id: String(row.onchain_pubkey),
    onchainPubkey: String(row.onchain_pubkey),
    listingId: Number(row.listing_id || 0),
    creatorWallet: String(row.creator_wallet),
    builderName: `${String(row.creator_wallet).slice(0, 4)}…${String(row.creator_wallet).slice(-4)}`,
    letter: String(row.name || "A").charAt(0).toUpperCase(),
    name: String(row.name),
    category: String(row.category || "General"),
    shortDesc: String(row.description || ""),
    longDesc: String(row.description || ""),
    inputHint: String(row.input_hint || "{}"),
    defaultInput: safeParseJson(row.input_hint),
    rentPriceUsdc: Number(row.rent_price_usdc || 0),
    rentDays: Number(row.rent_days || 0),
    buyPriceUsdc: Number(row.buy_price_usdc || 0),
    active: true,
    verified: false,
    onchainVerified: false,
    rentalsCount: 0,
    licensesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    totalEarnedUsdc: 0,
    reviews: []
  }));
}

export async function saveListingMetadata(payload: CreateListingMetadataPayload): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (response.ok) return { ok: true };
    const body = await response.json().catch(() => ({}));
    return { ok: false, error: body.error || `Listing profile service returned HTTP ${response.status}.` };
  } catch {
    return { ok: false, error: "Listing profile service is unavailable." };
  }
}

export async function invokeScout(input: { sells: string; targets: string; location: string }): Promise<{ ok: boolean; status: number; output?: unknown; error?: string }> {
  try {
    const response = await fetch("/api/agents/scout/invoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, status: response.status, error: payload.error || `Scout returned HTTP ${response.status}.` };
    return { ok: true, status: response.status, output: payload.output };
  } catch {
    return { ok: false, status: 503, error: "Scout is unavailable. Try again later." };
  }
}

export async function invokeAgentViaGateway(params: {
  agent: AgentListing;
  purchasePubkey: string;
  kind: PurchaseKind;
  walletPublicKey?: string;
  signMessage?: (message: Uint8Array) => Promise<Uint8Array>;
  input: Record<string, unknown>;
}): Promise<GatewayInvokeResult> {
  const { agent, purchasePubkey, walletPublicKey, signMessage, input } = params;
  const timestamp = Math.floor(Date.now() / 1000);
  const message = buildInvokeSignatureMessage(agent.onchainPubkey, purchasePubkey, timestamp);
  let signature = "";
  if (signMessage) {
    const bytes = await signMessage(new TextEncoder().encode(message));
    signature = btoa(String.fromCharCode(...bytes));
  }

  try {
    const response = await fetch(`/api/agents/${encodeURIComponent(agent.id)}/invoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listing: agent.onchainPubkey, purchase: purchasePubkey, wallet: walletPublicKey || "", timestamp, signature, input })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, status: response.status, mode: "live", error: payload.error || `Agent service returned HTTP ${response.status}.` };
    return { ok: true, status: response.status, mode: "live", output: payload.output ?? payload, markUsedTx: payload.markUsedTx };
  } catch {
    return { ok: false, status: 503, mode: "live", error: "Agent service is unavailable." };
  }
}

function safeParseJson(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string") return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}
