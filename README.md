# Vimsir

Vimsir is an AI agent marketplace demo where buyers discover focused tools and creators publish agents. Its Solana Anchor escrow program supports agent listings, time-based rentals and lifetime licenses, and USDC settlement. The web app uses Supabase Auth when project credentials are configured and keeps wallet connection behind sign-in. The Anchor client is linked to the deployed Devnet program for builder listing management and escrow actions on valid on-chain listings. Seeded showcase agents and their purchases remain demo data; gateway access enforcement and listing metadata persistence are not yet complete.

## Links

- **Live demo:** [vimsir.vercel.app](https://vimsir.vercel.app)
- **Public repository:** [github.com/shanksvic/vimsir](https://github.com/shanksvic/vimsir)
- **Solana Devnet program:** [DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5](https://explorer.solana.com/address/DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5?cluster=devnet)
- **Demo video under 3 minutes:** Not published yet.

## Solana track status

| Requirement | Status |
| --- | --- |
| Project name and short description | Vimsir marketplace description above |
| Unique Rust Solana program | Anchor program source included at [`smart-contracts/vimsir-escrow/programs/vimsir-escrow/src/lib.rs`](smart-contracts/vimsir-escrow/programs/vimsir-escrow/src/lib.rs) |
| Devnet deployment address | `DBk75Q2oZGobcTNPenKYVm5kZjaUD9LpDhf7ysGocBQ5` (Devnet account confirmed executable via RPC) |
| Public GitHub repository | [shanksvic/vimsir](https://github.com/shanksvic/vimsir) |
| README and setup | This file; see contract setup below |
| Demo video under 3 minutes | Still needed |
| Live demo link | [vimsir.vercel.app](https://vimsir.vercel.app) |
| Solana SDK use | Anchor Rust + TypeScript client/test dependencies; web checkout is not yet wired to on-chain transactions |

**Submission status:** the Rust source and a Devnet program address are now documented. The demo video is still missing, and the contract tests have not been run successfully in this environment. The frontend build and demo endpoint tests are checked separately below. The supplied TypeScript test harness had malformed imports and a broken `describe` declaration; those syntax issues have been repaired, but the Anchor CLI, Rust toolchain, and local validator are not available here to compile or execute it. Verify with the commands below before presenting the contract as tested.

## Contract overview

The Anchor program provides configuration, listing management, escrowed purchases, usage marking, buyer approval, timed creator claims, and buyer refunds. The frontend handoff and PDA/account details are in [`smart-contracts/vimsir-escrow/FRONTEND_HANDOFF.md`](smart-contracts/vimsir-escrow/FRONTEND_HANDOFF.md). The IDL and program address are included in that same directory. The application documentation is available at [`/docs`](https://vimsir.vercel.app/docs) and explains the integration flow and current limits.

The Devnet account is executable, but this does not establish that its deployed binary matches the source in this repository. Anchor provides `anchor verify <PROGRAM_ID>` to compare a locally compiled artifact with deployed bytecode. To run that without installing Anchor on your PC, use a remote Linux workspace such as GitHub Codespaces with the project toolchain, then run the command from `smart-contracts/vimsir-escrow`. Verification requires a compatible build artifact; this repository currently does not include the program-address keypair needed by some Anchor build setups, so the remote workspace may need the original program keypair or an adjusted reproducible-build process. Do not upload or commit a deployer/upgrade-authority keypair. Before production use, verify the deployed program build and initialize the on-chain config with the intended USDC mint, treasury, oracle, fee, and trial window. Never commit deployer keypairs.

### Build and test the Anchor program

Requirements: Solana CLI, Anchor CLI compatible with Anchor 0.29, Rust, Node.js, and Yarn. From the repository root:

```bash
cd smart-contracts/vimsir-escrow
yarn install
anchor build
anchor test
```

`Anchor.toml` defaults to a local validator for tests and includes the Devnet program ID. Devnet deployment is a separate operation and needs an authorized deployer wallet; no deployment command is included here to avoid accidental program writes.

## Run the web demo

Requirements: Node.js 20 or newer and npm.

```bash
git clone https://github.com/shanksvic/vimsir.git
cd vimsir/app
npm install
```

Copy `.env.example` to `app/.env.local` from the repository root, then configure `GEMINI_API_KEY` if you want to try Scout's Gemini-backed demo. The key must remain server-side; do not use a `NEXT_PUBLIC_` variable for it.

```bash
# From the repository root, on macOS/Linux:
cp .env.example app/.env.local

# From app/:
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Supabase Auth requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`; until those are configured in Vercel, sign-in is the labeled local sandbox. The demo wallet and sample data are not production identity or persistence. Scout needs a valid server-side Gemini API key, which is intentionally deferred.

## Checks

From the repository root, run the demo endpoint tests:

```bash
node --test agents/endpoints.test.mjs
```

Build the Next.js app from `app/`:

```bash
npm run build
```

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS
- Solana Anchor Rust program and TypeScript client/test dependencies
- Phantom wallet adapter in the frontend
- Supabase client/schema and optional Supabase Auth
- Gemini API for the Scout agent demo
- Node.js demo endpoints for Scout and Echo

## Configuration and secrets

See [`.env.example`](.env.example). Never commit `.env.local`, service-role keys, Gemini API keys, or wallet keypairs.
