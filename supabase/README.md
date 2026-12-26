# HealthBridge — Supabase & Gemini Setup Guide

## 1. Create Supabase Project & Run Schema
1. Create a project at https://supabase.com.
2. Open the **SQL Editor** and run [`migrations/001_initial_schema.sql`](./migrations/001_initial_schema.sql).
3. Run [`migrations/002_doctor_hospitals.sql`](./migrations/002_doctor_hospitals.sql) to enable the many-to-many `doctor_hospitals` table, hospital `departments`, unique tokens, and booking integrity trigger.
4. Run [`seed.sql`](./seed.sql) to load fictional hospitals, doctors, and their `doctor_hospitals` affiliations.

## 2. Configure Frontend Environment
Copy `.env.example` to `.env` and fill in:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```
> Do **not** place `GEMINI_API_KEY` in `.env` or any frontend code.

## 3. Deploy the Secure Gemini Edge Function
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY
supabase functions deploy health-assistant
```

## 4. Demo Accounts (Optional for Connected Mode)
When running in Connected Mode, register accounts in `/register` or create users in Supabase Auth and update `profiles.role` (and `profiles.hospital_id` for `hospital_admin`, or `doctors.profile_id` for `doctor`) as needed.

Without `.env` configured, HealthBridge automatically runs in its **Local Fictional Demo Sandbox** with `localStorage` persistence so every workflow can be tested immediately.
