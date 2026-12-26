import { HealthBridgeStore } from '../types';
import {
  INITIAL_ACCESS_LOGS,
  INITIAL_PATIENT_CONDITIONS,
  INITIAL_PATIENT_MEDICAL_HISTORY,
  INITIAL_PATIENT_MEDICATIONS,
  INITIAL_PATIENT_SURGERIES,
} from './professionalSeed';

export const DEMO_ACCOUNT_IDS = {
  patient1: '00000000-0000-4000-8000-000000000001',
  patient2: '00000000-0000-4000-8000-000000000002',
  doctor1: '00000000-0000-4000-8000-000000000003',
  hospitalAdmin: '00000000-0000-4000-8000-000000000004',
  platformAdmin: '00000000-0000-4000-8000-000000000005',
};

export const DEMO_HOSPITAL_IDS = {
  crestview: '11111111-1111-4111-8111-111111111101',
  harborline: '11111111-1111-4111-8111-111111111102',
  oakridge: '11111111-1111-4111-8111-111111111103',
  riverview: '11111111-1111-4111-8111-111111111104',
};

export const DEMO_DOCTOR_IDS = {
  aarav: '22222222-2222-4222-8222-222222222201',
  maya: '22222222-2222-4222-8222-222222222202',
  elena: '22222222-2222-4222-8222-222222222203',
  priya: '22222222-2222-4222-8222-222222222204',
  marcus: '22222222-2222-4222-8222-222222222205',
  sofia: '22222222-2222-4222-8222-222222222206',
  samuel: '22222222-2222-4222-8222-222222222207',
  hannah: '22222222-2222-4222-8222-222222222208',
};

// All fictional/dummy hospitals, doctors, doctor_hospitals, and reviews have been REMOVED.
// Real hospitals are fetched dynamically from Google Places API (New) via
// `supabase/functions/google-places` (with real OpenStreetMap fallback).
// Verified real doctors are loaded exclusively from Supabase (`doctors`, `doctor_hospitals`, `doctor_sources`).
export const INITIAL_DEMO_STORE: HealthBridgeStore = {
  hospitals: [],
  doctors: [],
  doctor_hospitals: [],
  appointments: [],
  medical_records: [],
  prescriptions: [],
  medicines: [],
  reviews: [],
  doctor_reviews: [],
  doctor_procedure_statistics: [],
  patient_medical_history: INITIAL_PATIENT_MEDICAL_HISTORY,
  patient_conditions: INITIAL_PATIENT_CONDITIONS,
  patient_surgeries: INITIAL_PATIENT_SURGERIES,
  patient_medications: INITIAL_PATIENT_MEDICATIONS,
  medical_record_access_logs: INITIAL_ACCESS_LOGS,
  profiles: [
    {
      id: DEMO_ACCOUNT_IDS.patient1,
      email: 'patient@healthbridge.example',
      full_name: 'Patient Account',
      role: 'patient',
      allergies: [],
      chronic_conditions: [],
      hospital_id: null,
      is_active: true,
      created_at: new Date().toISOString(),
    },
    {
      id: DEMO_ACCOUNT_IDS.doctor1,
      email: 'doctor@healthbridge.example',
      full_name: 'Doctor Account',
      role: 'doctor',
      allergies: [],
      chronic_conditions: [],
      hospital_id: null,
      is_active: true,
      created_at: new Date().toISOString(),
    },
    {
      id: DEMO_ACCOUNT_IDS.hospitalAdmin,
      email: 'hospital.admin@healthbridge.example',
      full_name: 'Hospital Admin',
      role: 'hospital_admin',
      allergies: [],
      chronic_conditions: [],
      hospital_id: null,
      is_active: true,
      created_at: new Date().toISOString(),
    },
    {
      id: DEMO_ACCOUNT_IDS.platformAdmin,
      email: 'admin@healthbridge.example',
      full_name: 'Platform Admin',
      role: 'platform_admin',
      allergies: [],
      chronic_conditions: [],
      hospital_id: null,
      is_active: true,
      created_at: new Date().toISOString(),
    },
  ],
};

export const SPECIALTIES = [
  'Cardiology',
  'Neurology',
  'Pediatrics',
  'Gynecology',
  'Orthopedics',
  'Dermatology',
  'General Medicine',
  'ENT',
];

export const CITIES: string[] = [];
