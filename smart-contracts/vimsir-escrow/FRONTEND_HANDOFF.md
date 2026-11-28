# Vimsir Escrow — Frontend & Gateway Handoff

Here is everything you need once I send you the deployed **Program ID** and **IDL JSON** file (`vimsir_escrow.json`).

---

## 1. Setup You Need

1. **Program ID:** Replace the placeholder address with the deployed Devnet Program ID I send you.
2. **IDL File:** Import the `vimsir_escrow.json` IDL I send you into `@coral-xyz/anchor` (`new Program(idl, programId, provider)`).
3. **SPL Token Helper:** Use `@solana/spl-token` (`TOKEN_PROGRAM_ID`, `getAssociatedTokenAddressSync`) to pass user, builder, and treasury **6-decimal USDC** token accounts (`1 USDC = 1_000_000` base units).
4. **One-Time Admin Init:** Before buyers can purchase, `initializeConfig` must be called once on Devnet with our `treasury`, `oracle` (gateway signer), `usdcMint`, `feeBps = 500` (5%), and `trialWindowSecs` (`86400` for 24h prod, `120` for 2-min demo).

---

## 2. PDA Seeds (Exact Derivation)

All integer seeds (`listingId`, `nonce`) are **8-byte little-endian** (`new BN(value).toArrayLike(Buffer, "le", 8)`):

| Account | Seeds | Notes |
| --- | --- | --- |
| `config` | `["config"]` | Singleton protocol settings |
| `vaultAuthority` | `["vault_authority"]` | Program PDA signer that owns all escrow vaults |
| `listing` | `["listing", creatorPubkey, listingId_u64_le]` | Unique per builder + `listingId` |
| `purchase` | `["purchase", listingPubkey, buyerPubkey, nonce_u64_le]` | Escrow state account; `nonce` lets one buyer buy the same listing multiple times |
| `vault` | `["vault", purchasePubkey]` | Program-owned SPL token account holding locked USDC |

---

## 3. Program Instructions

### `initializeConfig(feeBps, trialWindowSecs)`
- **Who signs:** `admin` (deployer/platform admin)
- **Inputs:**
  - `feeBps`: `number` (`u16`, default `500` = 5%, max `10000`)
  - `trialWindowSecs`: `BN` (`i64`, e.g. `86400` prod, `120` demo)
- **Accounts:** `config`, `admin` (signer), `treasury`, `oracle`, `usdcMint` (must have 6 decimals), `systemProgram`

### `updateConfig(feeBps, trialWindowSecs, treasury, oracle, newAdmin)`
- **Who signs:** `admin`
- **Inputs:** Pass `null` for any field you don't want to change (`Option<T>`), plus `usdcMint` in accounts (existing or new 6-decimal mint).
- **Accounts:** `config`, `admin` (signer), `usdcMint`
- *Note:* Existing escrows keep the `fee_bps`, `trial_window_secs`, and `usdc_mint` snapshotted when created.

### `createListing(listingId, rentPrice, rentDays, buyPrice, active)`
- **Who signs:** `creator` (Builder)
- **Inputs:**
  - `listingId`: `BN` (`u64`)
  - `rentPrice`: `BN` (`u64`, 6-decimal USDC base units; `0` disables Rental)
  - `rentDays`: `number` (`u8`, `1`–`30` when `rentPrice > 0`)
  - `buyPrice`: `BN` (`u64`, 6-decimal USDC base units; `0` disables License)
  - `active`: `boolean`
- **Accounts:** `listing`, `creator` (signer), `systemProgram`

### `updateListing(rentPrice, rentDays, buyPrice, active)`
- **Who signs:** `creator` (Builder)
- **Inputs:** `Option<T>` values (`null` to keep current value).
- **Accounts:** `listing`, `creator` (signer)
- *Note:* Price edits only affect new purchases; existing escrows keep their locked snapshot price.

### `purchase(kind, nonce)`
- **Who signs:** `buyer`
- **Inputs:**
  - `kind`: `{ rental: {} }` or `{ license: {} }`
  - `nonce`: `BN` (`u64`, e.g. `Date.now()` or sequential counter per buyer+listing)
- **Accounts:** `config`, `listing`, `purchase`, `vaultAuthority`, `vault`, `usdcMint`, `buyer` (signer), `buyerTokenAccount` (buyer's USDC ATA), `tokenProgram`, `systemProgram`
- **What it does:** Locks `rentPrice` or `buyPrice` USDC from `buyerTokenAccount` into `vault` and creates `purchase` in `Escrowed` state.

### `markUsed()` *(Backend / Gateway Only)*
- **Who signs:** `oracle` (`config.oracle`)
- **Inputs:** None
- **Accounts:** `config`, `purchase`, `oracle` (signer)
- **What it does:** Called once after the first HTTP `200` response from the builder's endpoint; sets `firstUsedAt` and permanently blocks `refund`.

### `approve(rating)`
- **Who signs:** `buyer`
- **Inputs:**
  - `rating`: `number | null` (`1`–`5` or `null`)
- **Accounts:** `config`, `purchase`, `vaultAuthority`, `vault`, `buyer` (signer), `builderTokenAccount` (creator's USDC ATA), `treasuryTokenAccount` (treasury's USDC ATA), `tokenProgram`
- **What it does:** Releases `amount - fee` (95% default) to builder, `fee` (5% default) to treasury, sets `status = Released`, and closes `vault`.

### `claimAfterWindow()`
- **Who signs:** `creator` (Builder)
- **Inputs:** None
- **Accounts:** `config`, `purchase`, `vaultAuthority`, `vault`, `creator` (signer), `buyer` (receives closed vault SOL rent), `builderTokenAccount`, `treasuryTokenAccount`, `tokenProgram`
- **What it does:** Callable when `now > createdAt + trialWindowSecs` and still `Escrowed`. Pays 95% to builder / 5% to treasury, sets `status = Released`, and closes `vault`.

### `refund()`
- **Who signs:** `buyer`
- **Inputs:** None
- **Accounts:** `purchase`, `vaultAuthority`, `vault`, `buyer` (signer), `buyerTokenAccount`, `tokenProgram`
- **What it does:** Callable only while `Escrowed`, `now <= createdAt + trialWindowSecs`, and `firstUsedAt == 0`. Returns 100% USDC to buyer, sets `status = Refunded` (access revoked), and closes `vault`.

---

## 4. Reading Purchase State & Gateway Access Rule

Fetch any escrow on-chain via:
```ts
const p = await program.account.purchase.fetch(purchasePda);
```

Check if a buyer currently has access (matches on-chain `Purchase::has_access`):
```ts
const nowSec = Math.floor(Date.now() / 1000);
const statusOk = "escrowed" in p.status || "released" in p.status;
const termOk = "license" in p.kind || ("rental" in p.kind && nowSec < p.expiresAt.toNumber());
const hasAccess = statusOk && termOk;
```

*Note:* After `approve`, `claimAfterWindow`, or `refund`, the `vault` token account is closed (returning its SOL rent to the buyer), while the `purchase` state account stays on-chain in its terminal `Released` or `Refunded` status so the gateway can verify `hasAccess` and prevent nonce replay.

---

## 5. Emitted Anchor Events (for UI / Indexer)

- `ConfigInitialized`, `ConfigUpdated`
- `ListingCreated`, `ListingUpdated`
- `PurchaseCreated`
- `PurchaseMarkedUsed`
- `EscrowReleased` (`viaApproval`, `rating`, `fee`, `builderAmount`)
- `EscrowRefunded`
