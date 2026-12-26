-- ============================================================================
-- HealthBridge — Migration 002: Many-to-Many Hospital–Doctor Relationship
-- Adds:
--   1. departments[] and logo_url on hospitals
--   2. doctor_hospitals junction table (doctors can practice at multiple hospitals)
--   3. Integrity trigger on appointments preventing booking a doctor at a
--      hospital where they are not registered in doctor_hospitals
-- ============================================================================

alter table public.hospitals
  add column if not exists logo_url text,
  add column if not exists departments text[] not null default '{}';

create table if not exists public.doctor_hospitals (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  department text not null default 'General Medicine',
  consultation_fee numeric(10, 2) not null default 500 check (consultation_fee >= 0),
  availability_days text[] not null default array['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  time_slots text[] not null default array['09:00 AM', '10:30 AM', '02:00 PM', '04:00 PM'],
  is_primary boolean not null default false,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (doctor_id, hospital_id)
);

create index if not exists idx_doctor_hospitals_doctor on public.doctor_hospitals (doctor_id);
create index if not exists idx_doctor_hospitals_hospital on public.doctor_hospitals (hospital_id);

-- Backfill existing doctors into doctor_hospitals
insert into public.doctor_hospitals (
  doctor_id, hospital_id, department, consultation_fee,
  availability_days, time_slots, is_primary, is_available
)
select
  d.id, d.hospital_id, d.specialization, d.consultation_fee,
  d.availability_days, d.time_slots, true, d.is_available
from public.doctors d
on conflict (doctor_id, hospital_id) do nothing;

-- Updated_at trigger
drop trigger if exists trg_doctor_hospitals_updated_at on public.doctor_hospitals;
create trigger trg_doctor_hospitals_updated_at
  before update on public.doctor_hospitals
  for each row execute function public.handle_updated_at();

-- Strictly enforce that every appointment references a valid doctor-hospital link
create or replace function public.validate_appointment_doctor_hospital()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1
    from public.doctor_hospitals dh
    where dh.doctor_id = new.doctor_id
      and dh.hospital_id = new.hospital_id
  ) then
    raise exception 'Selected doctor is not affiliated with the selected hospital.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_appointment_doctor_hospital on public.appointments;
create trigger trg_validate_appointment_doctor_hospital
  before insert or update on public.appointments
  for each row execute function public.validate_appointment_doctor_hospital();

-- Enforce unique demo token number per appointment
create unique index if not exists idx_appointments_token_unique on public.appointments (token_number);

-- Row Level Security (RLS) for doctor_hospitals
alter table public.doctor_hospitals enable row level security;

drop policy if exists "Doctor-hospital affiliations are publicly viewable" on public.doctor_hospitals;
create policy "Doctor-hospital affiliations are publicly viewable"
  on public.doctor_hospitals for select using (true);

drop policy if exists "Admins manage doctor-hospital affiliations" on public.doctor_hospitals;
create policy "Admins manage doctor-hospital affiliations"
  on public.doctor_hospitals for insert
  with check (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
  );

drop policy if exists "Doctors or admins update doctor-hospital affiliations" on public.doctor_hospitals;
create policy "Doctors or admins update doctor-hospital affiliations"
  on public.doctor_hospitals for update
  using (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or doctor_id = public.current_doctor_id()
  );

drop policy if exists "Admins delete doctor-hospital affiliations" on public.doctor_hospitals;
create policy "Admins delete doctor-hospital affiliations"
  on public.doctor_hospitals for delete
  using (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
  );
