-- ============================================================================
-- HealthBridge — Migration 009: Role Escalation Prevention & Security Audit
-- Ensures users can ONLY self-register as patient, doctor, or hospital_admin.
-- Platform Administrators must be provisioned directly by an authorized admin.
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role public.user_role;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'patient');
  if requested_role in ('patient', 'doctor', 'hospital_admin') then
    safe_role := requested_role::public.user_role;
  else
    safe_role := 'patient'::public.user_role;
  end if;

  insert into public.profiles (id, email, full_name, role, email_verified, phone_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'user'), '@', 1)),
    safe_role,
    new.email_confirmed_at is not null,
    new.phone_confirmed_at is not null
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
