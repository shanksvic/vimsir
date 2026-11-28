export type PurchaseKind = "Rental" | "License";
export type PurchaseStatus = "Escrowed" | "Released" | "Refunded";

export interface AgentReview {
  author: string;
  rating: number;
  text: string;
  createdAt?: string;
}

export interface AgentListing {
  id: string;
  onchainPubkey: string;
  listingId: number;
  creatorWallet: string;
  builderName: string;
  letter: string;
  name: string;
  category: string;
  shortDesc: string;
  longDesc: string;
  inputHint: string;
  defaultInput: Record<string, unknown>;
  rentPriceUsdc: number; // 0 = disabled
  oldRentPriceUsdc?: number;
  rentDays: number; // 1..30
  buyPriceUsdc: number; // 0 = disabled
  active: boolean;
  verified: boolean;
  onchainVerified: boolean;
  rentalsCount: number;
  licensesCount: number;
  ratingSum: number;
  ratingCount: number;
  totalEarnedUsdc: number;
  failsDemo?: boolean;
  reviews: AgentReview[];
}

export interface PurchaseRecord {
  id: string;
  onchainPubkey: string;
  listingId: string;
  listingPubkey: string;
  buyerWallet: string;
  creatorWallet: string;
  kind: PurchaseKind;
  days: number;
  amountUsdc: number;
  status: PurchaseStatus;
  createdAtSecs: number;
  expiresAtSecs: number; // 0 for License
  firstUsedAtSecs: number; // 0 = unused
  rating: number;
  failedAttempt?: boolean;
  txSignature?: string;
  settlementTxSignature?: string;
  trialWindowSecs?: number;
}

export type UserRole = "Buyer" | "Builder";

export interface AuthUserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isOrg: boolean;
  walletAddress?: string | null;
  source: "supabase" | "demo";
}

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: string;
  isOrg: boolean;
  wallet: string;
  usdcBalance: number;
}

export interface GatewayInvokeResult {
  ok: boolean;
  status: number;
  mode: "live" | "demo";
  output?: unknown;
  error?: string;
  markUsedTx?: string;
}
