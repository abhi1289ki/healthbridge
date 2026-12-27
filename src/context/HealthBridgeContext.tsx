import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Appointment,
  AppointmentStatus,
  Doctor,
  DoctorHospital,
  DoctorProcedureStatistic,
  DoctorReview,
  DoseStatus,
  HealthBridgeStore,
  Hospital,
  MedicalRecord,
  MedicalRecordAccessLog,
  Medicine,
  PatientCondition,
  PatientMedicalHistory,
  PatientMedication,
  PatientSurgery,
  PrescribedMedication,
  Prescription,
  Profile,
  QueueStatus,
  RecordType,
  Review,
  UploadedDocumentRef,
  UserRole,
} from '../types';
import { DEMO_ACCOUNT_IDS, INITIAL_DEMO_STORE } from '../data/seedData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { recordAuthenticatedDeviceSession } from '../lib/deviceSecurity';
import { doseLogKey, generateDemoToken, generateId, todayISO } from '../lib/utils';
import {
  AssistantResponse,
  detectEmergency,
  generateOfflineAssistantReply,
  inferSpecialties,
} from '../lib/aiFallback';

const STORE_KEY = 'healthbridge_demo_store_v2';
const SESSION_KEY = 'healthbridge_demo_user_id_v1';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface HealthBridgeContextValue {
  mode: 'supabase' | 'demo';
  loading: boolean;
  store: HealthBridgeStore;
  currentUser: Profile | null;
  currentDoctor: Doctor | null;
  toasts: Toast[];
  dismissToast: (id: string) => void;
  notify: (message: string, type?: Toast['type']) => void;

  // Auth
  login: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string; user?: Profile }>;
  loginAsDemoUser: (roleOrId: UserRole | string) => Profile | null;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: Profile; needsEmailConfirmation?: boolean }>;
  signInWithGoogle: (redirectPath?: string) => Promise<{ ok: boolean; error?: string }>;
  sendEmailOtp: (email: string) => Promise<{ ok: boolean; error?: string }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ ok: boolean; error?: string; userId?: string }>;
  sendPhoneOtp: (phoneE164: string, linkToSession?: boolean) => Promise<{ ok: boolean; error?: string }>;
  verifyPhoneOtp: (
    phoneE164: string,
    token: string,
    isPhoneChange?: boolean
  ) => Promise<{ ok: boolean; error?: string; userId?: string }>;
  completeVerifiedRegistration: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    emailMethod: 'google_oauth' | 'email_otp';
    googleUserId?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: Profile }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  logoutAllDevices: () => Promise<void>;
  resetDemoData: () => void;

  // Profile / Users
  updateProfile: (id: string, patch: Partial<Profile>) => Promise<void>;

  // Hospitals
  addHospital: (hospital: Omit<Hospital, 'id' | 'rating' | 'review_count' | 'created_at'>) => Promise<Hospital>;
  updateHospital: (id: string, patch: Partial<Hospital>) => Promise<void>;
  deleteHospital: (id: string) => Promise<void>;

  // Doctors & Hospital Affiliations (doctor_hospitals)
  addDoctor: (
    doctor: Omit<Doctor, 'id' | 'created_at'>,
    affiliationMeta?: Partial<Pick<DoctorHospital, 'department' | 'is_primary'>>
  ) => Promise<Doctor>;
  updateDoctor: (id: string, patch: Partial<Doctor>) => Promise<void>;
  deleteDoctor: (id: string) => Promise<void>;
  addDoctorAffiliation: (
    payload: Omit<DoctorHospital, 'id' | 'created_at'>
  ) => Promise<DoctorHospital | null>;
  updateDoctorAffiliation: (id: string, patch: Partial<DoctorHospital>) => Promise<void>;
  removeDoctorAffiliation: (id: string) => Promise<void>;
  getHospitalsForDoctor: (
    doctorId: string
  ) => Array<{ hospital: Hospital; affiliation: DoctorHospital }>;
  getDoctorsForHospital: (
    hospitalId: string
  ) => Array<{ doctor: Doctor; affiliation: DoctorHospital }>;
  getAffiliation: (doctorId: string, hospitalId: string) => DoctorHospital | null;

  // Appointments & Queue
  bookAppointment: (payload: {
    doctor_id: string;
    hospital_id: string;
    appointment_date: string;
    time_slot: string;
    reason: string;
  }) => Promise<{ ok: boolean; error?: string; appointment?: Appointment }>;
  updateAppointmentStatus: (id: string, status: AppointmentStatus, notes?: string) => Promise<void>;
  updateQueueStatus: (id: string, queue_status: QueueStatus) => Promise<void>;
  deleteAppointment: (id: string) => Promise<void>;

  // Records & Prescriptions
  addMedicalRecord: (payload: {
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
    vitals?: MedicalRecord['vitals'];
  }) => Promise<MedicalRecord>;
  addPrescription: (payload: {
    patient_id: string;
    doctor_id?: string | null;
    hospital_id?: string | null;
    appointment_id?: string | null;
    diagnosis: string;
    medications: PrescribedMedication[];
    advice: string;
    follow_up_date?: string;
    syncToMedicines?: boolean;
  }) => Promise<Prescription>;

  // Medicines
  addMedicine: (payload: Omit<Medicine, 'id' | 'patient_id' | 'dose_logs' | 'created_at'>) => Promise<Medicine>;
  updateMedicine: (id: string, patch: Partial<Medicine>) => Promise<void>;
  deleteMedicine: (id: string) => Promise<void>;
  setDoseStatus: (medicineId: string, dateISO: string, time: string, status: DoseStatus) => Promise<void>;

  // Reviews
  addReview: (payload: { hospital_id: string; rating: number; comment: string; patient_name?: string }) => Promise<void>;

  // Helpers
  getAuthorizedPatientsForDoctor: (doctorId: string) => Profile[];
  getConsentedPatientsForDoctor: (doctorId: string) => Profile[];

  // Patient Consent & Audit Logs
  setAppointmentConsent: (appointmentId: string, authorized: boolean) => Promise<void>;
  logRecordAccess: (
    patientId: string,
    action: string,
    resourceType: string,
    resourceSummary: string
  ) => void;

  // Patient Medical History, Conditions, Previous Operations & Medications
  upsertPatientMedicalHistory: (
    patientId: string,
    patch: Partial<Omit<PatientMedicalHistory, 'id' | 'patient_id' | 'updated_at'>>
  ) => Promise<void>;
  addPatientDocument: (patientId: string, doc: UploadedDocumentRef) => Promise<void>;
  addPatientCondition: (payload: Omit<PatientCondition, 'id' | 'created_at'>) => Promise<void>;
  updatePatientCondition: (id: string, patch: Partial<PatientCondition>) => Promise<void>;
  deletePatientCondition: (id: string) => Promise<void>;
  addPatientSurgery: (payload: Omit<PatientSurgery, 'id' | 'created_at'>) => Promise<void>;
  updatePatientSurgery: (id: string, patch: Partial<PatientSurgery>) => Promise<void>;
  deletePatientSurgery: (id: string) => Promise<void>;
  addPatientMedication: (payload: Omit<PatientMedication, 'id' | 'created_at'>) => Promise<void>;
  updatePatientMedication: (id: string, patch: Partial<PatientMedication>) => Promise<void>;
  deletePatientMedication: (id: string) => Promise<void>;

  // Doctor Reviews & Procedure Statistics
  addDoctorReview: (payload: {
    doctor_id: string;
    appointment_id: string;
    rating: number;
    comment: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  reportDoctorReview: (reviewId: string, reason: string) => Promise<void>;
  addDoctorProcedureStat: (payload: Omit<DoctorProcedureStatistic, 'id' | 'created_at'>) => Promise<void>;

  // AI Assistant
  askAssistant: (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ) => Promise<AssistantResponse>;
}

function prevHospFallback(role: UserRole, defaultId?: string): string | null {
  return role === 'doctor' ? defaultId ?? null : null;
}

const HealthBridgeContext = createContext<HealthBridgeContextValue | null>(null);

function loadLocalStore(): HealthBridgeStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return INITIAL_DEMO_STORE;
    const parsed = JSON.parse(raw) as Partial<HealthBridgeStore>;

    const hospitals = (parsed.hospitals ?? INITIAL_DEMO_STORE.hospitals).map((h) => {
      const seedMatch = INITIAL_DEMO_STORE.hospitals.find((sh) => sh.id === h.id);
      return {
        ...h,
        departments:
          Array.isArray(h.departments) && h.departments.length > 0
            ? h.departments
            : seedMatch?.departments ?? h.specialties.map((s) => `${s} Department`),
      };
    });

    const doctors = (parsed.doctors ?? INITIAL_DEMO_STORE.doctors).map((d) => {
      const seedDoc = INITIAL_DEMO_STORE.doctors.find((sd) => sd.id === d.id);
      if (!seedDoc) return d;
      return {
        ...d,
        sub_specialization: d.sub_specialization ?? seedDoc.sub_specialization,
        total_patients_treated: d.total_patients_treated ?? seedDoc.total_patients_treated,
        total_surgeries_performed:
          d.total_surgeries_performed !== undefined ? d.total_surgeries_performed : seedDoc.total_surgeries_performed,
        years_surgical_experience:
          d.years_surgical_experience !== undefined ? d.years_surgical_experience : seedDoc.years_surgical_experience,
        previous_hospitals:
          Array.isArray(d.previous_hospitals) && d.previous_hospitals.length > 0
            ? d.previous_hospitals
            : seedDoc.previous_hospitals,
        expertise_areas:
          Array.isArray(d.expertise_areas) && d.expertise_areas.length > 0
            ? d.expertise_areas
            : seedDoc.expertise_areas,
        anonymized_case_examples:
          Array.isArray(d.anonymized_case_examples) && d.anonymized_case_examples.length > 0
            ? d.anonymized_case_examples
            : seedDoc.anonymized_case_examples,
        credentials_verified:
          d.credentials_verified !== undefined ? d.credentials_verified : seedDoc.credentials_verified,
        verification_notes: d.verification_notes ?? seedDoc.verification_notes,
        review_count: d.review_count !== undefined ? d.review_count : seedDoc.review_count,
      };
    });

    const appointments = (parsed.appointments ?? INITIAL_DEMO_STORE.appointments).map((a) => {
      const seedAppt = INITIAL_DEMO_STORE.appointments.find((sa) => sa.id === a.id);
      return {
        ...a,
        record_access_authorized:
          a.record_access_authorized !== undefined
            ? a.record_access_authorized
            : seedAppt?.record_access_authorized ?? false,
      };
    });
    let doctor_hospitals: DoctorHospital[] = Array.isArray(parsed.doctor_hospitals) && parsed.doctor_hospitals.length > 0
      ? parsed.doctor_hospitals
      : INITIAL_DEMO_STORE.doctor_hospitals;

    // Guarantee every doctor has at least one affiliation in doctor_hospitals
    const missingLinks: DoctorHospital[] = doctors
      .filter((d) => !doctor_hospitals.some((dh) => dh.doctor_id === d.id))
      .map((d) => ({
        id: `dh-auto-${d.id}`,
        doctor_id: d.id,
        hospital_id: d.hospital_id || hospitals[0]?.id || '',
        department: `${d.specialization} Department`,
        consultation_fee: d.consultation_fee,
        availability_days: d.availability_days,
        time_slots: d.time_slots,
        is_primary: true,
        is_available: d.is_available,
        created_at: d.created_at,
      }));
    if (missingLinks.length > 0) {
      doctor_hospitals = [...doctor_hospitals, ...missingLinks];
    }

    return {
      profiles: parsed.profiles ?? INITIAL_DEMO_STORE.profiles,
      hospitals,
      doctors,
      doctor_hospitals,
      appointments,
      medical_records: parsed.medical_records ?? INITIAL_DEMO_STORE.medical_records,
      prescriptions: parsed.prescriptions ?? INITIAL_DEMO_STORE.prescriptions,
      medicines: parsed.medicines ?? INITIAL_DEMO_STORE.medicines,
      reviews: parsed.reviews ?? INITIAL_DEMO_STORE.reviews,
      doctor_reviews: parsed.doctor_reviews ?? INITIAL_DEMO_STORE.doctor_reviews,
      doctor_procedure_statistics:
        parsed.doctor_procedure_statistics ?? INITIAL_DEMO_STORE.doctor_procedure_statistics,
      patient_medical_history:
        parsed.patient_medical_history ?? INITIAL_DEMO_STORE.patient_medical_history,
      patient_conditions: parsed.patient_conditions ?? INITIAL_DEMO_STORE.patient_conditions,
      patient_surgeries: parsed.patient_surgeries ?? INITIAL_DEMO_STORE.patient_surgeries,
      patient_medications: parsed.patient_medications ?? INITIAL_DEMO_STORE.patient_medications,
      medical_record_access_logs:
        parsed.medical_record_access_logs ?? INITIAL_DEMO_STORE.medical_record_access_logs,
    };
  } catch {
    return INITIAL_DEMO_STORE;
  }
}

export const HealthBridgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const mode: 'supabase' | 'demo' = isSupabaseConfigured && supabase ? 'supabase' : 'demo';

  const [store, setStore] = useState<HealthBridgeStore>(() =>
    mode === 'demo' ? loadLocalStore() : {
      profiles: [],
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
      patient_medical_history: [],
      patient_conditions: [],
      patient_surgeries: [],
      patient_medications: [],
      medical_record_access_logs: [],
    }
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    if (mode === 'demo') {
      return localStorage.getItem(SESSION_KEY);
    }
    return null;
  });
  const [authProfile, setAuthProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(mode === 'supabase');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist demo store
  useEffect(() => {
    if (mode === 'demo') {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    }
  }, [mode, store]);

  useEffect(() => {
    if (mode === 'demo') {
      if (currentUserId) localStorage.setItem(SESSION_KEY, currentUserId);
      else localStorage.removeItem(SESSION_KEY);
    }
  }, [mode, currentUserId]);

  const refreshSupabaseData = useCallback(async (userId: string | null) => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [hRes, dRes, dhRes, rRes] = await Promise.all([
        supabase.from('hospitals').select('*').order('created_at', { ascending: true }),
        supabase.from('doctors').select('*').order('created_at', { ascending: true }),
        supabase.from('doctor_hospitals').select('*').order('created_at', { ascending: true }),
        supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      ]);

      let profiles: Profile[] = [];
      let appointments: Appointment[] = [];
      let medical_records: MedicalRecord[] = [];
      let prescriptions: Prescription[] = [];
      let medicines: Medicine[] = [];

      if (userId) {
        const [pRes, aRes, mrRes, prRes, mRes] = await Promise.all([
          supabase.from('profiles').select('*'),
          supabase.from('appointments').select('*').order('appointment_date', { ascending: false }),
          supabase.from('medical_records').select('*').order('record_date', { ascending: false }),
          supabase.from('prescriptions').select('*').order('issued_date', { ascending: false }),
          supabase.from('medicines').select('*').order('created_at', { ascending: false }),
        ]);
        profiles = (pRes.data as Profile[]) ?? [];
        appointments = (aRes.data as Appointment[]) ?? [];
        medical_records = (mrRes.data as MedicalRecord[]) ?? [];
        prescriptions = (prRes.data as Prescription[]) ?? [];
        medicines = (mRes.data as Medicine[]) ?? [];
      }

      setStore({
        hospitals: ((hRes.data as Hospital[]) ?? []).map((h) => ({
          ...h,
          departments: Array.isArray(h.departments) ? h.departments : [],
        })),
        doctors: (dRes.data as Doctor[]) ?? [],
        doctor_hospitals: (dhRes.data as DoctorHospital[]) ?? [],
        reviews: (rRes.data as Review[]) ?? [],
        profiles,
        appointments,
        medical_records,
        prescriptions,
        medicines,
        doctor_reviews: [],
        doctor_procedure_statistics: [],
        patient_medical_history: [],
        patient_conditions: [],
        patient_surgeries: [],
        patient_medications: [],
        medical_record_access_logs: [],
      });
    } catch (err) {
      console.error('Supabase load error:', err);
      notify('Could not load some data from Supabase.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  // Repair or create a missing profile safely for an authenticated Supabase user
  const ensureUserProfile = useCallback(
    async (authUser: {
      id: string;
      email?: string | null;
      phone?: string | null;
      email_confirmed_at?: string | null;
      phone_confirmed_at?: string | null;
      user_metadata?: Record<string, any>;
      app_metadata?: Record<string, any>;
    }): Promise<Profile | null> => {
      if (!supabase) return null;

      const { data: existing } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (existing) {
        const prof = existing as Profile;
        setAuthProfile(prof);
        return prof;
      }

      const rawRole = authUser.user_metadata?.role;
      const safeRole: UserRole =
        rawRole === 'doctor' || rawRole === 'hospital_admin' ? rawRole : 'patient';

      const newRow = {
        id: authUser.id,
        email: (authUser.email ?? '').toLowerCase(),
        full_name:
          authUser.user_metadata?.full_name ||
          authUser.email?.split('@')[0] ||
          authUser.phone ||
          'HealthBridge User',
        role: safeRole,
        phone: authUser.phone ?? null,
        email_verified: Boolean(authUser.email_confirmed_at),
        phone_verified: Boolean(authUser.phone_confirmed_at),
        google_user_id: authUser.app_metadata?.provider === 'google' ? authUser.id : null,
      };

      const { data: upserted, error } = await supabase
        .from('profiles')
        .upsert(newRow, { onConflict: 'id' })
        .select('*')
        .maybeSingle();

      if (error) {
        console.warn('Could not upsert profile in Supabase:', error.message);
        const fallbackProf: Profile = {
          ...newRow,
          phone: newRow.phone ?? undefined,
          allergies: [],
          chronic_conditions: [],
          hospital_id: null,
          is_active: true,
          created_at: new Date().toISOString(),
        };
        setAuthProfile(fallbackProf);
        return fallbackProf;
      }

      const prof = (upserted as Profile) ?? null;
      setAuthProfile(prof);
      return prof;
    },
    []
  );

  useEffect(() => {
    if (mode !== 'supabase' || !supabase) return;
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const sessionUser = data.session?.user ?? null;
      const uid = sessionUser?.id ?? null;
      setCurrentUserId(uid);
      if (sessionUser) {
        await ensureUserProfile(sessionUser);
      } else {
        setAuthProfile(null);
      }
      refreshSupabaseData(uid);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      const sessionUser = session?.user ?? null;
      const uid = sessionUser?.id ?? null;
      setCurrentUserId(uid);
      if (sessionUser) {
        await ensureUserProfile(sessionUser);
      } else {
        setAuthProfile(null);
      }
      refreshSupabaseData(uid);
      if (event === 'SIGNED_IN' && uid) {
        const provider = session?.user?.app_metadata?.provider ?? 'supabase_auth';
        recordAuthenticatedDeviceSession(uid, provider).then(({ isNewDevice }) => {
          if (isNewDevice) {
            notify('New device sign-in detected. Check Device Security to review.', 'info');
          }
        });
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [mode, refreshSupabaseData, ensureUserProfile, notify]);

  const currentUser = useMemo(
    () => authProfile ?? store.profiles.find((p) => p.id === currentUserId) ?? null,
    [authProfile, store.profiles, currentUserId]
  );

  const currentDoctor = useMemo(() => {
    if (!currentUser || currentUser.role !== 'doctor') return null;
    return (
      store.doctors.find((d) => d.profile_id === currentUser.id) ??
      store.doctors[0] ??
      null
    );
  }, [currentUser, store.doctors]);

  // ---------------------------------------------------------------------------
  // AUTH
  // ---------------------------------------------------------------------------
  const login = async (identifier: string, password: string) => {
    const clean = identifier.trim();
    if (!clean || !password) {
      return { ok: false, error: 'Please enter your email or mobile number and password.' };
    }
    const isPhone = /^\+?[0-9\s\-()]{7,18}$/.test(clean) && !clean.includes('@');

    if (mode === 'supabase' && supabase) {
      const credentials = isPhone
        ? { phone: clean.replace(/[\s\-()]/g, ''), password }
        : { email: clean.toLowerCase(), password };
      const { data, error } = await supabase.auth.signInWithPassword(credentials);
      if (error || !data.user) {
        return { ok: false, error: error?.message ?? 'Invalid email or password.' };
      }
      setCurrentUserId(data.user.id);
      const ensured = await ensureUserProfile(data.user);
      await recordAuthenticatedDeviceSession(data.user.id, isPhone ? 'phone_password' : 'email_password');
      await refreshSupabaseData(data.user.id);
      notify('Welcome back to HealthBridge!');
      return { ok: true, user: ensured ?? undefined };
    }

    // Local sandbox mode (when Supabase .env is not configured)
    const normalized = clean.toLowerCase();
    const found = store.profiles.find(
      (p) =>
        p.email.toLowerCase() === normalized ||
        (p.phone && p.phone.replace(/\D/g, '') === clean.replace(/\D/g, ''))
    );
    if (!found) {
      return {
        ok: false,
        error:
          'Demo account not found. Try ananya.demo@healthbridge.example, dr.aarav@healthbridge.example, hospital.admin@healthbridge.example, or admin@healthbridge.example.',
      };
    }
    if (!found.is_active) {
      return { ok: false, error: 'This account has been deactivated.' };
    }
    setCurrentUserId(found.id);
    notify(`Signed in as ${found.full_name}`);
    return { ok: true, user: found };
  };

  const signInWithGoogle = async (redirectPath = '/register') => {
    if (mode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error:
          'Google Sign-In requires Supabase Auth with Google OAuth configured in Google Cloud Console & Supabase Dashboard.',
      };
    }
    const redirectTo = `${window.location.origin}${redirectPath}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const sendEmailOtp = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (mode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error:
          'Real Email OTP requires Supabase Auth. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.',
      };
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/register`,
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const verifyEmailOtp = async (email: string, token: string) => {
    if (mode !== 'supabase' || !supabase) {
      return { ok: false, error: 'Supabase Auth is not configured.' };
    }
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: 'email',
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message ?? 'Invalid or expired email OTP.' };
    }
    await supabase.from('verified_contacts').upsert(
      {
        user_id: data.user.id,
        contact_type: 'email',
        contact_value: email.trim().toLowerCase(),
        verification_method: 'email_otp',
      },
      { onConflict: 'user_id,contact_type,contact_value' }
    );
    await supabase.from('profiles').update({ email_verified: true }).eq('id', data.user.id);
    return { ok: true, userId: data.user.id };
  };

  const sendPhoneOtp = async (phoneE164: string, linkToSession = true) => {
    if (!/^\+[1-9]\d{6,14}$/.test(phoneE164)) {
      return { ok: false, error: 'Enter a valid mobile number with country code (e.g. +919876543210).' };
    }
    if (mode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error:
          'Real SMS OTP requires Supabase Phone Auth + a configured SMS provider (such as Twilio) in Supabase Authentication → Providers → Phone.',
      };
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (linkToSession && sessionData?.session?.user) {
      const { error } = await supabase.auth.updateUser({ phone: phoneE164 });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    }

    const { error } = await supabase.auth.signInWithOtp({ phone: phoneE164 });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  };

  const verifyPhoneOtp = async (phoneE164: string, token: string, isPhoneChange = true) => {
    if (mode !== 'supabase' || !supabase) {
      return { ok: false, error: 'Supabase Auth is not configured.' };
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const type = isPhoneChange && sessionData?.session?.user ? 'phone_change' : 'sms';
    const { data, error } = await supabase.auth.verifyOtp({
      phone: phoneE164,
      token: token.trim(),
      type,
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message ?? 'Invalid or expired SMS OTP.' };
    }
    await supabase.from('verified_contacts').upsert(
      {
        user_id: data.user.id,
        contact_type: 'phone',
        contact_value: phoneE164,
        verification_method: 'sms_otp',
      },
      { onConflict: 'user_id,contact_type,contact_value' }
    );
    await supabase
      .from('profiles')
      .update({ phone: phoneE164, phone_verified: true })
      .eq('id', data.user.id);
    return { ok: true, userId: data.user.id };
  };

  const completeVerifiedRegistration = async (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    emailMethod: 'google_oauth' | 'email_otp';
    googleUserId?: string;
  }) => {
    if (mode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error: 'Supabase Auth is required for verified registration.',
      };
    }
    const safeRole: UserRole =
      payload.role === 'doctor' || payload.role === 'hospital_admin' ? payload.role : 'patient';

    const { data: authData, error: updateErr } = await supabase.auth.updateUser({
      password: payload.password,
      data: {
        full_name: payload.full_name.trim(),
        role: safeRole,
      },
    });
    if (updateErr || !authData.user) {
      return { ok: false, error: updateErr?.message ?? 'Could not finalize account.' };
    }

    const uid = authData.user.id;
    await supabase.from('profiles').upsert({
      id: uid,
      email: payload.email.trim().toLowerCase(),
      full_name: payload.full_name.trim(),
      role: safeRole,
      phone: payload.phone,
      email_verified: true,
      phone_verified: true,
      google_user_id: payload.googleUserId ?? null,
    });

    await supabase.from('verified_contacts').upsert(
      {
        user_id: uid,
        contact_type: 'email',
        contact_value: payload.email.trim().toLowerCase(),
        verification_method: payload.emailMethod,
        google_user_id: payload.googleUserId ?? null,
      },
      { onConflict: 'user_id,contact_type,contact_value' }
    );

    await recordAuthenticatedDeviceSession(uid, payload.emailMethod);
    const ensured = await ensureUserProfile(authData.user);
    await refreshSupabaseData(uid);
    notify('Registration completed with verified email & mobile number!');
    return { ok: true, user: ensured ?? undefined };
  };

  const sendPasswordReset = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    if (mode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error: 'Password recovery emails require Supabase Auth configuration.',
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  const logoutAllDevices = async () => {
    if (mode === 'supabase' && supabase) {
      const uid = currentUserId;
      await supabase.auth.signOut({ scope: 'global' });
      if (uid) {
        await supabase.from('user_devices').update({ is_revoked: true }).eq('user_id', uid);
      }
    }
    setAuthProfile(null);
    setCurrentUserId(null);
    notify('Signed out from all devices.', 'info');
  };

  const loginAsDemoUser = (roleOrId: UserRole | string) => {
    let target: Profile | undefined;
    if (roleOrId === 'patient') target = store.profiles.find((p) => p.id === DEMO_ACCOUNT_IDS.patient1);
    else if (roleOrId === 'doctor') target = store.profiles.find((p) => p.id === DEMO_ACCOUNT_IDS.doctor1);
    else if (roleOrId === 'hospital_admin')
      target = store.profiles.find((p) => p.id === DEMO_ACCOUNT_IDS.hospitalAdmin);
    else if (roleOrId === 'platform_admin')
      target = store.profiles.find((p) => p.id === DEMO_ACCOUNT_IDS.platformAdmin);
    else target = store.profiles.find((p) => p.id === roleOrId);

    if (!target) {
      notify('Demo account not available.', 'error');
      return null;
    }
    setCurrentUserId(target.id);
    notify(`Switched to ${target.full_name}`);
    return target;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
  }) => {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!payload.full_name.trim() || !cleanEmail || payload.password.length < 6) {
      return { ok: false, error: 'Provide a valid name, email, and password (6+ characters).' };
    }

    const safeRole: UserRole =
      payload.role === 'doctor' || payload.role === 'hospital_admin' ? payload.role : 'patient';

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: payload.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: { full_name: payload.full_name.trim(), role: safeRole },
        },
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message ?? 'Could not register account.' };
      }
      if (!data.session) {
        notify('Account created! Check your email to confirm your address before signing in.');
        return { ok: true, needsEmailConfirmation: true };
      }
      const ensured = await ensureUserProfile(data.user);
      if (payload.phone && ensured) {
        await supabase.from('profiles').update({ phone: payload.phone }).eq('id', data.user.id);
      }
      await recordAuthenticatedDeviceSession(data.user.id, 'email_signup');
      await refreshSupabaseData(data.user.id);
      notify('Account created and signed in!');
      return { ok: true, user: ensured ?? undefined };
    }

    return {
      ok: false,
      error:
        'Supabase Authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (and Vercel Environment Variables).',
    };
  };

  const logout = async () => {
    if (mode === 'supabase' && supabase) {
      await supabase.auth.signOut();
    }
    setCurrentUserId(null);
    notify('You have signed out.', 'info');
  };

  const resetDemoData = () => {
    if (mode !== 'demo') return;
    setStore(INITIAL_DEMO_STORE);
    localStorage.setItem(STORE_KEY, JSON.stringify(INITIAL_DEMO_STORE));
    notify('Demo sandbox data reset to defaults.', 'info');
  };

  // ---------------------------------------------------------------------------
  // PROFILES
  // ---------------------------------------------------------------------------
  const updateProfile = async (id: string, patch: Partial<Profile>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('profiles').update(patch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Profile updated.');
      return;
    }
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
    notify('Profile updated.');
  };

  // ---------------------------------------------------------------------------
  // HOSPITALS
  // ---------------------------------------------------------------------------
  const addHospital = async (
    hospital: Omit<Hospital, 'id' | 'rating' | 'review_count' | 'created_at'>
  ): Promise<Hospital> => {
    const newHospital: Hospital = {
      ...hospital,
      id: generateId('hosp'),
      rating: 0,
      review_count: 0,
      created_at: new Date().toISOString(),
    };
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.from('hospitals').insert(hospital).select().single();
      if (error) {
        notify(error.message, 'error');
        throw error;
      }
      await refreshSupabaseData(currentUserId);
      notify('Hospital added.');
      return data as Hospital;
    }
    setStore((prev) => ({ ...prev, hospitals: [...prev.hospitals, newHospital] }));
    notify('Hospital added to directory.');
    return newHospital;
  };

  const updateHospital = async (id: string, patch: Partial<Hospital>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('hospitals').update(patch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Hospital details updated.');
      return;
    }
    setStore((prev) => ({
      ...prev,
      hospitals: prev.hospitals.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
    notify('Hospital details updated.');
  };

  const deleteHospital = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('hospitals').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Hospital removed.', 'info');
      return;
    }
    setStore((prev) => ({
      ...prev,
      hospitals: prev.hospitals.filter((h) => h.id !== id),
      doctor_hospitals: prev.doctor_hospitals.filter((dh) => dh.hospital_id !== id),
      doctors: prev.doctors.filter(
        (d) =>
          d.hospital_id !== id ||
          prev.doctor_hospitals.some((dh) => dh.doctor_id === d.id && dh.hospital_id !== id)
      ),
    }));
    notify('Hospital removed.', 'info');
  };

  // ---------------------------------------------------------------------------
  // DOCTORS & HOSPITAL AFFILIATIONS (doctor_hospitals)
  // ---------------------------------------------------------------------------
  const addDoctor = async (
    doctor: Omit<Doctor, 'id' | 'created_at'>,
    affiliationMeta?: Partial<Pick<DoctorHospital, 'department' | 'is_primary'>>
  ): Promise<Doctor> => {
    if (!doctor.hospital_id) {
      notify('Every doctor must be associated with at least one hospital.', 'error');
      throw new Error('hospital_id is required.');
    }
    const newDoctor: Doctor = {
      ...doctor,
      id: generateId('doc'),
      created_at: new Date().toISOString(),
    };
    const affiliation: DoctorHospital = {
      id: generateId('dh'),
      doctor_id: newDoctor.id,
      hospital_id: newDoctor.hospital_id,
      department: affiliationMeta?.department || `${newDoctor.specialization} Department`,
      consultation_fee: newDoctor.consultation_fee,
      availability_days: newDoctor.availability_days,
      time_slots: newDoctor.time_slots,
      is_primary: affiliationMeta?.is_primary ?? true,
      is_available: newDoctor.is_available,
      created_at: new Date().toISOString(),
    };
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.from('doctors').insert(doctor).select().single();
      if (error) {
        notify(error.message, 'error');
        throw error;
      }
      await supabase.from('doctor_hospitals').insert({
        doctor_id: (data as Doctor).id,
        hospital_id: doctor.hospital_id,
        department: affiliation.department,
        consultation_fee: doctor.consultation_fee,
        availability_days: doctor.availability_days,
        time_slots: doctor.time_slots,
        is_primary: affiliation.is_primary,
        is_available: doctor.is_available,
      });
      await refreshSupabaseData(currentUserId);
      notify('Doctor added and linked to hospital.');
      return data as Doctor;
    }
    setStore((prev) => ({
      ...prev,
      doctors: [...prev.doctors, newDoctor],
      doctor_hospitals: [...prev.doctor_hospitals, affiliation],
    }));
    notify('Doctor added and linked to hospital.');
    return newDoctor;
  };

  const updateDoctor = async (id: string, patch: Partial<Doctor>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('doctors').update(patch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Doctor updated.');
      return;
    }
    setStore((prev) => ({
      ...prev,
      doctors: prev.doctors.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      doctor_hospitals: prev.doctor_hospitals.map((dh) => {
        if (dh.doctor_id !== id || !dh.is_primary) return dh;
        return {
          ...dh,
          is_available: patch.is_available !== undefined ? patch.is_available : dh.is_available,
          consultation_fee: patch.consultation_fee !== undefined ? patch.consultation_fee : dh.consultation_fee,
        };
      }),
    }));
    notify('Doctor updated.');
  };

  const deleteDoctor = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('doctors').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Doctor removed.', 'info');
      return;
    }
    setStore((prev) => ({
      ...prev,
      doctors: prev.doctors.filter((d) => d.id !== id),
      doctor_hospitals: prev.doctor_hospitals.filter((dh) => dh.doctor_id !== id),
    }));
    notify('Doctor removed.', 'info');
  };

  const addDoctorAffiliation = async (
    payload: Omit<DoctorHospital, 'id' | 'created_at'>
  ): Promise<DoctorHospital | null> => {
    const exists = store.doctor_hospitals.some(
      (dh) => dh.doctor_id === payload.doctor_id && dh.hospital_id === payload.hospital_id
    );
    if (exists) {
      notify('This doctor is already affiliated with this hospital.', 'info');
      return null;
    }
    const record: DoctorHospital = {
      ...payload,
      id: generateId('dh'),
      created_at: new Date().toISOString(),
    };
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('doctor_hospitals')
        .insert(payload)
        .select()
        .single();
      if (error) {
        notify(error.message, 'error');
        return null;
      }
      await refreshSupabaseData(currentUserId);
      notify('Doctor linked to hospital.');
      return data as DoctorHospital;
    }
    setStore((prev) => ({ ...prev, doctor_hospitals: [...prev.doctor_hospitals, record] }));
    notify('Doctor linked to hospital.');
    return record;
  };

  const updateDoctorAffiliation = async (id: string, patch: Partial<DoctorHospital>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('doctor_hospitals').update(patch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Affiliation updated.');
      return;
    }
    setStore((prev) => ({
      ...prev,
      doctor_hospitals: prev.doctor_hospitals.map((dh) => (dh.id === id ? { ...dh, ...patch } : dh)),
    }));
    notify('Hospital affiliation updated.');
  };

  const removeDoctorAffiliation = async (id: string) => {
    const target = store.doctor_hospitals.find((dh) => dh.id === id);
    if (!target) return;
    const doctorLinks = store.doctor_hospitals.filter((dh) => dh.doctor_id === target.doctor_id);
    if (doctorLinks.length <= 1) {
      notify('A doctor must remain associated with at least one hospital.', 'error');
      return;
    }
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('doctor_hospitals').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Hospital affiliation removed.', 'info');
      return;
    }
    setStore((prev) => ({
      ...prev,
      doctor_hospitals: prev.doctor_hospitals.filter((dh) => dh.id !== id),
    }));
    notify('Hospital affiliation removed.', 'info');
  };

  const getHospitalsForDoctor = useCallback(
    (doctorId: string) => {
      const links = store.doctor_hospitals.filter((dh) => dh.doctor_id === doctorId);
      const sorted = [...links].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
      return sorted
        .map((affiliation) => {
          const hospital = store.hospitals.find((h) => h.id === affiliation.hospital_id);
          return hospital ? { hospital, affiliation } : null;
        })
        .filter(Boolean) as Array<{ hospital: Hospital; affiliation: DoctorHospital }>;
    },
    [store.doctor_hospitals, store.hospitals]
  );

  const getDoctorsForHospital = useCallback(
    (hospitalId: string) => {
      return store.doctor_hospitals
        .filter((dh) => dh.hospital_id === hospitalId)
        .map((affiliation) => {
          const doctor = store.doctors.find((d) => d.id === affiliation.doctor_id);
          return doctor ? { doctor, affiliation } : null;
        })
        .filter(Boolean) as Array<{ doctor: Doctor; affiliation: DoctorHospital }>;
    },
    [store.doctor_hospitals, store.doctors]
  );

  const getAffiliation = useCallback(
    (doctorId: string, hospitalId: string) =>
      store.doctor_hospitals.find(
        (dh) => dh.doctor_id === doctorId && dh.hospital_id === hospitalId
      ) ?? null,
    [store.doctor_hospitals]
  );

  // ---------------------------------------------------------------------------
  // APPOINTMENTS & OP QUEUE
  // ---------------------------------------------------------------------------
  const bookAppointment = async (payload: {
    doctor_id: string;
    hospital_id: string;
    appointment_date: string;
    time_slot: string;
    reason: string;
  }) => {
    if (!currentUser) {
      return { ok: false, error: 'Please sign in to book an OP appointment.' };
    }
    const doctor = store.doctors.find((d) => d.id === payload.doctor_id);
    const hospital = store.hospitals.find((h) => h.id === payload.hospital_id);
    if (!doctor || !hospital) {
      return { ok: false, error: 'Please select a valid hospital and doctor.' };
    }
    // Strictly enforce Hospital–Doctor affiliation relationship
    const affiliation = getAffiliation(doctor.id, hospital.id);
    if (!affiliation) {
      return {
        ok: false,
        error: `${doctor.full_name} does not practice at ${hospital.name}. Please choose a doctor affiliated with the selected hospital.`,
      };
    }
    if (!payload.appointment_date || !payload.time_slot) {
      return { ok: false, error: 'Please choose an appointment date and time slot.' };
    }
    if (payload.reason.trim().length < 4) {
      return { ok: false, error: 'Please briefly describe your reason for visiting (min 4 characters).' };
    }

    const token_number = generateDemoToken(
      store.appointments.map((a) => a.token_number),
      hospital.name
    );

    const consultation_fee = affiliation.consultation_fee ?? doctor.consultation_fee;

    const newAppt: Appointment = {
      id: generateId('appt'),
      patient_id: currentUser.id,
      doctor_id: doctor.id,
      hospital_id: hospital.id,
      appointment_date: payload.appointment_date,
      time_slot: payload.time_slot,
      token_number,
      queue_status: 'waiting',
      status: 'confirmed',
      reason: payload.reason.trim(),
      consultation_fee,
      created_at: new Date().toISOString(),
    };

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('appointments')
        .insert({
          patient_id: currentUser.id,
          doctor_id: doctor.id,
          hospital_id: hospital.id,
          appointment_date: payload.appointment_date,
          time_slot: payload.time_slot,
          token_number,
          queue_status: 'waiting',
          status: 'confirmed',
          reason: payload.reason.trim(),
          consultation_fee,
        })
        .select()
        .single();
      if (error) {
        return { ok: false, error: error.message };
      }
      await refreshSupabaseData(currentUserId);
      notify(`Appointment confirmed! Demo Token: ${token_number}`);
      return { ok: true, appointment: data as Appointment };
    }

    setStore((prev) => ({ ...prev, appointments: [newAppt, ...prev.appointments] }));
    notify(`Appointment confirmed! Demo Token: ${token_number}`);
    return { ok: true, appointment: newAppt };
  };

  const updateAppointmentStatus = async (id: string, status: AppointmentStatus, notes?: string) => {
    const patch: Partial<Appointment> = { status };
    if (notes !== undefined) patch.notes = notes;
    if (status === 'completed') patch.queue_status = 'completed';

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('appointments').update(patch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify(`Appointment marked as ${status}.`);
      return;
    }
    setStore((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
    notify(`Appointment marked as ${status}.`);
  };

  const updateQueueStatus = async (id: string, queue_status: QueueStatus) => {
    const statusPatch: Partial<Appointment> = { queue_status };
    if (queue_status === 'completed') statusPatch.status = 'completed';

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('appointments').update(statusPatch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify(`Queue status updated to ${queue_status.replace('_', ' ')}.`);
      return;
    }
    setStore((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) => (a.id === id ? { ...a, ...statusPatch } : a)),
    }));
    notify(`Queue status updated to ${queue_status.replace('_', ' ')}.`);
  };

  const deleteAppointment = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('appointments').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Appointment removed.', 'info');
      return;
    }
    setStore((prev) => ({
      ...prev,
      appointments: prev.appointments.filter((a) => a.id !== id),
    }));
    notify('Appointment removed.', 'info');
  };

  // ---------------------------------------------------------------------------
  // MEDICAL RECORDS & PRESCRIPTIONS
  // ---------------------------------------------------------------------------
  const addMedicalRecord = async (payload: {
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
    vitals?: MedicalRecord['vitals'];
  }): Promise<MedicalRecord> => {
    const record: MedicalRecord = {
      id: generateId('rec'),
      patient_id: payload.patient_id,
      doctor_id: payload.doctor_id ?? null,
      hospital_id: payload.hospital_id ?? null,
      appointment_id: payload.appointment_id ?? null,
      record_date: payload.record_date,
      record_type: payload.record_type,
      title: payload.title,
      diagnosis: payload.diagnosis,
      summary: payload.summary,
      report_reference: payload.report_reference,
      vitals: payload.vitals ?? {},
      created_at: new Date().toISOString(),
    };
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('medical_records')
        .insert({
          patient_id: payload.patient_id,
          doctor_id: payload.doctor_id ?? null,
          hospital_id: payload.hospital_id ?? null,
          appointment_id: payload.appointment_id ?? null,
          record_date: payload.record_date,
          record_type: payload.record_type,
          title: payload.title,
          diagnosis: payload.diagnosis,
          summary: payload.summary,
          report_reference: payload.report_reference,
          vitals: payload.vitals ?? {},
        })
        .select()
        .single();
      if (error) {
        notify(error.message, 'error');
        throw error;
      }
      await refreshSupabaseData(currentUserId);
      notify('Medical record saved.');
      return data as MedicalRecord;
    }
    setStore((prev) => ({ ...prev, medical_records: [record, ...prev.medical_records] }));
    logRecordAccess(
      payload.patient_id,
      payload.record_type === 'diagnosis' ? 'added_diagnosis' : 'added_note',
      'medical_records',
      `${payload.title} — ${payload.diagnosis}`
    );
    notify('Medical record saved.');
    return record;
  };

  const addPrescription = async (payload: {
    patient_id: string;
    doctor_id?: string | null;
    hospital_id?: string | null;
    appointment_id?: string | null;
    diagnosis: string;
    medications: PrescribedMedication[];
    advice: string;
    follow_up_date?: string;
    syncToMedicines?: boolean;
  }): Promise<Prescription> => {
    const prescription: Prescription = {
      id: generateId('rx'),
      patient_id: payload.patient_id,
      doctor_id: payload.doctor_id ?? null,
      hospital_id: payload.hospital_id ?? null,
      appointment_id: payload.appointment_id ?? null,
      issued_date: todayISO(),
      diagnosis: payload.diagnosis,
      medications: payload.medications,
      advice: payload.advice,
      follow_up_date: payload.follow_up_date,
      created_at: new Date().toISOString(),
    };

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('prescriptions')
        .insert({
          patient_id: payload.patient_id,
          doctor_id: payload.doctor_id ?? null,
          hospital_id: payload.hospital_id ?? null,
          appointment_id: payload.appointment_id ?? null,
          issued_date: prescription.issued_date,
          diagnosis: payload.diagnosis,
          medications: payload.medications,
          advice: payload.advice,
          follow_up_date: payload.follow_up_date || null,
        })
        .select()
        .single();
      if (error) {
        notify(error.message, 'error');
        throw error;
      }
      await refreshSupabaseData(currentUserId);
      notify('Demo prescription added to patient record.');
      return data as Prescription;
    }

    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 14);
    const endDateISO = endDate.toISOString().split('T')[0];

    const newMeds: Medicine[] = payload.syncToMedicines
      ? payload.medications.map((m) => ({
          id: generateId('med'),
          patient_id: payload.patient_id,
          prescription_id: prescription.id,
          name: `${m.name} (Demo Rx)`,
          dosage: m.dosage,
          frequency: m.frequency,
          start_date: todayISO(),
          end_date: endDateISO,
          reminder_times: ['09:00 AM'],
          instructions: m.instructions || 'Follow doctor advice (fictional demo)',
          dose_logs: {},
          created_at: new Date().toISOString(),
        }))
      : [];

    const visitRecord: MedicalRecord = {
      id: generateId('rec'),
      patient_id: payload.patient_id,
      doctor_id: payload.doctor_id ?? null,
      hospital_id: payload.hospital_id ?? null,
      appointment_id: payload.appointment_id ?? null,
      record_date: todayISO(),
      record_type: 'diagnosis',
      title: `Consultation Note — ${payload.diagnosis}`,
      diagnosis: payload.diagnosis,
      summary: payload.advice || 'Fictional demo consultation note created with prescription.',
      report_reference: `RX-${prescription.id.slice(0, 6).toUpperCase()}`,
      vitals: {},
      created_at: new Date().toISOString(),
    };

    setStore((prev) => ({
      ...prev,
      prescriptions: [prescription, ...prev.prescriptions],
      medical_records: [visitRecord, ...prev.medical_records],
      medicines: [...newMeds, ...prev.medicines],
    }));
    logRecordAccess(
      payload.patient_id,
      'added_prescription',
      'prescriptions',
      `Added demo Rx for ${payload.diagnosis} (${payload.medications.length} items)`
    );
    notify('Demo prescription saved to patient record.');
    return prescription;
  };

  // ---------------------------------------------------------------------------
  // MEDICINES
  // ---------------------------------------------------------------------------
  const addMedicine = async (
    payload: Omit<Medicine, 'id' | 'patient_id' | 'dose_logs' | 'created_at'>
  ): Promise<Medicine> => {
    if (!currentUser) {
      throw new Error('Must be signed in to add medicines.');
    }
    const med: Medicine = {
      ...payload,
      id: generateId('med'),
      patient_id: currentUser.id,
      dose_logs: {},
      created_at: new Date().toISOString(),
    };
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('medicines')
        .insert({ ...payload, patient_id: currentUser.id, dose_logs: {} })
        .select()
        .single();
      if (error) {
        notify(error.message, 'error');
        throw error;
      }
      await refreshSupabaseData(currentUserId);
      notify('Medicine added to your schedule.');
      return data as Medicine;
    }
    setStore((prev) => ({ ...prev, medicines: [med, ...prev.medicines] }));
    notify('Medicine added to your schedule.');
    return med;
  };

  const updateMedicine = async (id: string, patch: Partial<Medicine>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('medicines').update(patch).eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Medicine updated.');
      return;
    }
    setStore((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
    notify('Medicine updated.');
  };

  const deleteMedicine = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('medicines').delete().eq('id', id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Medicine removed.', 'info');
      return;
    }
    setStore((prev) => ({
      ...prev,
      medicines: prev.medicines.filter((m) => m.id !== id),
    }));
    notify('Medicine removed.', 'info');
  };

  const setDoseStatus = async (medicineId: string, dateISO: string, time: string, status: DoseStatus) => {
    const key = doseLogKey(dateISO, time);
    const target = store.medicines.find((m) => m.id === medicineId);
    if (!target) return;
    const nextLogs: Record<string, DoseStatus> = { ...target.dose_logs, [key]: status };

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('medicines').update({ dose_logs: nextLogs }).eq('id', medicineId);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
    } else {
      setStore((prev) => ({
        ...prev,
        medicines: prev.medicines.map((m) => (m.id === medicineId ? { ...m, dose_logs: nextLogs } : m)),
      }));
    }
    notify(status === 'taken' ? 'Marked as taken.' : 'Marked as not taken.', status === 'taken' ? 'success' : 'info');
  };

  // ---------------------------------------------------------------------------
  // REVIEWS
  // ---------------------------------------------------------------------------
  const addReview = async (payload: {
    hospital_id: string;
    rating: number;
    comment: string;
    patient_name?: string;
  }) => {
    if (!currentUser) {
      notify('Please sign in to post a review.', 'error');
      return;
    }
    const review: Review = {
      id: generateId('rev'),
      hospital_id: payload.hospital_id,
      patient_id: currentUser.id,
      patient_name: payload.patient_name?.trim() || currentUser.full_name,
      rating: payload.rating,
      comment: payload.comment.trim(),
      created_at: todayISO(),
    };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('reviews').insert({
        hospital_id: payload.hospital_id,
        patient_id: currentUser.id,
        patient_name: review.patient_name,
        rating: payload.rating,
        comment: review.comment,
      });
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
      notify('Thank you for your review!');
      return;
    }
    setStore((prev) => {
      const nextReviews = [review, ...prev.reviews];
      const hospReviews = nextReviews.filter((r) => r.hospital_id === payload.hospital_id);
      const avg =
        hospReviews.length > 0
          ? Math.round((hospReviews.reduce((s, r) => s + r.rating, 0) / hospReviews.length) * 100) / 100
          : 0;
      return {
        ...prev,
        reviews: nextReviews,
        hospitals: prev.hospitals.map((h) =>
          h.id === payload.hospital_id ? { ...h, rating: avg, review_count: hospReviews.length } : h
        ),
      };
    });
    notify('Thank you for your review!');
  };

  // ---------------------------------------------------------------------------
  // AUTHORIZED PATIENT FILTER (mirrors Supabase RLS)
  // ---------------------------------------------------------------------------
  const getAuthorizedPatientsForDoctor = useCallback(
    (doctorId: string): Profile[] => {
      const authorizedIds = new Set(
        store.appointments
          .filter((a) => a.doctor_id === doctorId && a.status !== 'cancelled')
          .map((a) => a.patient_id)
      );
      return store.profiles.filter((p) => authorizedIds.has(p.id));
    },
    [store.appointments, store.profiles]
  );

  const getConsentedPatientsForDoctor = useCallback(
    (doctorId: string): Profile[] => {
      const consentedIds = new Set(
        store.appointments
          .filter(
            (a) =>
              a.doctor_id === doctorId &&
              a.status !== 'cancelled' &&
              Boolean(a.record_access_authorized)
          )
          .map((a) => a.patient_id)
      );
      return store.profiles.filter((p) => consentedIds.has(p.id));
    },
    [store.appointments, store.profiles]
  );

  // ---------------------------------------------------------------------------
  // ACCESS LOGGING & EXPLICIT PATIENT CONSENT
  // ---------------------------------------------------------------------------
  const logRecordAccess = useCallback(
    (patientId: string, action: string, resourceType: string, resourceSummary: string) => {
      if (!currentUser) return;
      const entry: MedicalRecordAccessLog = {
        id: generateId('log'),
        patient_id: patientId,
        actor_id: currentUser.id,
        actor_name: currentUser.full_name,
        actor_role: currentUser.role,
        action,
        resource_type: resourceType,
        resource_summary: resourceSummary,
        created_at: new Date().toISOString(),
      };
      if (mode === 'supabase' && supabase) {
        supabase.from('medical_record_access_logs').insert({
          patient_id: patientId,
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: currentUser.role,
          action,
          resource_type: resourceType,
          resource_summary: resourceSummary,
        });
      }
      setStore((prev) => ({
        ...prev,
        medical_record_access_logs: [entry, ...prev.medical_record_access_logs],
      }));
    },
    [currentUser, mode]
  );

  const setAppointmentConsent = async (appointmentId: string, authorized: boolean) => {
    const appt = store.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;
    const doc = store.doctors.find((d) => d.id === appt.doctor_id);
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('appointments')
        .update({ record_access_authorized: authorized, consent_updated_at: new Date().toISOString() })
        .eq('id', appointmentId);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshSupabaseData(currentUserId);
    } else {
      setStore((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === appointmentId
            ? { ...a, record_access_authorized: authorized, consent_updated_at: new Date().toISOString() }
            : a
        ),
      }));
    }
    logRecordAccess(
      appt.patient_id,
      authorized ? 'granted_consent' : 'revoked_consent',
      'appointment',
      `${authorized ? 'Authorized' : 'Revoked'} ${doc?.full_name ?? 'doctor'} access to medical history (Token ${appt.token_number})`
    );
    notify(
      authorized
        ? `Granted medical record access to ${doc?.full_name ?? 'doctor'}.`
        : `Revoked medical record access from ${doc?.full_name ?? 'doctor'}.`,
      authorized ? 'success' : 'info'
    );
  };

  // ---------------------------------------------------------------------------
  // PATIENT MEDICAL HISTORY, CONDITIONS, SURGERIES & MEDICATIONS
  // ---------------------------------------------------------------------------
  const upsertPatientMedicalHistory = async (
    patientId: string,
    patch: Partial<Omit<PatientMedicalHistory, 'id' | 'patient_id' | 'updated_at'>>
  ) => {
    setStore((prev) => {
      const existing = prev.patient_medical_history.find((h) => h.patient_id === patientId);
      if (existing) {
        return {
          ...prev,
          patient_medical_history: prev.patient_medical_history.map((h) =>
            h.patient_id === patientId ? { ...h, ...patch, updated_at: new Date().toISOString() } : h
          ),
        };
      }
      const created: PatientMedicalHistory = {
        id: generateId('pmh'),
        patient_id: patientId,
        previous_health_issues: patch.previous_health_issues ?? '',
        hospital_admissions: patch.hospital_admissions ?? [],
        family_medical_history: patch.family_medical_history ?? '',
        previous_diagnoses: patch.previous_diagnoses ?? '',
        treatment_history: patch.treatment_history ?? '',
        uploaded_documents: patch.uploaded_documents ?? [],
        updated_at: new Date().toISOString(),
      };
      return {
        ...prev,
        patient_medical_history: [created, ...prev.patient_medical_history],
      };
    });
    logRecordAccess(patientId, 'updated_history', 'patient_medical_history', 'Updated medical history summary');
    notify('Medical history updated.');
  };

  const addPatientDocument = async (patientId: string, doc: UploadedDocumentRef) => {
    setStore((prev) => {
      const existing = prev.patient_medical_history.find((h) => h.patient_id === patientId);
      if (existing) {
        return {
          ...prev,
          patient_medical_history: prev.patient_medical_history.map((h) =>
            h.patient_id === patientId
              ? {
                  ...h,
                  uploaded_documents: [doc, ...h.uploaded_documents],
                  updated_at: new Date().toISOString(),
                }
              : h
          ),
        };
      }
      const created: PatientMedicalHistory = {
        id: generateId('pmh'),
        patient_id: patientId,
        previous_health_issues: '',
        hospital_admissions: [],
        family_medical_history: '',
        previous_diagnoses: '',
        treatment_history: '',
        uploaded_documents: [doc],
        updated_at: new Date().toISOString(),
      };
      return { ...prev, patient_medical_history: [created, ...prev.patient_medical_history] };
    });
    logRecordAccess(patientId, 'uploaded_report', 'document', `Uploaded document: ${doc.name}`);
    notify(`Uploaded "${doc.name}" to your medical records.`);
  };

  const addPatientCondition = async (payload: Omit<PatientCondition, 'id' | 'created_at'>) => {
    const cond: PatientCondition = { ...payload, id: generateId('cond'), created_at: new Date().toISOString() };
    setStore((prev) => ({ ...prev, patient_conditions: [cond, ...prev.patient_conditions] }));
    logRecordAccess(payload.patient_id, 'added_condition', 'patient_conditions', `Added condition: ${payload.condition_name}`);
    notify('Health condition added.');
  };

  const updatePatientCondition = async (id: string, patch: Partial<PatientCondition>) => {
    const target = store.patient_conditions.find((c) => c.id === id);
    setStore((prev) => ({
      ...prev,
      patient_conditions: prev.patient_conditions.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    if (target) logRecordAccess(target.patient_id, 'updated_condition', 'patient_conditions', `Updated ${target.condition_name}`);
    notify('Condition updated.');
  };

  const deletePatientCondition = async (id: string) => {
    const target = store.patient_conditions.find((c) => c.id === id);
    setStore((prev) => ({ ...prev, patient_conditions: prev.patient_conditions.filter((c) => c.id !== id) }));
    if (target) logRecordAccess(target.patient_id, 'removed_condition', 'patient_conditions', `Removed ${target.condition_name}`);
    notify('Condition removed.', 'info');
  };

  const addPatientSurgery = async (payload: Omit<PatientSurgery, 'id' | 'created_at'>) => {
    const item: PatientSurgery = { ...payload, id: generateId('surg'), created_at: new Date().toISOString() };
    setStore((prev) => ({ ...prev, patient_surgeries: [item, ...prev.patient_surgeries] }));
    logRecordAccess(payload.patient_id, 'added_operation', 'patient_surgeries', `Added operation record: ${payload.operation_name}`);
    notify('Previous operation record saved.');
  };

  const updatePatientSurgery = async (id: string, patch: Partial<PatientSurgery>) => {
    const target = store.patient_surgeries.find((s) => s.id === id);
    setStore((prev) => ({
      ...prev,
      patient_surgeries: prev.patient_surgeries.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
    if (target) logRecordAccess(target.patient_id, 'updated_operation', 'patient_surgeries', `Updated operation: ${target.operation_name}`);
    notify('Operation record updated.');
  };

  const deletePatientSurgery = async (id: string) => {
    setStore((prev) => ({ ...prev, patient_surgeries: prev.patient_surgeries.filter((s) => s.id !== id) }));
    notify('Operation record removed.', 'info');
  };

  const addPatientMedication = async (payload: Omit<PatientMedication, 'id' | 'created_at'>) => {
    const item: PatientMedication = { ...payload, id: generateId('pmed'), created_at: new Date().toISOString() };
    setStore((prev) => ({ ...prev, patient_medications: [item, ...prev.patient_medications] }));
    logRecordAccess(payload.patient_id, 'added_medication', 'patient_medications', `Logged medication: ${payload.name}`);
    notify('Medication history updated.');
  };

  const updatePatientMedication = async (id: string, patch: Partial<PatientMedication>) => {
    setStore((prev) => ({
      ...prev,
      patient_medications: prev.patient_medications.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
    notify('Medication entry updated.');
  };

  const deletePatientMedication = async (id: string) => {
    setStore((prev) => ({ ...prev, patient_medications: prev.patient_medications.filter((m) => m.id !== id) }));
    notify('Medication entry removed.', 'info');
  };

  // ---------------------------------------------------------------------------
  // DOCTOR REVIEWS & VERIFIED PROCEDURE STATS
  // ---------------------------------------------------------------------------
  const addDoctorReview = async (payload: {
    doctor_id: string;
    appointment_id: string;
    rating: number;
    comment: string;
  }) => {
    if (!currentUser) return { ok: false, error: 'Please sign in to submit a review.' };
    const appt = store.appointments.find((a) => a.id === payload.appointment_id);
    if (!appt || appt.patient_id !== currentUser.id || appt.doctor_id !== payload.doctor_id) {
      return { ok: false, error: 'Invalid appointment reference for this doctor.' };
    }
    if (appt.status !== 'completed') {
      return { ok: false, error: 'Only completed appointments can be rated.' };
    }
    if (store.doctor_reviews.some((r) => r.appointment_id === payload.appointment_id)) {
      return { ok: false, error: 'You have already submitted a review for this appointment.' };
    }
    if (payload.comment.trim().length < 5) {
      return { ok: false, error: 'Please write at least 5 characters of feedback.' };
    }

    const newReview: DoctorReview = {
      id: generateId('drev'),
      doctor_id: payload.doctor_id,
      patient_id: currentUser.id,
      appointment_id: payload.appointment_id,
      patient_name: currentUser.full_name,
      rating: payload.rating,
      comment: payload.comment.trim(),
      is_reported: false,
      created_at: todayISO(),
    };

    setStore((prev) => {
      const nextReviews = [newReview, ...prev.doctor_reviews];
      const genuine = nextReviews.filter((r) => r.doctor_id === payload.doctor_id && !r.is_reported);
      const avg =
        genuine.length > 0
          ? Math.round((genuine.reduce((s, r) => s + r.rating, 0) / genuine.length) * 100) / 100
          : 0;
      return {
        ...prev,
        doctor_reviews: nextReviews,
        doctors: prev.doctors.map((d) =>
          d.id === payload.doctor_id ? { ...d, rating: avg, review_count: genuine.length } : d
        ),
      };
    });
    notify('Thank you for rating your doctor!');
    return { ok: true };
  };

  const reportDoctorReview = async (reviewId: string, reason: string) => {
    setStore((prev) => {
      const target = prev.doctor_reviews.find((r) => r.id === reviewId);
      const nextReviews = prev.doctor_reviews.map((r) =>
        r.id === reviewId ? { ...r, is_reported: true, report_reason: reason.trim() || 'Flagged for moderation' } : r
      );
      if (!target) return { ...prev, doctor_reviews: nextReviews };
      const genuine = nextReviews.filter((r) => r.doctor_id === target.doctor_id && !r.is_reported);
      const avg =
        genuine.length > 0
          ? Math.round((genuine.reduce((s, r) => s + r.rating, 0) / genuine.length) * 100) / 100
          : 0;
      return {
        ...prev,
        doctor_reviews: nextReviews,
        doctors: prev.doctors.map((d) =>
          d.id === target.doctor_id ? { ...d, rating: avg, review_count: genuine.length } : d
        ),
      };
    });
    notify('Review flagged for moderation.', 'info');
  };

  const addDoctorProcedureStat = async (payload: Omit<DoctorProcedureStatistic, 'id' | 'created_at'>) => {
    const stat: DoctorProcedureStatistic = {
      ...payload,
      id: generateId('stat'),
      created_at: new Date().toISOString(),
    };
    setStore((prev) => ({
      ...prev,
      doctor_procedure_statistics: [...prev.doctor_procedure_statistics, stat],
    }));
    notify('Procedure experience entry added.');
  };

  // ---------------------------------------------------------------------------
  // AI ASSISTANT (Supabase Edge Function -> Gemini API, with safe fallback)
  // ---------------------------------------------------------------------------
  const askAssistant = async (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<AssistantResponse> => {
    if (mode === 'supabase' && supabase) {
      try {
        const { data, error } = await supabase.functions.invoke('health-assistant', {
          body: { message, history },
        });
        if (!error && data?.reply) {
          return {
            reply: data.reply,
            isEmergency: Boolean(data.isEmergency ?? detectEmergency(message)),
            suggestedSpecialties: Array.isArray(data.suggestedSpecialties)
              ? data.suggestedSpecialties
              : inferSpecialties(message),
            source: 'gemini-edge-function',
          };
        }
        console.warn('Edge function fallback:', error);
      } catch (err) {
        console.warn('Edge function invoke failed:', err);
      }
    }

    await new Promise((res) => setTimeout(res, 450));
    return generateOfflineAssistantReply(message);
  };

  const value: HealthBridgeContextValue = {
    mode,
    loading,
    store,
    currentUser,
    currentDoctor,
    toasts,
    dismissToast,
    notify,
    login,
    loginAsDemoUser,
    register,
    signInWithGoogle,
    sendEmailOtp,
    verifyEmailOtp,
    sendPhoneOtp,
    verifyPhoneOtp,
    completeVerifiedRegistration,
    sendPasswordReset,
    logout,
    logoutAllDevices,
    resetDemoData,
    updateProfile,
    addHospital,
    updateHospital,
    deleteHospital,
    addDoctor,
    updateDoctor,
    deleteDoctor,
    addDoctorAffiliation,
    updateDoctorAffiliation,
    removeDoctorAffiliation,
    getHospitalsForDoctor,
    getDoctorsForHospital,
    getAffiliation,
    bookAppointment,
    updateAppointmentStatus,
    updateQueueStatus,
    deleteAppointment,
    addMedicalRecord,
    addPrescription,
    addMedicine,
    updateMedicine,
    deleteMedicine,
    setDoseStatus,
    addReview,
    getAuthorizedPatientsForDoctor,
    getConsentedPatientsForDoctor,
    setAppointmentConsent,
    logRecordAccess,
    upsertPatientMedicalHistory,
    addPatientDocument,
    addPatientCondition,
    updatePatientCondition,
    deletePatientCondition,
    addPatientSurgery,
    updatePatientSurgery,
    deletePatientSurgery,
    addPatientMedication,
    updatePatientMedication,
    deletePatientMedication,
    addDoctorReview,
    reportDoctorReview,
    addDoctorProcedureStat,
    askAssistant,
  };

  return <HealthBridgeContext.Provider value={value}>{children}</HealthBridgeContext.Provider>;
};

export function useHealthBridge(): HealthBridgeContextValue {
  const ctx = useContext(HealthBridgeContext);
  if (!ctx) throw new Error('useHealthBridge must be used inside HealthBridgeProvider');
  return ctx;
}
