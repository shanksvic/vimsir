import BN from "bn.js";
import assert from "assert";
import * as web3 from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
// Anchor local-validator integration tests for Vimsir Escrow.
// Requires the Anchor CLI, local validator, and the dependencies in package.json.

describe("vimsir_escrow", function () {
  // Configure the client to use the local cluster
  anchor.setProvider(anchor.AnchorProvider.env());
  const program = anchor.workspace.VimsirEscrow as anchor.Program;
  if (typeof (this as any)?.timeout === "function") {
    (this as any).timeout(60000);
  }

  const TOKEN_PROGRAM_ID = new web3.PublicKey(
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
  );
  const ASSOCIATED_TOKEN_PROGRAM_ID = new web3.PublicKey(
    "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
  );
  const MINT_SIZE = 82;
  const USDC_DECIMALS = 6;
  const FEE_BPS = 500; // 5%
  const connection = program.provider.connection;
  const adminPubkey = program.provider.publicKey;

  // Fresh role keypairs generated per run so repeated Devnet test runs stay isolated.
  const treasuryKp = new web3.Keypair();
  const oracleKp = new web3.Keypair();
  const builderKp = new web3.Keypair();
  const buyerKp = new web3.Keypair();
  const mintKp = new web3.Keypair();

  // ==========================================================================
  // Local Assertion, PDA & SPL Token Helpers (Zero External Imports)
  // ==========================================================================

  function assertTrue(condition: boolean, message: string) {
    assert(condition, `Assertion failed: ${message}`);
  }

  function assertEq(actual: unknown, expected: unknown, label: string) {
    const a = String(actual);
    const e = String(expected);
    assert(a === e, `Assertion failed (${label}): expected ${e}, got ${a}`);
  }

  async function expectFail(fn: () => Promise<unknown>, label: string) {
    let didFail = false;
    try {
      await fn();
    } catch (_err) {
      didFail = true;
    }
    assert(didFail, `Expected transaction to fail, but it succeeded: ${label}`);
  }

  async function waitSeconds(seconds: number) {
    const endMs = Date.now() + seconds * 1000;
    while (Date.now() < endMs) {
      await program.provider.connection.getSlot("confirmed");
    }
  }

  async function waitUntilOnChainTimeAfter(targetUnixSec: number) {
    const deadlineMs = Date.now() + 30_000;
    while (Date.now() < deadlineMs) {
      const slot = await connection.getSlot("confirmed");
      const blockTime = await connection.getBlockTime(slot);
      if (blockTime !== null && blockTime > targetUnixSec) {
        return;
      }
      await waitSeconds(1);
    }
    throw new Error(`Timed out waiting for blockTime > ${targetUnixSec}`);
  }

  async function confirmMethod(methodBuilder: any): Promise<string> {
    const sig = await methodBuilder.rpc({ commitment: "confirmed" });
    await connection.confirmTransaction(sig, "confirmed");
    return sig;
  }

  async function fetchWithRetry(
    accountClient: any,
    address: web3.PublicKey
  ): Promise<any> {
    let lastErr: unknown;
    const deadlineMs = Date.now() + 10_000;
    while (Date.now() < deadlineMs) {
      try {
        return await accountClient.fetch(address, "confirmed");
      } catch (err) {
        lastErr = err;
        await waitSeconds(1);
      }
    }
    throw lastErr;
  }

  function deriveAta(mint: web3.PublicKey, owner: web3.PublicKey): web3.PublicKey {
    return web3.PublicKey.findProgramAddressSync(
      [owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
      ASSOCIATED_TOKEN_PROGRAM_ID
    )[0];
  }

  function deriveListingPda(creator: web3.PublicKey, id: BN): web3.PublicKey {
    return web3.PublicKey.findProgramAddressSync(
      [Buffer.from("listing"), creator.toBuffer(), id.toArrayLike(Buffer, "le", 8)],
      program.programId
    )[0];
  }

  function derivePurchasePda(
    listing: web3.PublicKey,
    buyer: web3.PublicKey,
    nonce: BN
  ): web3.PublicKey {
    return web3.PublicKey.findProgramAddressSync(
      [
        Buffer.from("purchase"),
        listing.toBuffer(),
        buyer.toBuffer(),
        nonce.toArrayLike(Buffer, "le", 8),
      ],
      program.programId
    )[0];
  }

  function deriveVaultPda(purchase: web3.PublicKey): web3.PublicKey {
    return web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), purchase.toBuffer()],
      program.programId
    )[0];
  }

  function createInitializeMintIx(
    mint: web3.PublicKey,
    decimals: number,
    mintAuthority: web3.PublicKey
  ): web3.TransactionInstruction {
    // SPL Token InitializeMint (opcode 0) with COption::None freeze_authority = 35 bytes.
    const data = Buffer.alloc(35);
    data.writeUInt8(0, 0);
    data.writeUInt8(decimals, 1);
    mintAuthority.toBuffer().copy(data, 2);
    data.writeUInt8(0, 34); // freezeAuthority = None

    return new web3.TransactionInstruction({
      programId: TOKEN_PROGRAM_ID,
      keys: [
        { pubkey: mint, isSigner: false, isWritable: true },
        { pubkey: web3.SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
      ],
      data,
    });
  }

  function createAtaIx(
    payer: web3.PublicKey,
    ata: web3.PublicKey,
    owner: web3.PublicKey,
    mint: web3.PublicKey
  ): web3.TransactionInstruction {
    return new web3.TransactionInstruction({
      programId: ASSOCIATED_TOKEN_PROGRAM_ID,
      keys: [
        { pubkey: payer, isSigner: true, isWritable: true },
        { pubkey: ata, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: false, isWritable: false },
        { pubkey: mint, isSigner: false, isWritable: false },
        { pubkey: web3.SystemProgram.programId, isSigner: false, isWritable: false },
        { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      ],
      data: Buffer.alloc(0),
    });
  }

  function createMintToIx(
    mint: web3.PublicKey,
    destination: web3.PublicKey,
    authority: web3.PublicKey,
    amount: BN
  ): web3.TransactionInstruction {
    const data = Buffer.alloc(9);
    data.writeUInt8(7, 0); // SPL Token MintTo opcode = 7
    amount.toArrayLike(Buffer, "le", 8).copy(data, 1);

    return new web3.TransactionInstruction({
      programId: TOKEN_PROGRAM_ID,
      keys: [
        { pubkey: mint, isSigner: false, isWritable: true },
        { pubkey: destination, isSigner: false, isWritable: true },
        { pubkey: authority, isSigner: true, isWritable: false },
      ],
      data,
    });
  }

  async function getTokenBalance(tokenAccount: web3.PublicKey): Promise<BN> {
    const res = await connection.getTokenAccountBalance(tokenAccount, "confirmed");
    return new BN(res.value.amount);
  }

  async function sendTx(
    instructions: web3.TransactionInstruction[],
    extraSigners: web3.Keypair[] = []
  ) {
    const tx = new web3.Transaction().add(...instructions);
    return await program.provider.sendAndConfirm(tx, extraSigners, {
      commitment: "confirmed",
    });
  }

  // Deterministic addresses derived upfront so they are never undefined in any test.
  const usdcMint = mintKp.publicKey;
  const buyerAta = deriveAta(usdcMint, buyerKp.publicKey);
  const builderAta = deriveAta(usdcMint, builderKp.publicKey);
  const treasuryAta = deriveAta(usdcMint, treasuryKp.publicKey);

  const [configPda] = web3.PublicKey.findProgramAddressSync(
    [Buffer.from("config")],
    program.programId
  );
  const [vaultAuthorityPda] = web3.PublicKey.findProgramAddressSync(
    [Buffer.from("vault_authority")],
    program.programId
  );

  const listingId = new BN(1);
  const listingPda = deriveListingPda(builderKp.publicKey, listingId);

  let setupDone = false;

  async function ensureSetup() {
    if (setupDone) return;

    // Fund buyer and builder from pg.wallet (avoids devnet requestAirdrop 429 rate limits).
    await sendTx([
      web3.SystemProgram.transfer({
        fromPubkey: adminPubkey,
        toPubkey: builderKp.publicKey,
        lamports: Math.round(0.015 * web3.LAMPORTS_PER_SOL),
      }),
      web3.SystemProgram.transfer({
        fromPubkey: adminPubkey,
        toPubkey: buyerKp.publicKey,
        lamports: Math.round(0.05 * web3.LAMPORTS_PER_SOL),
      }),
    ]);

    // Create 6-decimal test USDC mint and role ATAs.
    const mintRent = await connection.getMinimumBalanceForRentExemption(MINT_SIZE);

    await sendTx(
      [
        web3.SystemProgram.createAccount({
          fromPubkey: adminPubkey,
          newAccountPubkey: usdcMint,
          space: MINT_SIZE,
          lamports: mintRent,
          programId: TOKEN_PROGRAM_ID,
        }),
        createInitializeMintIx(usdcMint, USDC_DECIMALS, adminPubkey),
        createAtaIx(adminPubkey, buyerAta, buyerKp.publicKey, usdcMint),
        createAtaIx(adminPubkey, builderAta, builderKp.publicKey, usdcMint),
        createAtaIx(adminPubkey, treasuryAta, treasuryKp.publicKey, usdcMint),
        createMintToIx(usdcMint, buyerAta, adminPubkey, new BN(500_000_000)), // 500 USDC
      ],
      [mintKp]
    );

    // Initialize config if first run, or update config if re-running tests on Devnet.
    const existingConfig = await connection.getAccountInfo(configPda, "confirmed");
    if (!existingConfig) {
      await confirmMethod(
        program.methods.initializeConfig(FEE_BPS, new BN(15)).accounts({
          config: configPda,
          admin: adminPubkey,
          treasury: treasuryKp.publicKey,
          oracle: oracleKp.publicKey,
          usdcMint,
          systemProgram: web3.SystemProgram.programId,
        })
      );
    } else {
      await confirmMethod(
        program.methods
          .updateConfig(
            FEE_BPS,
            new BN(15),
            treasuryKp.publicKey,
            oracleKp.publicKey,
            null
          )
          .accounts({
            config: configPda,
            admin: adminPubkey,
            usdcMint,
          })
      );
    }

    // Builder creates an active listing: 10 USDC for 7-day Rental, 100 USDC for License.
    await confirmMethod(
      program.methods
        .createListing(
          listingId,
          new BN(10_000_000), // 10 USDC
          7, // 7-day rental
          new BN(100_000_000), // 100 USDC
          true
        )
        .accounts({
          listing: listingPda,
          creator: builderKp.publicKey,
          systemProgram: web3.SystemProgram.programId,
        })
        .signers([builderKp])
    );

    setupDone = true;
  }

  // ==========================================================================
  // Tests
  // ==========================================================================

  it("1. Sets up test USDC mint, role ATAs, protocol config, and active listing", async () => {
    await ensureSetup();

    const cfg = await fetchWithRetry(program.account.config, configPda);
    assertEq(cfg.feeBps, FEE_BPS, "config.feeBps");
    assertEq(cfg.trialWindowSecs.toNumber(), 15, "config trial duration");
    assertEq(cfg.treasury.toBase58(), treasuryKp.publicKey.toBase58(), "config.treasury");
    assertEq(cfg.oracle.toBase58(), oracleKp.publicKey.toBase58(), "config.oracle");
    assertEq(cfg.usdcMint.toBase58(), usdcMint.toBase58(), "config.usdcMint");

    const listing = await fetchWithRetry(program.account.listing, listingPda);
    assertEq(listing.rentPrice.toNumber(), 10_000_000, "listing.rentPrice");
    assertEq(listing.buyPrice.toNumber(), 100_000_000, "listing.buyPrice");
    assertEq(listing.rentDays, 7, "listing.rentDays");
    assertTrue(listing.active, "listing.active");
  });

  it("2. Locks USDC, snapshots price across edits, enforces mark_used lockout, and splits 95/5 on approve", async () => {
    await ensureSetup();

    const nonce = new BN(1);
    const purchasePda = derivePurchasePda(listingPda, buyerKp.publicKey, nonce);
    const vaultPda = deriveVaultPda(purchasePda);

    const buyerBefore = await getTokenBalance(buyerAta);

    await confirmMethod(
      program.methods
        .purchase({ rental: {} }, nonce)
        .accounts({
          config: configPda,
          listing: listingPda,
          purchase: purchasePda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          usdcMint,
          buyer: buyerKp.publicKey,
          buyerTokenAccount: buyerAta,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: web3.SystemProgram.programId,
        })
        .signers([buyerKp])
    );

    const purchaseAcct = await fetchWithRetry(program.account.purchase, purchasePda);
    assertTrue("escrowed" in purchaseAcct.status, "status is Escrowed");
    assertTrue("rental" in purchaseAcct.kind, "kind is Rental");
    assertEq(purchaseAcct.amount.toNumber(), 10_000_000, "locked amount is 10 USDC");
    assertEq(purchaseAcct.firstUsedAt.toNumber(), 0, "firstUsedAt starts at 0");
    assertEq(
      purchaseAcct.expiresAt.sub(purchaseAcct.createdAt).toNumber(),
      7 * 86_400,
      "rental duration is 7 days"
    );

    const vaultBal = await getTokenBalance(vaultPda);
    assertEq(vaultBal.toNumber(), 10_000_000, "vault holds 10 USDC");
    const buyerAfterLock = await getTokenBalance(buyerAta);
    assertEq(buyerBefore.sub(buyerAfterLock).toNumber(), 10_000_000, "buyer debited 10 USDC");

    // Builder edits rent_price to 25 USDC; existing escrow must remain unaffected at 10 USDC.
    await confirmMethod(
      program.methods
        .updateListing(new BN(25_000_000), null, null, null)
        .accounts({
          listing: listingPda,
          creator: builderKp.publicKey,
        })
        .signers([builderKp])
    );

    const purchaseAfterEdit = await fetchWithRetry(program.account.purchase, purchasePda);
    assertEq(purchaseAfterEdit.amount.toNumber(), 10_000_000, "snapshot unchanged after price edit");

    // Role & timing restrictions before usage.
    await expectFail(
      () =>
        program.methods
          .markUsed()
          .accounts({
            config: configPda,
            purchase: purchasePda,
            oracle: buyerKp.publicKey,
          })
          .signers([buyerKp])
          .rpc(),
      "non-oracle cannot call mark_used"
    );

    await expectFail(
      () =>
        program.methods
          .approve(5)
          .accounts({
            config: configPda,
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            buyer: builderKp.publicKey,
            builderTokenAccount: builderAta,
            treasuryTokenAccount: treasuryAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([builderKp])
          .rpc(),
      "non-buyer cannot call approve"
    );

    await expectFail(
      () =>
        program.methods
          .refund()
          .accounts({
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            buyer: builderKp.publicKey,
            buyerTokenAccount: builderAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([builderKp])
          .rpc(),
      "builder cannot call refund"
    );

    // Oracle marks the purchase used after first HTTP 200.
    await confirmMethod(
      program.methods
        .markUsed()
        .accounts({
          config: configPda,
          purchase: purchasePda,
          oracle: oracleKp.publicKey,
        })
        .signers([oracleKp])
    );

    const usedPurchase = await fetchWithRetry(program.account.purchase, purchasePda);
    assertTrue(usedPurchase.firstUsedAt.toNumber() > 0, "firstUsedAt recorded");

    // Oracle cannot call mark_used twice.
    await expectFail(
      () =>
        program.methods
          .markUsed()
          .accounts({
            config: configPda,
            purchase: purchasePda,
            oracle: oracleKp.publicKey,
          })
          .signers([oracleKp])
          .rpc(),
      "oracle cannot call mark_used twice"
    );

    // Buyer cannot refund after mark_used.
    await expectFail(
      () =>
        program.methods
          .refund()
          .accounts({
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            buyer: buyerKp.publicKey,
            buyerTokenAccount: buyerAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([buyerKp])
          .rpc(),
      "refund blocked after first_used_at is set"
    );

    // Buyer approves with rating = 5 -> 9.50 USDC to builder, 0.50 USDC to treasury, vault closed.
    const builderBefore = await getTokenBalance(builderAta);
    const treasuryBefore = await getTokenBalance(treasuryAta);

    await confirmMethod(
      program.methods
        .approve(5)
        .accounts({
          config: configPda,
          purchase: purchasePda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          buyer: buyerKp.publicKey,
          builderTokenAccount: builderAta,
          treasuryTokenAccount: treasuryAta,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([buyerKp])
    );

    const released = await fetchWithRetry(program.account.purchase, purchasePda);
    assertTrue("released" in released.status, "status is Released");
    assertEq(released.rating, 5, "rating saved as 5");

    const builderAfter = await getTokenBalance(builderAta);
    const treasuryAfter = await getTokenBalance(treasuryAta);
    assertEq(builderAfter.sub(builderBefore).toNumber(), 9_500_000, "builder received 95%");
    assertEq(treasuryAfter.sub(treasuryBefore).toNumber(), 500_000, "treasury received 5%");

    const vaultInfo = await connection.getAccountInfo(vaultPda, "confirmed");
    assertTrue(vaultInfo === null, "vault token account closed after approve");

    // Double-release blocked.
    await expectFail(
      () =>
        program.methods
          .approve(4)
          .accounts({
            config: configPda,
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            buyer: buyerKp.publicKey,
            builderTokenAccount: builderAta,
            treasuryTokenAccount: treasuryAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([buyerKp])
          .rpc(),
      "cannot double-approve"
    );
  });

  it("3. Allows 100% buyer refund inside trial period when unused and revokes access", async () => {
    await ensureSetup();

    const nonce = new BN(2);
    const purchasePda = derivePurchasePda(listingPda, buyerKp.publicKey, nonce);
    const vaultPda = deriveVaultPda(purchasePda);

    const buyerBefore = await getTokenBalance(buyerAta);

    // Purchase lifetime License (100 USDC) while trial duration is 15 seconds.
    await confirmMethod(
      program.methods
        .purchase({ license: {} }, nonce)
        .accounts({
          config: configPda,
          listing: listingPda,
          purchase: purchasePda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          usdcMint,
          buyer: buyerKp.publicKey,
          buyerTokenAccount: buyerAta,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: web3.SystemProgram.programId,
        })
        .signers([buyerKp])
    );

    const created = await fetchWithRetry(program.account.purchase, purchasePda);
    assertTrue("license" in created.kind, "kind is License");
    assertEq(created.amount.toNumber(), 100_000_000, "license locked 100 USDC");
    assertEq(created.expiresAt.toNumber(), 0, "license expiresAt is 0");

    // Builder cannot claim before trial period expires.
    await expectFail(
      () =>
        program.methods
          .claimAfterWindow()
          .accounts({
            config: configPda,
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            creator: builderKp.publicKey,
            buyer: buyerKp.publicKey,
            builderTokenAccount: builderAta,
            treasuryTokenAccount: treasuryAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([builderKp])
          .rpc(),
      "builder cannot claim before trial period ends"
    );

    // Buyer refunds 100% because first_used_at == 0 and within trial period.
    await confirmMethod(
      program.methods
        .refund()
        .accounts({
          purchase: purchasePda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          buyer: buyerKp.publicKey,
          buyerTokenAccount: buyerAta,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([buyerKp])
    );

    const refunded = await fetchWithRetry(program.account.purchase, purchasePda);
    assertTrue("refunded" in refunded.status, "status is Refunded");

    const buyerAfter = await getTokenBalance(buyerAta);
    assertEq(buyerAfter.toString(), buyerBefore.toString(), "buyer received 100% refund");

    const vaultInfo = await connection.getAccountInfo(vaultPda, "confirmed");
    assertTrue(vaultInfo === null, "vault token account closed after refund");

    // Oracle cannot mark_used after refund (access revoked), and buyer cannot double-refund.
    await expectFail(
      () =>
        program.methods
          .markUsed()
          .accounts({
            config: configPda,
            purchase: purchasePda,
            oracle: oracleKp.publicKey,
          })
          .signers([oracleKp])
          .rpc(),
      "cannot mark_used after refund"
    );

    await expectFail(
      () =>
        program.methods
          .refund()
          .accounts({
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            buyer: buyerKp.publicKey,
            buyerTokenAccount: buyerAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([buyerKp])
          .rpc(),
      "cannot double-refund"
    );
  });

  it("4. Blocks refund after trial period and lets builder claim 95/5 after expiration", async () => {
    await ensureSetup();

    // Ensure listing rent_price is 25 USDC even if this test runs individually.
    await confirmMethod(
      program.methods
        .updateListing(new BN(25_000_000), null, null, true)
        .accounts({
          listing: listingPda,
          creator: builderKp.publicKey,
        })
        .signers([builderKp])
    );

    // Switch config to 2-second test trial duration.
    await confirmMethod(
      program.methods
        .updateConfig(null, new BN(2), null, null, null)
        .accounts({
          config: configPda,
          admin: adminPubkey,
          usdcMint,
        })
    );

    const nonce = new BN(3);
    const purchasePda = derivePurchasePda(listingPda, buyerKp.publicKey, nonce);
    const vaultPda = deriveVaultPda(purchasePda);

    // Rental uses the 25 USDC price.
    await confirmMethod(
      program.methods
        .purchase({ rental: {} }, nonce)
        .accounts({
          config: configPda,
          listing: listingPda,
          purchase: purchasePda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          usdcMint,
          buyer: buyerKp.publicKey,
          buyerTokenAccount: buyerAta,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: web3.SystemProgram.programId,
        })
        .signers([buyerKp])
    );

    const purchaseAcct = await fetchWithRetry(program.account.purchase, purchasePda);
    assertEq(purchaseAcct.amount.toNumber(), 25_000_000, "rental uses updated 25 USDC price");

    // Wait until on-chain blockTime > created_at + trial duration (+1s buffer for Devnet clock jitter).
    const trialPeriodEnd =
      purchaseAcct.createdAt.toNumber() + purchaseAcct.trialWindowSecs.toNumber();
    await waitUntilOnChainTimeAfter(trialPeriodEnd + 1);

    // Buyer can no longer refund once the trial period has expired.
    await expectFail(
      () =>
        program.methods
          .refund()
          .accounts({
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            buyer: buyerKp.publicKey,
            buyerTokenAccount: buyerAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([buyerKp])
          .rpc(),
      "refund rejected after trial period expires"
    );

    const builderBefore = await getTokenBalance(builderAta);
    const treasuryBefore = await getTokenBalance(treasuryAta);

    // Builder claims 95% (23.75 USDC) and treasury gets 5% (1.25 USDC).
    await confirmMethod(
      program.methods
        .claimAfterWindow()
        .accounts({
          config: configPda,
          purchase: purchasePda,
          vaultAuthority: vaultAuthorityPda,
          vault: vaultPda,
          creator: builderKp.publicKey,
          buyer: buyerKp.publicKey,
          builderTokenAccount: builderAta,
          treasuryTokenAccount: treasuryAta,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([builderKp])
    );

    const claimed = await fetchWithRetry(program.account.purchase, purchasePda);
    assertTrue("released" in claimed.status, "status is Released after builder claim");
    assertEq(claimed.rating, null, "rating remains null when claimed after trial period");

    const builderAfter = await getTokenBalance(builderAta);
    const treasuryAfter = await getTokenBalance(treasuryAta);
    assertEq(builderAfter.sub(builderBefore).toNumber(), 23_750_000, "builder received 23.75 USDC");
    assertEq(treasuryAfter.sub(treasuryBefore).toNumber(), 1_250_000, "treasury received 1.25 USDC");

    const vaultInfo = await connection.getAccountInfo(vaultPda, "confirmed");
    assertTrue(vaultInfo === null, "vault token account closed after builder claim");

    // Cannot claim twice.
    await expectFail(
      () =>
        program.methods
          .claimAfterWindow()
          .accounts({
            config: configPda,
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            creator: builderKp.publicKey,
            buyer: buyerKp.publicKey,
            builderTokenAccount: builderAta,
            treasuryTokenAccount: treasuryAta,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([builderKp])
          .rpc(),
      "cannot claim twice after trial period"
    );
  });

  it("5. Blocks purchases on inactive listings", async () => {
    await ensureSetup();

    await confirmMethod(
      program.methods
        .updateListing(null, null, null, false)
        .accounts({
          listing: listingPda,
          creator: builderKp.publicKey,
        })
        .signers([builderKp])
    );

    const nonce = new BN(4);
    const purchasePda = derivePurchasePda(listingPda, buyerKp.publicKey, nonce);
    const vaultPda = deriveVaultPda(purchasePda);

    await expectFail(
      () =>
        program.methods
          .purchase({ rental: {} }, nonce)
          .accounts({
            config: configPda,
            listing: listingPda,
            purchase: purchasePda,
            vaultAuthority: vaultAuthorityPda,
            vault: vaultPda,
            usdcMint,
            buyer: buyerKp.publicKey,
            buyerTokenAccount: buyerAta,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: web3.SystemProgram.programId,
          })
          .signers([buyerKp])
          .rpc(),
      "cannot purchase inactive listing"
    );
  });
});