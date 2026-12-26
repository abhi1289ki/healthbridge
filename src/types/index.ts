export type UserRole = 'patient' | 'doctor' | 'hospital_admin' | 'platform_admin';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';

export type QueueStatus = 'waiting' | 'called' | 'in_consultation' | 'completed' | 'skipped';

export type RecordType = 'visit' | 'diagnosis' | 'lab_report' | 'imaging';

export type DoseStatus = 'taken' | 'not_taken';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
  blood_group?: string;
  address?: string;
  emergency_contact?: string;
  allergies: string[];
  chronic_conditions: string[];
  hospital_id?: string | null;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
}

export interface Hospital {
  id: string;
  name: string;
  location: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  description: string;
  rating: number;
  review_count: number;
  facilities: string[];
  specialties: string[];
  emergency_available: boolean;
  established_year?: number;
  beds_count: number;
  is_verified: boolean;
  image_url?: string;
  logo_url?: string;
  departments: string[];
  created_at: string;
}

export interface DoctorHospital {
  id: string;
  doctor_id: string;
  hospital_id: string;
  department: string;
  consultation_fee: number;
  availability_days: string[];
  time_slots: string[];
  is_primary: boolean;
  is_available: boolean;
  created_at: string;
}

export interface AnonymizedCaseExample {
  title: string;
  summary: string;
  year: string;
  verified_sample: boolean;
}

export interface Doctor {
  id: string;
  profile_id?: string | null;
  hospital_id: string;
  full_name: string;
  qualifications: string;
  specialization: string;
  sub_specialization?: string;
  experience_years: number;
  consultation_fee: number;
  bio: string;
  avatar_url?: string;
  availability_days: string[];
  time_slots: string[];
  rating: number;
  review_count?: number;
  languages: string[];
  is_available: boolean;
  license_number?: string;
  total_patients_treated?: number | null;
  total_surgeries_performed?: number | null;
  years_surgical_experience?: number | null;
  previous_hospitals?: string[];
  expertise_areas?: string[];
  anonymized_case_examples?: AnonymizedCaseExample[];
  credentials_verified?: boolean;
  verification_notes?: string;
  created_at: string;
}

export interface DoctorProcedureStatistic {
  id: string;
  doctor_id: string;
  procedure_name: string;
  specialization: string;
  hospital_name: string;
  procedures_count: number;
  years_experience: number;
  success_rate_pct?: number | null;
  complication_rate_pct?: number | null;
  reporting_period?: string;
  data_source?: string;
  verification_status: 'verified_sample' | 'pending_audit' | 'unavailable';
  is_sample_data: boolean;
  created_at: string;
}

export interface DoctorReview {
  id: string;
  doctor_id: string;
  patient_id: string;
  appointment_id: string;
  patient_name: string;
  rating: number;
  comment: string;
  is_reported: boolean;
  report_reason?: string;
  created_at: string;
}

export interface UploadedDocumentRef {
  id: string;
  name: string;
  file_type: string;
  size_kb: number;
  reference: string;
  uploaded_at: string;
  data_url?: string;
}

export interface HospitalAdmissionRecord {
  id: string;
  hospital_name: string;
  reason: string;
  admission_date: string;
  discharge_date?: string;
  notes?: string;
}

export interface PatientMedicalHistory {
  id: string;
  patient_id: string;
  previous_health_issues: string;
  hospital_admissions: HospitalAdmissionRecord[];
  family_medical_history: string;
  previous_diagnoses: string;
  treatment_history: string;
  uploaded_documents: UploadedDocumentRef[];
  updated_at: string;
}

export interface PatientCondition {
  id: string;
  patient_id: string;
  condition_name: string;
  status: 'active' | 'managed' | 'resolved';
  diagnosed_date?: string;
  severity?: 'mild' | 'moderate' | 'severe';
  notes: string;
  created_at: string;
}

export interface PatientSurgery {
  id: string;
  patient_id: string;
  operation_name: string;
  operation_date: string;
  hospital_name: string;
  operating_doctor_name: string;
  reason: string;
  treatment_details: string;
  recovery_status: 'recovering' | 'recovered' | 'follow_up_needed';
  follow_up_date?: string;
  report_attachments: UploadedDocumentRef[];
  created_at: string;
}

export interface PatientMedication {
  id: string;
  patient_id: string;
  name: string;
  dosage: string;
  frequency: string;
  status: 'current' | 'previous';
  start_date: string;
  end_date?: string;
  prescribed_by: string;
  notes: string;
  created_at: string;
}

export interface MedicalRecordAccessLog {
  id: string;
  patient_id: string;
  actor_id?: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_summary: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  hospital_id: string;
  appointment_date: string;
  time_slot: string;
  token_number: string;
  queue_status: QueueStatus;
  status: AppointmentStatus;
  reason: string;
  notes?: string;
  consultation_fee: number;
  record_access_authorized?: boolean;
  consent_updated_at?: string;
  created_at: string;
}

export interface MedicalRecord {
  id: string;
  patient_id: string;
  doctor_id?: string | null;
  hospital_id?: string | null;
  appointment_id?: string | null;
  record_date: string;
  record_type: RecordType;
  title: string;
  diagnosis: string;
  summary: string;
  report_reference?: string;
  vitals: {
    bp?: string;
    pulse?: string;
    temp?: string;
    spo2?: string;
    weight?: string;
  };
  created_at: string;
}

export interface PrescribedMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface Prescription {
  id: string;
  patient_id: string;
  doctor_id?: string | null;
  hospital_id?: string | null;
  appointment_id?: string | null;
  issued_date: string;
  diagnosis: string;
  medications: PrescribedMedication[];
  advice: string;
  follow_up_date?: string;
  created_at: string;
}

export interface Medicine {
  id: string;
  patient_id: string;
  prescription_id?: string | null;
  name: string;
  dosage: string;
  frequency: string;
  start_date: string;
  end_date: string;
  reminder_times: string[];
  instructions: string;
  dose_logs: Record<string, DoseStatus>; // key: "YYYY-MM-DD|HH:MM AM"
  created_at: string;
}

export interface Review {
  id: string;
  hospital_id: string;
  patient_id: string;
  patient_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isEmergency?: boolean;
  suggestedSpecialties?: string[];
  source?: 'gemini-edge-function' | 'offline-safety-demo';
}

export interface HealthBridgeStore {
  profiles: Profile[];
  hospitals: Hospital[];
  doctors: Doctor[];
  doctor_hospitals: DoctorHospital[];
  appointments: Appointment[];
  medical_records: MedicalRecord[];
  prescriptions: Prescription[];
  medicines: Medicine[];
  reviews: Review[];
  doctor_reviews: DoctorReview[];
  doctor_procedure_statistics: DoctorProcedureStatistic[];
  patient_medical_history: PatientMedicalHistory[];
  patient_conditions: PatientCondition[];
  patient_surgeries: PatientSurgery[];
  patient_medications: PatientMedication[];
  medical_record_access_logs: MedicalRecordAccessLog[];
}
