import {
  AnchorProvider,
  BN,
  Program,
  type Idl
} from "@coral-xyz/anchor";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID
} from "@solana/spl-token";
import { Connection, PublicKey, SystemProgram } from "@solana/web3.js";
import legacyIdl from "../../smart-contracts/vimsir-escrow/idl.json";
import type { PurchaseKind } from "./types";

export const DEVNET_RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const VIMSIR_PROGRAM_ID_STR =
  process.env.NEXT_PUBLIC_PROGRAM_ID || "DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5";
export const VIMSIR_USDC_MINT_STR =
  process.env.NEXT_PUBLIC_USDC_MINT || "GLv5da77SRTvj4CTFGm8SgcLwECTqeA5YcwxpmpoDTxg";
export const VIMSIR_IDL = legacyIdl as unknown as Idl;

export function isOnChainConfigured(): boolean {
  return Boolean(getProgramId() && getUsdcMint());
}

export function getProgramId(): PublicKey | null {
  try {
    return new PublicKey(VIMSIR_PROGRAM_ID_STR);
  } catch {
    return null;
  }
}

export function getUsdcMint(): PublicKey | null {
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

export function getConfigPda(programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("config")], programId);
}

export function getVaultAuthorityPda(programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("vault_authority")], programId);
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

export function getVaultPda(programId: PublicKey, purchase: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), purchase.toBuffer()],
    programId
  );
}

export function createVimsirProgram(
  connection: Connection,
  wallet: AnchorWallet,
  idl: Idl = VIMSIR_IDL
): Program {
  const programId = getProgramId();
  if (!programId) throw new Error("The Vimsir Devnet program address is invalid.");
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed"
  });
  return new Program(idl, programId, provider);
}

export function buildInvokeSignatureMessage(
  listingPubkey: string,
  purchasePubkey: string,
  timestampSecs: number
): string {
  return `vimsir-invoke:${listingPubkey}:${purchasePubkey}:${timestampSecs}`;
}

function anchorWallet(wallet: AnchorWallet): AnchorWallet {
  return wallet;
}

export async function createListingOnChain(params: {
  connection: Connection;
  wallet: AnchorWallet;
  listingId: number;
  rentPriceUsdc: number;
  rentDays: number;
  buyPriceUsdc: number;
}): Promise<{ listingPubkey: string; signature: string }> {
  const { connection, wallet, listingId, rentPriceUsdc, rentDays, buyPriceUsdc } = params;
  const programId = getProgramId()!;
  const creator = wallet.publicKey;
  const [listing] = getListingPda(programId, creator, listingId);
  const program = createVimsirProgram(connection, anchorWallet(wallet));
  const signature = await program.methods
    .createListing(
      new BN(listingId),
      new BN(Math.round(rentPriceUsdc * 1_000_000)),
      rentDays,
      new BN(Math.round(buyPriceUsdc * 1_000_000)),
      true
    )
    .accounts({ listing, creator, systemProgram: SystemProgram.programId })
    .rpc();
  return { listingPubkey: listing.toBase58(), signature };
}

export async function purchaseOnChain(params: {
  connection: Connection;
  wallet: AnchorWallet;
  listingPubkey: string;
  kind: PurchaseKind;
}): Promise<{ purchasePubkey: string; signature: string; nonce: number; amountUsdc: number; rentDays: number; trialWindowSecs: number }> {
  const { connection, wallet, listingPubkey, kind } = params;
  const programId = getProgramId()!;
  const mint = getUsdcMint()!;
  const listing = new PublicKey(listingPubkey);
  const buyer = wallet.publicKey;
  const nonce = Date.now();
  const [config] = getConfigPda(programId);
  const [vaultAuthority] = getVaultAuthorityPda(programId);
  const [purchase] = getPurchasePda(programId, listing, buyer, nonce);
  const [vault] = getVaultPda(programId, purchase);
  const buyerTokenAccount = getAssociatedTokenAddressSync(mint, buyer);
  const program = createVimsirProgram(connection, anchorWallet(wallet));
  const listingState = await program.account.listing.fetch(listing) as { active: boolean; rentPrice: BN; buyPrice: BN; rentDays: number };
  if (!listingState.active) throw new Error("This on-chain listing is paused.");
  const configState = await program.account.config.fetch(config) as { usdcMint: PublicKey; treasury: PublicKey; trialWindowSecs: BN };
  if (!configState.usdcMint.equals(mint)) throw new Error("The app test token does not match the escrow config.");
  const amount = kind === "Rental" ? listingState.rentPrice : listingState.buyPrice;
  if (amount.isZero()) throw new Error("This on-chain purchase option is not enabled.");

  const preInstructions = [];
  if (!(await connection.getAccountInfo(buyerTokenAccount))) {
    preInstructions.push(
      createAssociatedTokenAccountInstruction(
        buyer,
        buyerTokenAccount,
        buyer,
        mint,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID
      )
    );
  }
  const ata = await connection.getAccountInfo(buyerTokenAccount);
  if (ata) {
    const tokenData = await connection.getTokenAccountBalance(buyerTokenAccount);
    if (BigInt(tokenData.value.amount) < BigInt(amount.toString())) {
      throw new Error("Your Devnet test USDC balance is too low. Ask the mint authority for test tokens.");
    }
  } else {
    throw new Error("Your wallet needs a Devnet test USDC token account before purchasing.");
  }

  const signature = await program.methods
    .purchase(kind === "Rental" ? { rental: {} } : { license: {} }, new BN(nonce))
    .accounts({
      config,
      listing,
      purchase,
      vaultAuthority,
      vault,
      usdcMint: mint,
      buyer,
      buyerTokenAccount,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId
    })
    .preInstructions(preInstructions)
    .rpc();
  return {
    purchasePubkey: purchase.toBase58(),
    signature,
    nonce,
    amountUsdc: Number(amount.toString()) / 1_000_000,
    rentDays: kind === "Rental" ? listingState.rentDays : 0,
    trialWindowSecs: Number(configState.trialWindowSecs.toString())
  };
}

export async function approveOnChain(params: {
  connection: Connection;
  wallet: AnchorWallet;
  purchasePubkey: string;
  rating: number;
}): Promise<string> {
  const { connection, wallet, purchasePubkey, rating } = params;
  const programId = getProgramId()!;
  const mint = getUsdcMint()!;
  const purchase = new PublicKey(purchasePubkey);
  const program = createVimsirProgram(connection, anchorWallet(wallet));
  const purchaseState = await program.account.purchase.fetch(purchase) as { buyer: PublicKey; creator: PublicKey };
  if (!purchaseState.buyer.equals(wallet.publicKey)) throw new Error("Only the purchasing wallet can approve this escrow.");
  const [config] = getConfigPda(programId);
  const [vaultAuthority] = getVaultAuthorityPda(programId);
  const [vault] = getVaultPda(programId, purchase);
  const builderTokenAccount = getAssociatedTokenAddressSync(mint, purchaseState.creator);
  const configState = await program.account.config.fetch(config) as { usdcMint: PublicKey; treasury: PublicKey; trialWindowSecs: BN };
  const treasuryTokenAccount = getAssociatedTokenAddressSync(mint, configState.treasury);
  const preInstructions = [];
  for (const [owner, ata] of [[purchaseState.creator, builderTokenAccount], [configState.treasury, treasuryTokenAccount]] as const) {
    if (!(await connection.getAccountInfo(ata))) {
      preInstructions.push(createAssociatedTokenAccountInstruction(wallet.publicKey, ata, owner, mint));
    }
  }
  return program.methods
    .approve(rating >= 1 && rating <= 5 ? rating : null)
    .accounts({ config, purchase, vaultAuthority, vault, buyer: wallet.publicKey, builderTokenAccount, treasuryTokenAccount, tokenProgram: TOKEN_PROGRAM_ID })
    .preInstructions(preInstructions)
    .rpc();
}

export async function refundOnChain(params: {
  connection: Connection;
  wallet: AnchorWallet;
  purchasePubkey: string;
}): Promise<string> {
  const { connection, wallet, purchasePubkey } = params;
  const programId = getProgramId()!;
  const mint = getUsdcMint()!;
  const purchase = new PublicKey(purchasePubkey);
  const [vaultAuthority] = getVaultAuthorityPda(programId);
  const [vault] = getVaultPda(programId, purchase);
  const buyer = wallet.publicKey;
  const buyerTokenAccount = getAssociatedTokenAddressSync(mint, buyer);
  const program = createVimsirProgram(connection, anchorWallet(wallet));
  const preInstructions = [];
  if (!(await connection.getAccountInfo(buyerTokenAccount))) {
    preInstructions.push(createAssociatedTokenAccountInstruction(buyer, buyerTokenAccount, buyer, mint));
  }
  return program.methods
    .refund()
    .accounts({ purchase, vaultAuthority, vault, buyer, buyerTokenAccount, tokenProgram: TOKEN_PROGRAM_ID })
    .preInstructions(preInstructions)
    .rpc();
}

export async function claimOnChain(params: {
  connection: Connection;
  wallet: AnchorWallet;
  purchasePubkey: string;
}): Promise<string> {
  const { connection, wallet, purchasePubkey } = params;
  const programId = getProgramId()!;
  const mint = getUsdcMint()!;
  const purchase = new PublicKey(purchasePubkey);
  const program = createVimsirProgram(connection, anchorWallet(wallet));
  const purchaseState = await program.account.purchase.fetch(purchase) as { buyer: PublicKey; creator: PublicKey };
  if (!purchaseState.creator.equals(wallet.publicKey)) throw new Error("Only the creator wallet can claim this escrow.");
  const config = getConfigPda(programId)[0];
  const vaultAuthority = getVaultAuthorityPda(programId)[0];
  const vault = getVaultPda(programId, purchase)[0];
  const buyer = purchaseState.buyer;
  const builderTokenAccount = getAssociatedTokenAddressSync(mint, wallet.publicKey);
  const configState = await program.account.config.fetch(config) as { usdcMint: PublicKey; treasury: PublicKey; trialWindowSecs: BN };
  const treasuryTokenAccount = getAssociatedTokenAddressSync(mint, configState.treasury);
  const preInstructions = [];
  for (const [owner, ata] of [[wallet.publicKey, builderTokenAccount], [configState.treasury, treasuryTokenAccount]] as const) {
    if (!(await connection.getAccountInfo(ata))) preInstructions.push(createAssociatedTokenAccountInstruction(wallet.publicKey, ata, owner, mint));
  }
  return program.methods
    .claimAfterWindow()
    .accounts({ config, purchase, vaultAuthority, vault, creator: wallet.publicKey, buyer, builderTokenAccount, treasuryTokenAccount, tokenProgram: TOKEN_PROGRAM_ID })
    .preInstructions(preInstructions)
    .rpc();
}
export async function updateListingOnChain(params: {
  connection: Connection;
  wallet: AnchorWallet;
  listingPubkey: string;
  active: boolean;
}): Promise<string> {
  const { connection, wallet, listingPubkey, active } = params;
  const program = createVimsirProgram(connection, wallet);
  return program.methods
    .updateListing(null, null, null, active)
    .accounts({ listing: new PublicKey(listingPubkey), creator: wallet.publicKey })
    .rpc();
}
