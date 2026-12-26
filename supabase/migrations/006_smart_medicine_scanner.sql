-- ============================================================================
-- HealthBridge — Migration 006: Smart Medicine Scanner
-- Tables: medicine_scans, medicine_information_cache, medicine_sources
-- Strict RLS: users can access only their own scan records.
-- Uploaded images are stored ONLY when store_image_consent = true.
-- ============================================================================

create table if not exists public.medicine_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  medicine_name text not null,
  generic_name text,
  strength text,
  dosage_form text,
  manufacturer text,
  batch_number text,
  expiry_date text,
  barcode text,
  identification_status text not null default 'unverified'
    check (identification_status in ('confirmed', 'needs_verification', 'unverified')),
  store_image_consent boolean not null default false,
  image_reference text,
  verified_sources jsonb not null default '[]'::jsonb,
  scanned_at timestamptz not null default now()
);

create index if not exists idx_medicine_scans_user on public.medicine_scans (user_id, scanned_at desc);

create table if not exists public.medicine_information_cache (
  id uuid primary key default gen_random_uuid(),
  lookup_key text not null unique,
  brand_name text,
  generic_name text,
  manufacturer text,
  dosage_form text,
  overview jsonb not null default '{}'::jsonb,
  last_fetched_at timestamptz not null default now()
);

create table if not exists public.medicine_sources (
  id uuid primary key default gen_random_uuid(),
  medicine_cache_id uuid references public.medicine_information_cache (id) on delete cascade,
  source_name text not null,
  source_url text not null,
  source_type text not null default 'regulatory'
    check (source_type in ('regulatory', 'official_label', 'government_education')),
  accessed_at timestamptz not null default now()
);

-- RLS Policies
alter table public.medicine_scans enable row level security;
alter table public.medicine_information_cache enable row level security;
alter table public.medicine_sources enable row level security;

drop policy if exists "Users read own medicine scans" on public.medicine_scans;
create policy "Users read own medicine scans"
  on public.medicine_scans for select
  using (user_id = auth.uid() or public.is_platform_admin());

drop policy if exists "Users insert own medicine scans" on public.medicine_scans;
create policy "Users insert own medicine scans"
  on public.medicine_scans for insert
  with check (user_id = auth.uid());

drop policy if exists "Users delete own medicine scans" on public.medicine_scans;
create policy "Users delete own medicine scans"
  on public.medicine_scans for delete
  using (user_id = auth.uid() or public.is_platform_admin());

drop policy if exists "Medicine cache is publicly readable" on public.medicine_information_cache;
create policy "Medicine cache is publicly readable"
  on public.medicine_information_cache for select using (true);

drop policy if exists "Medicine sources are publicly readable" on public.medicine_sources;
create policy "Medicine sources are publicly readable"
  on public.medicine_sources for select using (true);
