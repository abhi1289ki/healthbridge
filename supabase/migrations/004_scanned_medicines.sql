-- ============================================================================
-- HealthBridge — Migration 004: Medicine Scanner History (scanned_medicines)
-- Strict Row Level Security: patients can access only their own scan records.
-- ============================================================================

create table if not exists public.scanned_medicines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  medicine_name text not null,
  brand_name text,
  active_ingredient text,
  manufacturer text,
  strength text,
  dosage_form text,
  mfg_date text,
  expiry_date text,
  batch_number text,
  barcode text,
  image_url text,
  raw_ocr_text text,
  safety_warnings text,
  common_uses text,
  source_name text,
  scanned_at timestamptz not null default now()
);

create index if not exists idx_scanned_medicines_user on public.scanned_medicines (user_id, scanned_at desc);

alter table public.scanned_medicines enable row level security;

drop policy if exists "Users read own scanned medicines" on public.scanned_medicines;
create policy "Users read own scanned medicines"
  on public.scanned_medicines for select
  using (user_id = auth.uid() or public.is_platform_admin());

drop policy if exists "Users insert own scanned medicines" on public.scanned_medicines;
create policy "Users insert own scanned medicines"
  on public.scanned_medicines for insert
  with check (user_id = auth.uid());

drop policy if exists "Users update own scanned medicines" on public.scanned_medicines;
create policy "Users update own scanned medicines"
  on public.scanned_medicines for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users delete own scanned medicines" on public.scanned_medicines;
create policy "Users delete own scanned medicines"
  on public.scanned_medicines for delete
  using (user_id = auth.uid() or public.is_platform_admin());
