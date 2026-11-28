import { AnchorProvider, BN, type Idl, Program } from "@coral-xyz/anchor";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
import { Connection, PublicKey } from "@solana/web3.js";

export const DEVNET_RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";

export const VIMSIR_PROGRAM_ID_STR = process.env.NEXT_PUBLIC_PROGRAM_ID || "";
export const VIMSIR_USDC_MINT_STR = process.env.NEXT_PUBLIC_USDC_MINT || "";

/**
 * True when teammates have configured NEXT_PUBLIC_PROGRAM_ID and NEXT_PUBLIC_USDC_MINT.
 */
export function isOnChainConfigured(): boolean {
  return Boolean(VIMSIR_PROGRAM_ID_STR && VIMSIR_USDC_MINT_STR);
}

export function getProgramId(): PublicKey | null {
  if (!VIMSIR_PROGRAM_ID_STR) return null;
  try {
    return new PublicKey(VIMSIR_PROGRAM_ID_STR);
  } catch {
    return null;
  }
}

export function getUsdcMint(): PublicKey | null {
  if (!VIMSIR_USDC_MINT_STR) return null;
  try {
    return new PublicKey(VIMSIR_USDC_MINT_STR);
  } catch {
    return null;
  }
}

export function solanaExplorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function solanaExplorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

// PDA derivations matching ARCHITECTURE.md
export function getConfigPda(programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("config")], programId);
}

export function getListingPda(
  programId: PublicKey,
  creator: PublicKey,
  listingId: number | bigint
): [PublicKey, number] {
  const idBuf = new BN(listingId.toString()).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [Buffer.from("listing"), creator.toBuffer(), idBuf],
    programId
  );
}

export function getPurchasePda(
  programId: PublicKey,
  listing: PublicKey,
  buyer: PublicKey,
  nonce: number | bigint
): [PublicKey, number] {
  const nonceBuf = new BN(nonce.toString()).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [Buffer.from("purchase"), listing.toBuffer(), buyer.toBuffer(), nonceBuf],
    programId
  );
}

export function getVaultPda(
  programId: PublicKey,
  purchase: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), purchase.toBuffer()],
    programId
  );
}

/**
 * Instantiate an Anchor Program once teammates provide the generated IDL JSON.
 */
export function createVimsirProgram(
  connection: Connection,
  wallet: AnchorWallet,
  idl: Idl
): Program {
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed"
  });
  return new Program(idl, provider);
}

/**
 * Helper to build the exact wallet signature message expected by /api/agents/[id]/invoke.
 */
export function buildInvokeSignatureMessage(
  listingPubkey: string,
  purchasePubkey: string,
  timestampSecs: number
): string {
  return `vimsir-invoke:${listingPubkey}:${purchasePubkey}:${timestampSecs}`;
}
