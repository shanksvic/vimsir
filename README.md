# Vimsir

Vimsir is an AI agent marketplace on Solana. Users can browse real on-chain agent listings, while creators publish listings and manage escrow actions through a connected Devnet wallet. Scout is the only first-party agent experience; its Gemini-backed prospecting workflow requires a server-side API key.

## Links

- **Website:** [vimsir.vercel.app](https://vimsir.vercel.app)
- **Public repository:** [github.com/shanksvic/vimsir](https://github.com/shanksvic/vimsir)
- **Solana Devnet program:** [DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5](https://explorer.solana.com/address/DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5?cluster=devnet)
- **Demo video under 3 minutes:** Not published yet.

## Solana track status

| Requirement | Status |
| --- | --- |
| Project name and description | Vimsir AI agent marketplace |
| Unique Rust Solana program | Anchor source at [`smart-contracts/vimsir-escrow/programs/vimsir-escrow/src/lib.rs`](smart-contracts/vimsir-escrow/programs/vimsir-escrow/src/lib.rs) |
| Devnet deployment address | `DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5` (executable account confirmed via RPC) |
| Public GitHub repository | [shanksvic/vimsir](https://github.com/shanksvic/vimsir) |
| README and setup | This file; see below |
| Demo video under 3 minutes | Still needed |
| Live demo link | [vimsir.vercel.app](https://vimsir.vercel.app) |
| Solana SDK use | Anchor Rust program and TypeScript client/test dependencies |

The Devnet account is executable, but that alone does not prove that deployed bytecode matches the source in this repository. Contract tests have not been run successfully in this environment because the Anchor CLI, Rust toolchain, and local validator are unavailable. The demo video remains outstanding.

## Contract overview

The Anchor program provides configuration, listing management, escrowed purchases, usage marking, buyer approval, timed creator claims, and buyer refunds. The frontend handoff and PDA/account details are in [`smart-contracts/vimsir-escrow/FRONTEND_HANDOFF.md`](smart-contracts/vimsir-escrow/FRONTEND_HANDOFF.md). The IDL and program address are in that directory. The app’s [documentation page](https://vimsir.vercel.app/docs) describes the intended integration and current limitations.

For remote bytecode verification, use a Linux workspace such as GitHub Codespaces with the required toolchain, then run `anchor verify <PROGRAM_ID>` from `smart-contracts/vimsir-escrow`. Verification may require the original program keypair or a reproducible-build setup. Never upload or commit deployer or upgrade-authority keypairs. Before production, initialize the on-chain config with the intended mint, treasury, oracle, fee, and trial window.

### Build and test the Anchor program

Requirements: Solana CLI, Anchor CLI compatible with Anchor 0.29, Rust, Node.js, and Yarn.

```bash
cd smart-contracts/vimsir-escrow
yarn install
anchor build
anchor test
```

`Anchor.toml` defaults to a local validator. Devnet deployment is a separate operation and requires an authorized deployer wallet.

## Run the application

Requirements: Node.js 20 or newer and npm.

```bash
git clone https://github.com/shanksvic/vimsir.git
cd vimsir/app
npm install
```

The current MVP walkthrough uses browser-local demo accounts: users choose a username and password, and the account persists in that browser's local storage. No email is sent or verified. This demo flow stores credentials locally and is not secure for real users; wallet linking and on-chain actions still require their respective real wallet/auth flows. Replace it with Supabase Auth before using real accounts.

Set `GEMINI_API_KEY` on the server to enable Scout. Keep it server-side and never use a `NEXT_PUBLIC_` variable for this key. Without it, Scout shows a configuration error instead of fabricated output.

Copy `.env.example` to `app/.env.local`, set the required keys, then run:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No seeded listings, fake accounts, sample purchases, simulated balances, or simulated transaction outcomes are included. Marketplace data comes from actual Devnet listings; persistent metadata storage and paid agent gateway execution are not connected yet.

## Checks

From the repository root:

```bash
node --test agents/endpoints.test.mjs
```

From `app/`:

```bash
npm run build
```

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS v4
- Solana Anchor Rust program and TypeScript client
- Phantom wallet adapter
- Supabase Auth and database schema
- Gemini API integration for Scout (server-side key required)
- Node.js endpoint server for Scout’s existing research service

## Configuration and secrets

See [`.env.example`](.env.example). Never commit `.env.local`, Supabase service-role keys, Gemini API keys, or wallet keypairs.
