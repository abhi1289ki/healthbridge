-- ============================================================================
-- HealthBridge — Migration 003: Doctor Professional Records, Verified Outcomes,
-- Patient Medical History, Previous Operations, Reviews & Access Audit Logs
-- ============================================================================

-- 1. Extend doctors with professional & transparent sample credential fields
alter table public.doctors
  add column if not exists sub_specialization text,
  add column if not exists registration_number text,
  add column if not exists total_patients_treated integer,
  add column if not exists total_surgeries_performed integer,
  add column if not exists years_surgical_experience integer,
  add column if not exists previous_hospitals text[] not null default '{}',
  add column if not exists expertise_areas text[] not null default '{}',
  add column if not exists anonymized_case_examples jsonb not null default '[]'::jsonb,
  add column if not exists credentials_verified boolean not null default false,
  add column if not exists verification_notes text,
  add column if not exists review_count integer not null default 0;

-- 2. Explicit patient consent flag on appointments
alter table public.appointments
  add column if not exists record_access_authorized boolean not null default false,
  add column if not exists consent_updated_at timestamptz;

-- 3. DOCTOR PROCEDURE STATISTICS (Surgical Experience & Transparent Outcomes)
create table if not exists public.doctor_procedure_statistics (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  procedure_name text not null,
  specialization text not null,
  hospital_name text not null,
  procedures_count integer not null check (procedures_count >= 0),
  years_experience integer not null default 0 check (years_experience >= 0),
  success_rate_pct numeric(5, 2) check (success_rate_pct is null or (success_rate_pct >= 0 and success_rate_pct <= 100)),
  complication_rate_pct numeric(5, 2) check (complication_rate_pct is null or (complication_rate_pct >= 0 and complication_rate_pct <= 100)),
  reporting_period text,
  data_source text,
  verification_status text not null default 'unavailable'
    check (verification_status in ('verified_sample', 'pending_audit', 'unavailable')),
  is_sample_data boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctor_proc_stats_doctor on public.doctor_procedure_statistics (doctor_id);

-- 4. DOCTOR REVIEWS (One genuine review per completed appointment)
create table if not exists public.doctor_reviews (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  patient_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null,
  is_reported boolean not null default false,
  report_reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctor_reviews_doctor on public.doctor_reviews (doctor_id, created_at desc);

create or replace function public.recalculate_doctor_rating()
returns trigger
language plpgsql
security definer
as $$
declare
  target_doctor uuid;
begin
  target_doctor := coalesce(new.doctor_id, old.doctor_id);
  update public.doctors
  set
    rating = coalesce((select round(avg(rating)::numeric, 2) from public.doctor_reviews where doctor_id = target_doctor and not is_reported), 0),
    review_count = (select count(*) from public.doctor_reviews where doctor_id = target_doctor and not is_reported)
  where id = target_doctor;
  return null;
end;
$$;

drop trigger if exists trg_doctor_reviews_rating on public.doctor_reviews;
create trigger trg_doctor_reviews_rating
  after insert or update or delete on public.doctor_reviews
  for each row execute function public.recalculate_doctor_rating();

-- 5. PATIENT MEDICAL HISTORY (one summary row per patient)
create table if not exists public.patient_medical_history (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null unique references public.profiles (id) on delete cascade,
  previous_health_issues text not null default '',
  hospital_admissions jsonb not null default '[]'::jsonb,
  family_medical_history text not null default '',
  previous_diagnoses text not null default '',
  treatment_history text not null default '',
  uploaded_documents jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 6. PATIENT CONDITIONS
create table if not exists public.patient_conditions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  condition_name text not null,
  status text not null default 'active' check (status in ('active', 'managed', 'resolved')),
  diagnosed_date date,
  severity text default 'moderate',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_patient_conditions_patient on public.patient_conditions (patient_id);

-- 7. PATIENT SURGERIES (Previous Operations)
create table if not exists public.patient_surgeries (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  operation_name text not null,
  operation_date date not null,
  hospital_name text not null,
  operating_doctor_name text not null,
  reason text not null default '',
  treatment_details text not null default '',
  recovery_status text not null default 'recovered' check (recovery_status in ('recovering', 'recovered', 'follow_up_needed')),
  follow_up_date date,
  report_attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_patient_surgeries_patient on public.patient_surgeries (patient_id, operation_date desc);

-- 8. PATIENT MEDICATIONS (Current & Previous)
create table if not exists public.patient_medications (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  dosage text not null,
  frequency text not null,
  status text not null default 'current' check (status in ('current', 'previous')),
  start_date date not null default current_date,
  end_date date,
  prescribed_by text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_patient_medications_patient on public.patient_medications (patient_id);

-- 9. MEDICAL RECORD ACCESS & AUDIT LOGS
create table if not exists public.medical_record_access_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  resource_type text not null,
  resource_summary text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_access_logs_patient on public.medical_record_access_logs (patient_id, created_at desc);

-- Helper: Strict explicit patient authorization for doctors
create or replace function public.is_doctor_consented_for_patient(p_patient_id uuid)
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
      and a.record_access_authorized = true
  );
$$;

-- Updated_at trigger for patient_medical_history
drop trigger if exists trg_patient_medical_history_updated_at on public.patient_medical_history;
create trigger trg_patient_medical_history_updated_at
  before update on public.patient_medical_history
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Patients: own records.
-- Doctors: ONLY patients who explicitly authorized them (record_access_authorized = true).
-- Hospital Admins: NO unrestricted access to private patient medical records.
-- ============================================================================
alter table public.doctor_procedure_statistics enable row level security;
alter table public.doctor_reviews enable row level security;
alter table public.patient_medical_history enable row level security;
alter table public.patient_conditions enable row level security;
alter table public.patient_surgeries enable row level security;
alter table public.patient_medications enable row level security;
alter table public.medical_record_access_logs enable row level security;

-- Public read on verified doctor procedure stats & doctor reviews
create policy "Procedure stats are publicly viewable"
  on public.doctor_procedure_statistics for select using (true);
create policy "Admins manage procedure stats"
  on public.doctor_procedure_statistics for all
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

create policy "Doctor reviews are publicly viewable"
  on public.doctor_reviews for select using (true);
create policy "Patients review only completed own appointments"
  on public.doctor_reviews for insert
  with check (
    patient_id = auth.uid()
    and exists (
      select 1 from public.appointments a
      where a.id = appointment_id
        and a.patient_id = auth.uid()
        and a.doctor_id = doctor_id
        and a.status = 'completed'
    )
  );
create policy "Authenticated users can report reviews"
  on public.doctor_reviews for update
  using (auth.uid() is not null);

-- Patient Medical History
create policy "Patient or consented doctor reads medical history"
  on public.patient_medical_history for select
  using (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_consented_for_patient(patient_id))
    or public.is_platform_admin()
  );
create policy "Patient manages own medical history"
  on public.patient_medical_history for all
  using (patient_id = auth.uid() or public.is_platform_admin())
  with check (patient_id = auth.uid() or public.is_platform_admin());

-- Patient Conditions
create policy "Patient or consented doctor reads conditions"
  on public.patient_conditions for select
  using (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_consented_for_patient(patient_id))
    or public.is_platform_admin()
  );
create policy "Patient or consented doctor inserts conditions"
  on public.patient_conditions for insert
  with check (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_consented_for_patient(patient_id))
    or public.is_platform_admin()
  );
create policy "Patient updates own conditions"
  on public.patient_conditions for update
  using (patient_id = auth.uid() or public.is_platform_admin());
create policy "Patient deletes own conditions"
  on public.patient_conditions for delete
  using (patient_id = auth.uid() or public.is_platform_admin());

-- Patient Surgeries (Previous Operations)
create policy "Patient or consented doctor reads surgeries"
  on public.patient_surgeries for select
  using (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_consented_for_patient(patient_id))
    or public.is_platform_admin()
  );
create policy "Patient manages own surgeries"
  on public.patient_surgeries for all
  using (patient_id = auth.uid() or public.is_platform_admin())
  with check (patient_id = auth.uid() or public.is_platform_admin());

-- Patient Medications
create policy "Patient or consented doctor reads medications"
  on public.patient_medications for select
  using (
    patient_id = auth.uid()
    or (public.current_user_role() = 'doctor' and public.is_doctor_consented_for_patient(patient_id))
    or public.is_platform_admin()
  );
create policy "Patient manages own medications"
  on public.patient_medications for all
  using (patient_id = auth.uid() or public.is_platform_admin())
  with check (patient_id = auth.uid() or public.is_platform_admin());

-- Access Audit Logs
create policy "Patient or platform admin reads access logs"
  on public.medical_record_access_logs for select
  using (
    patient_id = auth.uid()
    or actor_id = auth.uid()
    or public.is_platform_admin()
  );
create policy "Authenticated users insert own access log events"
  on public.medical_record_access_logs for insert
  with check (actor_id = auth.uid() or public.is_platform_admin());
