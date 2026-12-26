-- ============================================================================
-- HealthBridge — Initial Database Schema & Row Level Security (RLS)
-- Tagline: Your Complete Healthcare Companion.
-- Note: Designed for Supabase (PostgreSQL 15+).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('patient', 'doctor', 'hospital_admin', 'platform_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.appointment_status as enum ('scheduled', 'confirmed', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.queue_status as enum ('waiting', 'called', 'in_consultation', 'completed', 'skipped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.record_type as enum ('visit', 'diagnosis', 'lab_report', 'imaging');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 1. HOSPITALS
-- ----------------------------------------------------------------------------
create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null,
  city text not null,
  address text not null,
  phone text not null,
  email text not null,
  description text not null default '',
  rating numeric(3, 2) not null default 0.00 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0,
  facilities text[] not null default '{}',
  specialties text[] not null default '{}',
  emergency_available boolean not null default true,
  established_year integer,
  beds_count integer not null default 100,
  is_verified boolean not null default true,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. PROFILES (linked to Supabase auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role public.user_role not null default 'patient',
  phone text,
  date_of_birth date,
  gender text,
  blood_group text,
  address text,
  emergency_contact text,
  allergies text[] not null default '{}',
  chronic_conditions text[] not null default '{}',
  hospital_id uuid references public.hospitals (id) on delete set null,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. DOCTORS
-- ----------------------------------------------------------------------------
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  full_name text not null,
  qualifications text not null,
  specialization text not null,
  experience_years integer not null default 1 check (experience_years >= 0),
  consultation_fee numeric(10, 2) not null default 500 check (consultation_fee >= 0),
  bio text not null default '',
  avatar_url text,
  availability_days text[] not null default array['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  time_slots text[] not null default array['09:00 AM', '10:00 AM', '11:30 AM', '02:00 PM', '04:00 PM'],
  rating numeric(3, 2) not null default 4.50 check (rating >= 0 and rating <= 5),
  languages text[] not null default array['English'],
  is_available boolean not null default true,
  license_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. APPOINTMENTS
-- ----------------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  appointment_date date not null,
  time_slot text not null,
  token_number text not null,
  queue_status public.queue_status not null default 'waiting',
  status public.appointment_status not null default 'scheduled',
  reason text not null default '',
  notes text,
  consultation_fee numeric(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_patient on public.appointments (patient_id, appointment_date desc);
create index if not exists idx_appointments_doctor on public.appointments (doctor_id, appointment_date desc);
create index if not exists idx_appointments_hospital on public.appointments (hospital_id, appointment_date desc);

-- ----------------------------------------------------------------------------
-- 5. MEDICAL RECORDS
-- ----------------------------------------------------------------------------
create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  hospital_id uuid references public.hospitals (id) on delete set null,
  appointment_id uuid references public.appointments (id) on delete set null,
  record_date date not null default current_date,
  record_type public.record_type not null default 'visit',
  title text not null,
  diagnosis text not null,
  summary text not null default '',
  report_reference text,
  vitals jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_medical_records_patient on public.medical_records (patient_id, record_date desc);

-- ----------------------------------------------------------------------------
-- 6. PRESCRIPTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid references public.doctors (id) on delete set null,
  hospital_id uuid references public.hospitals (id) on delete set null,
  appointment_id uuid references public.appointments (id) on delete set null,
  issued_date date not null default current_date,
  diagnosis text not null,
  medications jsonb not null default '[]'::jsonb,
  advice text not null default '',
  follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_prescriptions_patient on public.prescriptions (patient_id, issued_date desc);

-- ----------------------------------------------------------------------------
-- 7. MEDICINES
-- ----------------------------------------------------------------------------
create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  prescription_id uuid references public.prescriptions (id) on delete set null,
  name text not null,
  dosage text not null,
  frequency text not null,
  start_date date not null default current_date,
  end_date date not null,
  reminder_times text[] not null default array['08:00 AM'],
  instructions text not null default '',
  dose_logs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_medicines_patient on public.medicines (patient_id);

-- ----------------------------------------------------------------------------
-- 8. REVIEWS
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  patient_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reviews_hospital on public.reviews (hospital_id, created_at desc);

-- ----------------------------------------------------------------------------
-- TRIGGERS: updated_at + hospital rating recalculation + new auth user profile
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$ declare tbl text; begin
  for tbl in select unnest(array['hospitals', 'profiles', 'doctors', 'appointments', 'medical_records', 'prescriptions', 'medicines']) loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at();', tbl, tbl);
  end loop;
end $$;

create or replace function public.recalculate_hospital_rating()
returns trigger
language plpgsql
security definer
as $$
declare
  target_hospital uuid;
begin
  target_hospital := coalesce(new.hospital_id, old.hospital_id);
  update public.hospitals
  set
    rating = coalesce((select round(avg(rating)::numeric, 2) from public.reviews where hospital_id = target_hospital), 0),
    review_count = (select count(*) from public.reviews where hospital_id = target_hospital)
  where id = target_hospital;
  return null;
end;
$$;

drop trigger if exists trg_reviews_rating on public.reviews;
create trigger trg_reviews_rating
  after insert or update or delete on public.reviews
  for each row execute function public.recalculate_hospital_rating();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'patient')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- SECURITY HELPER FUNCTIONS (SECURITY DEFINER to avoid RLS recursion)
-- ----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_hospital_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select hospital_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_doctor_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.doctors where profile_id = auth.uid() limit 1;
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'platform_admin', false);
$$;

create or replace function public.is_doctor_authorized_for_patient(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.appointments a
    where a.patient_id = p_patient_id
      and a.doctor_id = public.current_doctor_id()
      and a.status <> 'cancelled'
  );
$$;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.hospitals enable row level security;
alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.appointments enable row level security;
alter table public.medical_records enable row level security;
alter table public.prescriptions enable row level security;
alter table public.medicines enable row level security;
alter table public.reviews enable row level security;

-- HOSPITALS
create policy "Hospitals are publicly viewable"
  on public.hospitals for select using (true);

create policy "Hospital admins update own hospital"
  on public.hospitals for update
  using (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and id = public.current_user_hospital_id())
  )
  with check (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and id = public.current_user_hospital_id())
  );

create policy "Platform admins insert/delete hospitals"
  on public.hospitals for insert with check (public.is_platform_admin());

create policy "Platform admins delete hospitals"
  on public.hospitals for delete using (public.is_platform_admin());

-- PROFILES
create policy "Users read own profile or authorized roles"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.is_platform_admin()
    or (public.current_user_role() = 'doctor' and public.is_doctor_authorized_for_patient(id))
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or (
      public.current_user_role() = 'hospital_admin'
      and exists (
        select 1 from public.appointments a
        where a.patient_id = profiles.id and a.hospital_id = public.current_user_hospital_id()
      )
    )
  );

create policy "Users update own profile"
  on public.profiles for update
  using (id = auth.uid() or public.is_platform_admin())
  with check (
    (id = auth.uid() and role = public.current_user_role())
    or public.is_platform_admin()
  );

create policy "Users insert own profile"
  on public.profiles for insert
  with check (id = auth.uid() or public.is_platform_admin());

-- DOCTORS
create policy "Doctors are publicly viewable"
  on public.doctors for select using (true);

create policy "Doctors manage own availability or admins manage hospital doctors"
  on public.doctors for update
  using (
    profile_id = auth.uid()
    or public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
  )
  with check (
    profile_id = auth.uid()
    or public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
  );

create policy "Hospital and platform admins insert doctors"
  on public.doctors for insert
  with check (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
  );

create policy "Hospital and platform admins delete doctors"
  on public.doctors for delete
  using (
    public.is_platform_admin()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
  );

-- APPOINTMENTS
create policy "Read relevant appointments"
  on public.appointments for select
  using (
    patient_id = auth.uid()
    or doctor_id = public.current_doctor_id()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or public.is_platform_admin()
  );

create policy "Patients book own appointments"
  on public.appointments for insert
  with check (patient_id = auth.uid() or public.is_platform_admin());

create policy "Update relevant appointments"
  on public.appointments for update
  using (
    patient_id = auth.uid()
    or doctor_id = public.current_doctor_id()
    or (public.current_user_role() = 'hospital_admin' and hospital_id = public.current_user_hospital_id())
    or public.is_platform_admin()
  );

create policy "Platform admins delete appointments"
  on public.appointments for delete using (public.is_platform_admin());

-- MEDICAL RECORDS
create policy "Patients and authorized doctors view medical records"
  on public.medical_records for select
  using (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_authorized_for_patient(patient_id))
    or public.is_platform_admin()
  );

create policy "Authorized doctors insert medical records"
  on public.medical_records for insert
  with check (
    (public.current_user_role() = 'doctor' and doctor_id = public.current_doctor_id() and public.is_doctor_authorized_for_patient(patient_id))
    or public.is_platform_admin()
  );

create policy "Authorized doctors update own medical records"
  on public.medical_records for update
  using (
    (public.current_user_role() = 'doctor' and doctor_id = public.current_doctor_id())
    or public.is_platform_admin()
  );

-- PRESCRIPTIONS
create policy "Patients and authorized doctors view prescriptions"
  on public.prescriptions for select
  using (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_authorized_for_patient(patient_id))
    or public.is_platform_admin()
  );

create policy "Authorized doctors insert prescriptions"
  on public.prescriptions for insert
  with check (
    (public.current_user_role() = 'doctor' and doctor_id = public.current_doctor_id() and public.is_doctor_authorized_for_patient(patient_id))
    or public.is_platform_admin()
  );

-- MEDICINES
create policy "Patients manage own medicines"
  on public.medicines for all
  using (patient_id = auth.uid() or public.is_platform_admin())
  with check (patient_id = auth.uid() or public.is_platform_admin());

-- REVIEWS
create policy "Reviews are publicly viewable"
  on public.reviews for select using (true);

create policy "Authenticated users add own reviews"
  on public.reviews for insert
  with check (patient_id = auth.uid());

create policy "Users or platform admins delete reviews"
  on public.reviews for delete
  using (patient_id = auth.uid() or public.is_platform_admin());
