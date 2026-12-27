-- ============================================================================
-- HealthBridge — Migration 008: Real OTP Verification & Device Security
-- Tables: verified_contacts, user_devices, login_activity, device_notifications
-- Never stores passwords, OTPs, or private secrets.
-- ============================================================================

alter table public.profiles
  add column if not exists email_verified boolean not null default false,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists google_user_id text;

-- 1. VERIFIED CONTACTS (tracks genuinely verified email / phone via Supabase Auth)
create table if not exists public.verified_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  contact_type text not null check (contact_type in ('email', 'phone')),
  contact_value text not null,
  verification_method text not null check (verification_method in ('google_oauth', 'email_otp', 'sms_otp')),
  google_user_id text,
  verified_at timestamptz not null default now(),
  unique (user_id, contact_type, contact_value)
);

create index if not exists idx_verified_contacts_user on public.verified_contacts (user_id);

-- 2. USER DEVICES (non-invasive device session tracking; no passwords or OTPs)
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  device_id text not null,
  device_label text not null,
  browser text not null,
  os text not null,
  is_trusted boolean not null default false,
  is_revoked boolean not null default false,
  login_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, device_id)
);

create index if not exists idx_user_devices_user on public.user_devices (user_id, last_active_at desc);

-- 3. LOGIN ACTIVITY
create table if not exists public.login_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  device_id text not null,
  browser text not null,
  os text not null,
  auth_method text not null,
  event_type text not null default 'login' check (event_type in ('login', 'new_device', 'revoked', 'logout_all', 'password_reset')),
  created_at timestamptz not null default now()
);

create index if not exists idx_login_activity_user on public.login_activity (user_id, created_at desc);

-- 4. DEVICE NOTIFICATIONS
create table if not exists public.device_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  device_id text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_device_notifications_user on public.device_notifications (user_id, created_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (Users can only access their own records)
-- ============================================================================
alter table public.verified_contacts enable row level security;
alter table public.user_devices enable row level security;
alter table public.login_activity enable row level security;
alter table public.device_notifications enable row level security;

drop policy if exists "Users manage own verified contacts" on public.verified_contacts;
create policy "Users manage own verified contacts"
  on public.verified_contacts for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users manage own devices" on public.user_devices;
create policy "Users manage own devices"
  on public.user_devices for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users read and log own login activity" on public.login_activity;
create policy "Users read and log own login activity"
  on public.login_activity for select
  using (user_id = auth.uid());

drop policy if exists "Users insert own login activity" on public.login_activity;
create policy "Users insert own login activity"
  on public.login_activity for insert
  with check (user_id = auth.uid());

drop policy if exists "Users manage own device notifications" on public.device_notifications;
create policy "Users manage own device notifications"
  on public.device_notifications for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
