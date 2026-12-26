-- ============================================================================
-- HealthBridge — Migration 005: Real Hospitals, Google Place IDs,
-- Source Provenance & Verification Tables
-- ============================================================================

alter table public.hospitals
  add column if not exists google_place_id text unique,
  add column if not exists latitude numeric(10, 7),
  add column if not exists longitude numeric(10, 7),
  add column if not exists website text,
  add column if not exists google_maps_uri text,
  add column if not exists hospital_type text,
  add column if not exists verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'pending', 'unverified')),
  add column if not exists last_verified_at timestamptz;

alter table public.doctors
  add column if not exists source_url text,
  add column if not exists source_name text,
  add column if not exists verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'pending', 'unverified')),
  add column if not exists last_verified_at timestamptz;

alter table public.doctor_hospitals
  add column if not exists affiliation_source_url text,
  add column if not exists verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'pending', 'unverified')),
  add column if not exists last_verified_at timestamptz;

-- Source provenance for hospitals
create table if not exists public.hospital_sources (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  source_name text not null,
  source_url text not null,
  source_type text not null default 'official_website'
    check (source_type in ('google_places', 'openstreetmap', 'official_website', 'government_registry')),
  verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'pending', 'unverified')),
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_hospital_sources_hospital on public.hospital_sources (hospital_id);

-- Source provenance for doctors
create table if not exists public.doctor_sources (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  source_name text not null,
  source_url text not null,
  source_type text not null default 'official_hospital_directory'
    check (source_type in ('official_hospital_directory', 'medical_council', 'verified_directory')),
  verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'pending', 'unverified')),
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctor_sources_doctor on public.doctor_sources (doctor_id);

-- RLS
alter table public.hospital_sources enable row level security;
alter table public.doctor_sources enable row level security;

drop policy if exists "Hospital sources are publicly viewable" on public.hospital_sources;
create policy "Hospital sources are publicly viewable"
  on public.hospital_sources for select using (true);

drop policy if exists "Admins manage hospital sources" on public.hospital_sources;
create policy "Admins manage hospital sources"
  on public.hospital_sources for all
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

drop policy if exists "Doctor sources are publicly viewable" on public.doctor_sources;
create policy "Doctor sources are publicly viewable"
  on public.doctor_sources for select using (true);

drop policy if exists "Admins manage doctor sources" on public.doctor_sources;
create policy "Admins manage doctor sources"
  on public.doctor_sources for all
  using (public.is_platform_admin())
  with check (public.is_platform_admin());
