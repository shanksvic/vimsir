# DEV_PLAN.md — Vimsir

## Current Phase
**MVP integration and polish (in progress)** (Sat 28 Nov). The Devnet Anchor program and IDL are linked in the Next.js client; the public marketplace, auth UI, wallet gating, and documentation route are present. The gateway, production Supabase configuration, metadata persistence, Gemini key, and demo video remain outstanding.

## Timeline (hackathon: 27–29 Nov 2026)
| Phase | When | Outcome |
|---|---|---|
| 0. Setup | Fri night | Rust, Solana CLI, Anchor installed and verified; repo scaffolded; devnet wallet funded |
| 1. Anchor program | Fri night → Sat midday | All instructions + tests green; deployed to devnet |
| 2. App core | Sat | Wallet connect, create listing, marketplace, rent/buy, my purchases, approve/refund |
| 3. Gateway + demo agents | Sat evening → Sun morning | Signature + on-chain access check, `mark_used`, Scout and broken agents live |
| 4. Polish + submission | Sun | Dashboard, README, demo video, pitch, deployed app |

If a phase runs late, cut STRETCH and Should-have items from `PRD.md`. Never cut Phase 1 tests.

## Milestones
**M0** Toolchain verified (`rustc`, `solana`, `anchor`, `node`, `yarn`); devnet configured; `anchor init` scaffold passes `anchor test`.
**M1** Escrow logic proven locally by tests (purchase, approve, claim, refund, mark_used, expiry data, wrong-signer rejections).
**M2** Program on devnet; program ID in README and app config; test USDC mint created and funded.
**M3** Builder lists an agent; buyer rents and buys it from the UI.
**M4** Buyer uses an agent through the gateway; expired rental is refused; refund works with the broken agent; approval pays the builder on Explorer.
**M5** Submission package ready.

## Backlog (priority order)
### Phase 0
- [ ] Install WSL2 + toolchain per `AGENT_INSTRUCTIONS.md` §1; verify versions
- [ ] Create repo, `anchor init`, commit scaffold, `.gitignore` for keypairs/`.env`/`target`
- [ ] Dev wallet on devnet, airdrop SOL; oracle keypair; treasury token account
### Phase 1 — Anchor program
- [ ] `Config` + `initialize_config`
- [ ] `Listing` + `create_listing`, `update_listing`
- [ ] `Purchase` + vault + `purchase` (Rental and License)
- [ ] `mark_used` (oracle-only)
- [ ] `approve` (fee split, rating, stats)
- [ ] `claim_after_window`
- [ ] `refund` (window open and unused)
- [ ] Error enum and events
- [ ] Tests for every instruction and failure rule; use 1–3 second windows in tests
- [ ] Deploy to devnet; record program ID
### Phase 2 — App core
- [x] Next.js + Tailwind + wallet adapter (Phantom, devnet)
- [x] `lib/program.ts` from generated IDL (PDA helpers + Anchor Program factory + Explorer links; awaiting teammates' IDL JSON)
- [x] Create-listing form → `create_listing` → save to Supabase (`/builder` + `app/lib/api.ts`)
- [x] Marketplace list + listing detail (Rent / Buy buttons) (`/`, `/discover`, `/agents/[id]`)
- [x] `purchase` flow (escrow checkout modal + state adapter; awaiting teammates' Program ID)
- [x] My Purchases page: status, expiry, Use agent, Approve + rating, Refund (`/purchases`)
### Phase 3 — Gateway + demo agents
- [x] Supabase SQL schema (`supabase/schema.sql`) with RLS + server-only `listing_secrets` (hosted project & keys still pending)
- [ ] Gateway `/api/agents/[id]/invoke`: wallet signature, access check, forward, logs
- [ ] Endpoint security (https only, private-IP block, timeout, size cap, HMAC)
- [ ] `mark_used` on first successful response
- [x] `agents/scout` (Firecrawl Search API + fixed pitch template) and `agents/broken` (always errors `502`) + unit tests
### Phase 4 — Polish
- [ ] Builder dashboard (listings, rentals, licenses, earnings)
- [ ] Demo script: list → rent → use → approve; buy license; broken agent → refund; expired rental refused
- [ ] README (setup, program ID, diagram), demo video, pitch answers ("why on-chain?", "why not ChatGPT?")
- [ ] Deploy app (Vercel) with env vars

## In Progress
- Configure Vimsir Supabase credentials in Vercel so email/password auth is live in production.
- Implement and secure `/api/agents/[id]/invoke`, connect listing metadata persistence, and mark first successful usage on chain.
- Complete a funded Devnet end-to-end buyer journey; showcase entries remain local demo data.
- Record and publish the under-3-minute demo video.

## Done
- [x] PRD, ARCHITECTURE, DEV_PLAN written for the sale + rent model
- [x] Build Context Memory initialised
- [x] Interactive UI prototype (`demo/`) modeled on `market.near.ai`
- [x] `.env.example` and `supabase/schema.sql` created
- [x] `agents/shared/endpoint-server.mjs`, `agents/scout/server.mjs`, `agents/broken/server.mjs`, and `agents/endpoints.test.mjs` created and passing (`3/3` tests)
- [x] Live Next.js 15 App Router frontend (`app/`) built with TypeScript, Tailwind CSS v4, Phantom wallet adapter, `app/lib/program.ts`, `app/lib/api.ts`, and `app/lib/supabase.ts` (`next build` passing)

## Blockers
- HP EliteBook 820 G3 BIOS has `VirtualizationFirmwareEnabled: False`, preventing WSL2 Ubuntu installation (`HCS_E_HYPERV_NOT_INSTALLED`). Needed before `anchor init` / `anchor build` / `anchor test`.

## Working Agreement
- Follow `AI_Starter.md` and `AGENT_INSTRUCTIONS.md` every session. One phase at a time.
- After each completed item: run tests, then append a session to `Build-Context-Memory.json`.
