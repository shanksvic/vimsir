-- Vimsir Off-Chain Schema (Supabase Postgres)
-- Source of truth for payments and access remains the Solana Anchor program.

create extension if not exists "pgcrypto";

-- Public marketplace metadata (paired with on-chain Listing PDA)
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  onchain_pubkey text not null unique,
  creator_wallet text not null,
  listing_id bigint not null,
  name text not null check (char_length(name) <= 32),
  description text not null,
  category text not null,
  input_hint text not null default '{}',
  created_at timestamptz not null default now(),
  unique (creator_wallet, listing_id)
);

create index if not exists idx_listings_creator on public.listings (creator_wallet);
create index if not exists idx_listings_category on public.listings (category);

-- Strictly server-only secrets: RLS enabled with zero public policies.
-- Only the Next.js server / gateway using SUPABASE_SERVICE_ROLE_KEY can read or write.
create table if not exists public.listing_secrets (
  listing_pubkey text primary key references public.listings (onchain_pubkey) on delete cascade,
  endpoint_url text not null,
  endpoint_secret text not null,
  created_at timestamptz not null default now()
);

-- Gateway invocation audit log
create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  purchase_pubkey text not null,
  listing_pubkey text not null references public.listings (onchain_pubkey) on delete cascade,
  buyer_wallet text not null,
  ok boolean not null,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists idx_usage_logs_purchase on public.usage_logs (purchase_pubkey, created_at desc);
create index if not exists idx_usage_logs_listing on public.usage_logs (listing_pubkey, created_at desc);

-- Row Level Security
alter table public.listings enable row level security;
alter table public.listing_secrets enable row level security;
alter table public.usage_logs enable row level security;

-- Public read access for marketplace listings only
drop policy if exists "Public can read listings" on public.listings;
create policy "Public can read listings"
  on public.listings
  for select
  using (true);

-- Note: No public select/insert/update/delete policies on listing_secrets or usage_logs.
-- Server routes use SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS).
