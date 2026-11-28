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

/**
 * Fetches listings from /api/listings or Supabase public `listings` table when configured.
 * Returns null when backend is not connected yet so callers can use local demo state.
 */
export async function fetchLiveListings(): Promise<AgentListing[] | null> {
  try {
    const res = await fetch("/api/listings", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.listings)) return data.listings;
    }
  } catch {
    // Backend route not deployed yet; try public Supabase read next
  }

  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("listings")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) return null;

  return data.map((row) => ({
    id: String(row.id),
    onchainPubkey: String(row.onchain_pubkey),
    listingId: Number(row.listing_id || 0),
    creatorWallet: String(row.creator_wallet),
    builderName: `${String(row.creator_wallet).slice(0, 4)}...${String(row.creator_wallet).slice(-4)}`,
    letter: String(row.name || "A").charAt(0).toUpperCase(),
    name: String(row.name),
    category: String(row.category || "General"),
    shortDesc: String(row.description || ""),
    longDesc: String(row.description || ""),
    inputHint: String(row.input_hint || "{}"),
    defaultInput: safeParseJson(row.input_hint),
    rentPriceUsdc: 5,
    rentDays: 7,
    buyPriceUsdc: 120,
    active: true,
    verified: true,
    onchainVerified: true,
    rentalsCount: 0,
    licensesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    totalEarnedUsdc: 0,
    reviews: []
  }));
}

/**
 * Sends off-chain metadata + server-only endpoint URL to teammates' POST /api/listings route.
 */
export async function saveListingMetadata(
  payload: CreateListingMetadataPayload
): Promise<{ ok: boolean; mode: "live" | "demo"; error?: string }> {
  try {
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.ok) return { ok: true, mode: "live" };
    if (res.status === 404 || res.status === 405) {
      return { ok: true, mode: "demo" };
    }
    const body = await res.json().catch(() => ({}));
    return { ok: false, mode: "live", error: body.error || `HTTP ${res.status}` };
  } catch {
    return { ok: true, mode: "demo" };
  }
}

/**
 * Calls teammates' /api/agents/[id]/invoke gateway with a Phantom wallet signature.
 * Falls back cleanly to local demo simulation if the backend route isn't live yet.
 */
export async function invokeAgentViaGateway(params: {
  agent: AgentListing;
  purchasePubkey: string;
  kind: PurchaseKind;
  walletPublicKey?: string;
  signMessage?: (message: Uint8Array) => Promise<Uint8Array>;
  input: Record<string, unknown>;
}): Promise<GatewayInvokeResult> {
  const { agent, purchasePubkey, walletPublicKey, signMessage, input } = params;

  if (agent.id === "scout") {
    try {
      const res = await fetch("/api/demo-agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, status: res.status, mode: "demo", error: json.error || "Scout could not complete this run." };
      return { ok: true, status: res.status, mode: "demo", output: json.output };
    } catch {
      return { ok: false, status: 503, mode: "demo", error: "Scout is unavailable. Check the demo server and Gemini setup." };
    }
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const message = buildInvokeSignatureMessage(agent.onchainPubkey, purchasePubkey, timestamp);

  let signatureBase64 = "";
  if (signMessage) {
    const encoded = new TextEncoder().encode(message);
    const sigBytes = await signMessage(encoded);
    signatureBase64 = btoa(String.fromCharCode(...sigBytes));
  }

  try {
    const res = await fetch(`/api/agents/${encodeURIComponent(agent.id)}/invoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listing: agent.onchainPubkey,
        purchase: purchasePubkey,
        wallet: walletPublicKey || "",
        timestamp,
        signature: signatureBase64,
        input
      })
    });

    if (res.status !== 404) {
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        return {
          ok: true,
          status: res.status,
          mode: "live",
          output: json.output ?? json,
          markUsedTx: json.markUsedTx
        };
      }
      return {
        ok: false,
        status: res.status,
        mode: "live",
        error: json.error || `Gateway returned HTTP ${res.status}`
      };
    }
  } catch {
    // Route not deployed yet -> fall through to demo simulation
  }

  // Demo fallback while teammates finish backend gateway
  if (agent.failsDemo) {
    return {
      ok: false,
      status: 502,
      mode: "demo",
      error: "Sample agent failed (502). No on-chain usage was recorded in this demo."
    };
  }

  if (agent.id === "scout" || agent.name.toLowerCase().includes("scout")) {
    const targets = String(input.targets || "businesses");
    const location = String(input.location || "Lagos");
    return {
      ok: true,
      status: 200,
      mode: "demo",
      output: {
        query: `${targets} in ${location}`,
        count: 2,
        leads: [
          { name: `SmileCare ${targets}`, website_status: "missing_own_site", confidence: 0.94 },
          { name: `Harbor ${targets} Group`, website_status: "weak_website", confidence: 0.89 }
        ]
      }
    };
  }

  return {
    ok: true,
    status: 200,
    mode: "demo",
    output: { agent: agent.name, status: "ok", received_input: input }
  };
}

function safeParseJson(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
