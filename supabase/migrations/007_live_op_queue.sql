-- ============================================================================
-- HealthBridge — Migration 007: Live OP Queue Management System
-- Tables:
--   op_queue_sessions, op_queue_entries, doctor_availability,
--   consultation_durations, queue_notifications, queue_audit_logs
-- Uses unique constraints + atomic token allocation to prevent duplicates.
-- ============================================================================

do $$ begin
  create type public.op_queue_status as enum (
    'booked', 'checked_in', 'waiting', 'called',
    'in_consultation', 'completed', 'skipped', 'absent', 'cancelled'
  );
exception when duplicate_object then null; end $$;

-- 1. OP QUEUE SESSIONS (one per hospital + doctor + date + shift)
create table if not exists public.op_queue_sessions (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  department text not null default 'General Medicine',
  session_date date not null default current_date,
  session_name text not null default 'Morning OP',
  avg_consultation_minutes integer not null default 10 check (avg_consultation_minutes > 0),
  delay_minutes integer not null default 0 check (delay_minutes >= 0),
  is_paused boolean not null default false,
  last_token_number integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hospital_id, doctor_id, session_date, session_name)
);

-- 2. OP QUEUE ENTRIES
create table if not exists public.op_queue_entries (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.op_queue_sessions (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  patient_id uuid references public.profiles (id) on delete set null,
  patient_name text not null,
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  department text not null default 'General Medicine',
  appointment_date date not null default current_date,
  token_number integer not null check (token_number > 0),
  queue_position integer not null default 1,
  priority_level text not null default 'normal' check (priority_level in ('normal', 'priority', 'emergency')),
  priority_reason text,
  status public.op_queue_status not null default 'booked',
  is_walk_in boolean not null default false,
  checked_in_at timestamptz,
  called_at timestamptz,
  consultation_started_at timestamptz,
  consultation_completed_at timestamptz,
  estimated_wait_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, token_number)
);

create index if not exists idx_op_queue_entries_session on public.op_queue_entries (session_id, queue_position);
create index if not exists idx_op_queue_entries_patient on public.op_queue_entries (patient_id, appointment_date desc);

-- 3. DOCTOR AVAILABILITY
create table if not exists public.doctor_availability (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  day_of_week text not null,
  session_name text not null default 'Morning OP',
  start_time text not null,
  end_time text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. CONSULTATION DURATIONS (actual historical averages)
create table if not exists public.consultation_durations (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  queue_entry_id uuid references public.op_queue_entries (id) on delete set null,
  duration_minutes integer not null check (duration_minutes > 0 and duration_minutes <= 180),
  recorded_at timestamptz not null default now()
);

-- 5. QUEUE NOTIFICATIONS
create table if not exists public.queue_notifications (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.profiles (id) on delete cascade,
  queue_entry_id uuid references public.op_queue_entries (id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info' check (type in ('info', 'warning', 'success', 'urgent')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. QUEUE AUDIT LOGS (priority changes, status overrides, delays)
create table if not exists public.queue_audit_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.op_queue_sessions (id) on delete cascade,
  queue_entry_id uuid references public.op_queue_entries (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  details text not null,
  created_at timestamptz not null default now()
);

-- Atomic token allocation function (prevents duplicate tokens under concurrency)
create or replace function public.allocate_op_queue_token(
  p_session_id uuid,
  p_patient_id uuid,
  p_patient_name text,
  p_hospital_id uuid,
  p_doctor_id uuid,
  p_department text,
  p_appointment_date date,
  p_appointment_id uuid default null,
  p_is_walk_in boolean default false
)
returns public.op_queue_entries
language plpgsql
security definer
as $$
declare
  v_token integer;
  v_entry public.op_queue_entries;
begin
  update public.op_queue_sessions
  set last_token_number = last_token_number + 1,
      updated_at = now()
  where id = p_session_id
  returning last_token_number into v_token;

  if v_token is null then
    raise exception 'OP queue session not found';
  end if;

  insert into public.op_queue_entries (
    session_id, appointment_id, patient_id, patient_name,
    hospital_id, doctor_id, department, appointment_date,
    token_number, queue_position, status, is_walk_in
  ) values (
    p_session_id, p_appointment_id, p_patient_id, p_patient_name,
    p_hospital_id, p_doctor_id, p_department, p_appointment_date,
    v_token, v_token, case when p_is_walk_in then 'waiting'::public.op_queue_status else 'booked'::public.op_queue_status end,
    p_is_walk_in
  )
  returning * into v_entry;

  return v_entry;
end;
$$;

-- RLS
alter table public.op_queue_sessions enable row level security;
alter table public.op_queue_entries enable row level security;
alter table public.doctor_availability enable row level security;
alter table public.consultation_durations enable row level security;
alter table public.queue_notifications enable row level security;
alter table public.queue_audit_logs enable row level security;

create policy "Queue sessions are readable" on public.op_queue_sessions for select using (true);
create policy "Staff manage queue sessions" on public.op_queue_sessions for all
  using (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or doctor_id = public.current_doctor_id()
  );

create policy "Patients see own queue entries, staff see hospital/doctor" on public.op_queue_entries for select
  using (
    patient_id = auth.uid()
    or doctor_id = public.current_doctor_id()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or public.is_platform_admin()
  );

create policy "Authenticated users or staff insert queue entries" on public.op_queue_entries for insert
  with check (
    patient_id = auth.uid()
    or doctor_id = public.current_doctor_id()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or public.is_platform_admin()
  );

create policy "Staff or patient update queue entries" on public.op_queue_entries for update
  using (
    patient_id = auth.uid()
    or doctor_id = public.current_doctor_id()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or public.is_platform_admin()
  );

create policy "Doctor availability is readable" on public.doctor_availability for select using (true);
create policy "Durations readable by staff/platform" on public.consultation_durations for select using (true);
create policy "Patients read own queue notifications" on public.queue_notifications for select
  using (patient_id = auth.uid() or public.is_platform_admin());
create policy "Staff read queue audit logs" on public.queue_audit_logs for select
  using (public.is_platform_admin() or public.current_user_role() in ('doctor', 'hospital_admin'));

-- Enable Supabase Realtime on live queue tables
alter publication supabase_realtime add table public.op_queue_sessions;
alter publication supabase_realtime add table public.op_queue_entries;
alter publication supabase_realtime add table public.queue_notifications;
