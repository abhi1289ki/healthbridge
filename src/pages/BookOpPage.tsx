import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Building2,
  Stethoscope,
  Ticket,
  AlertTriangle,
  XCircle,
  Search,
  MapPin,
  ArrowLeft,
  ArrowRight,
  Star,
  Calendar,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { PublicLayout } from '../components/PublicLayout';
import { Avatar, Badge, EmptyState, HospitalLogo, StarRating, statusBadgeVariant } from '../components/ui';
import { Appointment } from '../types';
import { formatCurrency, formatDate, getNextAvailableDates, todayISO } from '../lib/utils';

type BookingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const BookOpPage: React.FC = () => {
  const {
    store,
    currentUser,
    getDoctorsForHospital,
    getAffiliation,
    bookAppointment,
    updateAppointmentStatus,
    loginAsDemoUser,
  } = useHealthBridge();
  const [searchParams] = useSearchParams();

  const paramHospId = searchParams.get('hospital') ?? '';
  const paramDocId = searchParams.get('doctor') ?? '';

  // Compute initial hospital & doctor strictly respecting doctor_hospitals
  const initialHospitalId = useMemo(() => {
    if (paramHospId && store.hospitals.some((h) => h.id === paramHospId)) return paramHospId;
    if (paramDocId) {
      const link = store.doctor_hospitals.find((dh) => dh.doctor_id === paramDocId);
      if (link) return link.hospital_id;
    }
    return '';
  }, [paramHospId, paramDocId, store.hospitals, store.doctor_hospitals]);

  const initialDoctorId = useMemo(() => {
    if (!paramDocId || !initialHospitalId) return '';
    return store.doctor_hospitals.some(
      (dh) => dh.doctor_id === paramDocId && dh.hospital_id === initialHospitalId
    )
      ? paramDocId
      : '';
  }, [paramDocId, initialHospitalId, store.doctor_hospitals]);

  const [step, setStep] = useState<BookingStep>(() => {
    if (initialHospitalId && initialDoctorId) return 4;
    if (initialHospitalId) return 2;
    return 1;
  });

  const [hospitalSearch, setHospitalSearch] = useState('');
  const [hospitalId, setHospitalId] = useState(initialHospitalId);
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  const filteredHospitals = useMemo(() => {
    const q = hospitalSearch.trim().toLowerCase();
    return store.hospitals.filter((h) => {
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.location.toLowerCase().includes(q) ||
        h.specialties.some((s) => s.toLowerCase().includes(q)) ||
        h.departments.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [store.hospitals, hospitalSearch]);

  const selectedHospital = useMemo(
    () => store.hospitals.find((h) => h.id === hospitalId) ?? null,
    [store.hospitals, hospitalId]
  );

  // ONLY doctors affiliated with the selected hospital (Step 2)
  const hospitalDoctors = useMemo(
    () => (hospitalId ? getDoctorsForHospital(hospitalId) : []),
    [hospitalId, getDoctorsForHospital]
  );

  const selectedDoctor = useMemo(
    () => store.doctors.find((d) => d.id === doctorId) ?? null,
    [store.doctors, doctorId]
  );

  const selectedAffiliation = useMemo(
    () => (doctorId && hospitalId ? getAffiliation(doctorId, hospitalId) : null),
    [doctorId, hospitalId, getAffiliation]
  );

  // Upcoming dates matching this doctor's availability at this specific hospital
  const availableDates = useMemo(
    () => getNextAvailableDates(selectedAffiliation?.availability_days ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 6),
    [selectedAffiliation]
  );

  const availableSlots = useMemo(
    () => selectedAffiliation?.time_slots ?? [],
    [selectedAffiliation]
  );

  // Auto-select first available date & slot when entering date/time step
  useEffect(() => {
    if (selectedAffiliation && !date && availableDates.length > 0) {
      setDate(availableDates[0].iso);
    }
    if (selectedAffiliation && !timeSlot && availableSlots.length > 0) {
      setTimeSlot(availableSlots[0]);
    }
  }, [selectedAffiliation, date, timeSlot, availableDates, availableSlots]);

  const myHistory = useMemo(() => {
    if (!currentUser) return [];
    return store.appointments
      .filter((a) => a.patient_id === currentUser.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [store.appointments, currentUser]);

  const selectHospital = (id: string) => {
    setHospitalId(id);
    // Reset doctor if they don't work at the newly chosen hospital!
    if (!getAffiliation(doctorId, id)) {
      setDoctorId('');
      setDate('');
      setTimeSlot('');
    }
    setError('');
    setStep(2);
  };

  const selectDoctor = (id: string) => {
    if (!getAffiliation(id, hospitalId)) {
      setError('Selected doctor does not practice at this hospital.');
      return;
    }
    setDoctorId(id);
    const aff = getAffiliation(id, hospitalId);
    const dates = getNextAvailableDates(aff?.availability_days ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 6);
    setDate(dates[0]?.iso ?? todayISO());
    setTimeSlot(aff?.time_slots[0] ?? '');
    setError('');
    setStep(4);
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentUser) {
      setError('Please sign in first (or click "Demo Patient Sign-In") to confirm your appointment.');
      return;
    }
    if (!hospitalId || !doctorId || !selectedAffiliation) {
      setError('Invalid hospital–doctor combination. Please re-select a doctor from this hospital.');
      return;
    }
    if (!date || !timeSlot) {
      setError('Please select both an appointment date and a time slot.');
      return;
    }
    if (reason.trim().length < 4) {
      setError('Please briefly describe your reason for visiting (minimum 4 characters).');
      return;
    }

    setSubmitting(true);
    const res = await bookAppointment({
      hospital_id: hospitalId,
      doctor_id: doctorId,
      appointment_date: date,
      time_slot: timeSlot,
      reason,
    });
    setSubmitting(false);

    if (!res.ok || !res.appointment) {
      setError(res.error ?? 'Could not confirm appointment.');
      return;
    }
    setConfirmed(res.appointment);
    setStep(7);
  };

  const startNewBooking = () => {
    setConfirmed(null);
    setHospitalId('');
    setDoctorId('');
    setDate('');
    setTimeSlot('');
    setReason('');
    setError('');
    setStep(1);
  };

  const stepsMeta = [
    { num: 1, label: 'Select Hospital' },
    { num: 2, label: 'Hospital Doctors' },
    { num: 3, label: 'Select Doctor' },
    { num: 4, label: 'Dates & Slots' },
    { num: 5, label: 'Pick Date & Time' },
    { num: 6, label: 'Confirm' },
    { num: 7, label: 'Confirmation' },
  ];

  const confirmedHospital = confirmed
    ? store.hospitals.find((h) => h.id === confirmed.hospital_id)
    : null;
  const confirmedDoctor = confirmed
    ? store.doctors.find((d) => d.id === confirmed.doctor_id)
    : null;

  const content = (
    <div className="space-y-8">
      {/* 7-Step Progress Bar */}
      <div className="hb-card p-4 sm:p-5 overflow-x-auto">
        <div className="flex items-center justify-between gap-2 min-w-[640px]">
          {stepsMeta.map((s, idx) => {
            const isActive = step === s.num;
            const isDone = step > s.num;
            const clickable =
              (s.num === 1 && step !== 7) ||
              ((s.num === 2 || s.num === 3) && Boolean(hospitalId) && step !== 7) ||
              ((s.num === 4 || s.num === 5) && Boolean(hospitalId && doctorId) && step !== 7) ||
              (s.num === 6 && Boolean(hospitalId && doctorId && date && timeSlot) && step !== 7);

            return (
              <React.Fragment key={s.num}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setStep(s.num as BookingStep)}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-300'
                      : isDone
                      ? 'text-emerald-700 hover:bg-slate-50'
                      : 'text-slate-400'
                  } ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      isActive
                        ? 'bg-teal-600 text-white'
                        : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isDone ? '✓' : s.num}
                  </span>
                  <span className="text-[11px] font-bold leading-tight whitespace-nowrap">
                    {s.label}
                  </span>
                </button>
                {idx < stepsMeta.length - 1 && (
                  <div className={`h-0.5 flex-1 min-w-[10px] ${step > s.num ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {!currentUser && step !== 7 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <span>Sign in so your confirmed OP token and booking history are saved to your account.</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => loginAsDemoUser('patient')}
              className="rounded-lg bg-navy-900 px-3 py-1.5 font-semibold text-white hover:bg-navy-800"
            >
              Demo Patient Sign-In
            </button>
            <Link to="/login" className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold">
              Login
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: SEARCH & SELECT HOSPITAL */}
      {step === 1 && (
        <div className="hb-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-600">Step 1 of 7</p>
              <h2 className="text-xl font-extrabold text-navy-900">Search &amp; Select a Hospital</h2>
              <p className="text-xs text-slate-500">Only doctors practicing at your selected hospital will be shown next.</p>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={hospitalSearch}
                onChange={(e) => setHospitalSearch(e.target.value)}
                placeholder="Search hospital name, city, or specialty…"
                className="hb-input pl-10"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredHospitals.map((h) => {
              const docCount = getDoctorsForHospital(h.id).length;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => selectHospital(h.id)}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-teal-500 hover:shadow-elevated flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3.5 w-full">
                    <HospitalLogo name={h.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-extrabold text-navy-900">{h.name}</h3>
                        <StarRating rating={h.rating} />
                      </div>
                      <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                        <span>{h.address}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {h.specialties.slice(0, 4).map((s) => (
                      <Badge key={s} variant="navy">{s}</Badge>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-bold text-teal-700">
                    <span>{docCount} Affiliated Doctor{docCount === 1 ? '' : 's'}</span>
                    <span className="inline-flex items-center gap-1">
                      Select Hospital <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 2 & STEP 3: DISPLAY DOCTORS AT SELECTED HOSPITAL & SELECT DOCTOR */}
      {(step === 2 || step === 3) && selectedHospital && (
        <div className="hb-card p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
                Steps 2 &amp; 3 of 7 — Doctors at Selected Hospital
              </p>
              <h2 className="text-xl font-extrabold text-navy-900">
                Choose a Doctor at {selectedHospital.name}
              </h2>
              <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                {selectedHospital.address} • Rating: <strong>{selectedHospital.rating.toFixed(1)} ★</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <Link to={`/hospitals/${selectedHospital.id}`} className="hb-btn-secondary py-2 text-xs">
                Hospital Profile
              </Link>
              <button type="button" onClick={() => setStep(1)} className="hb-btn-secondary py-2 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" /> Change Hospital
              </button>
            </div>
          </div>

          {hospitalDoctors.length === 0 ? (
            <EmptyState
              icon={<Stethoscope className="h-6 w-6" />}
              title="No doctors listed at this hospital"
              description="Please pick another hospital to view available doctors."
              action={
                <button type="button" onClick={() => setStep(1)} className="hb-btn-primary">
                  Choose Another Hospital
                </button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {hospitalDoctors.map(({ doctor, affiliation }) => {
                const isSelected = doctorId === doctor.id;
                return (
                  <div
                    key={affiliation.id}
                    className={`rounded-2xl border p-5 transition flex flex-col gap-3 ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/40 ring-1 ring-teal-500'
                        : 'border-slate-200 bg-white hover:border-teal-400'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <Avatar name={doctor.full_name} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-navy-900">{doctor.full_name}</h3>
                          <Badge variant={affiliation.is_available ? 'green' : 'amber'}>
                            {affiliation.is_available ? 'Available' : 'Next Slot'}
                          </Badge>
                        </div>
                        <p className="text-xs font-bold text-teal-700">{doctor.specialization}</p>
                        <p className="text-xs text-slate-500">{doctor.qualifications} • {doctor.experience_years} yrs exp</p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                      <p className="font-semibold text-navy-900">Department: {affiliation.department}</p>
                      <p className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-teal-600" />
                        Days: {affiliation.availability_days.join(', ')}
                      </p>
                      <p>Slots: {affiliation.time_slots.join(' • ')}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Fee at {selectedHospital.city}
                        </p>
                        <p className="text-lg font-extrabold text-navy-900 tabular-nums">
                          {formatCurrency(affiliation.consultation_fee)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectDoctor(doctor.id)}
                        className="hb-btn-primary py-2 text-xs"
                      >
                        Select Doctor
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 4 & STEP 5: AVAILABLE DATES & TIME SLOTS */}
      {(step === 4 || step === 5) && selectedHospital && selectedDoctor && selectedAffiliation && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8 hb-card p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
                  Steps 4 &amp; 5 of 7 — Select Date &amp; Time Slot
                </p>
                <h2 className="text-xl font-extrabold text-navy-900">
                  {selectedDoctor.full_name} — Available Schedule
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Showing {selectedDoctor.specialization} schedule at{' '}
                  <Link to={`/hospitals/${selectedHospital.id}`} className="font-bold text-teal-700 underline">
                    {selectedHospital.name}
                  </Link>
                </p>
              </div>
              <button type="button" onClick={() => setStep(2)} className="hb-btn-secondary py-2 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" /> Change Doctor
              </button>
            </div>

            {/* Step 4: Available Dates */}
            <div>
              <label className="hb-label">Available Upcoming Dates ({selectedAffiliation.availability_days.join(', ')})</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {availableDates.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => {
                      setDate(d.iso);
                      setStep(5);
                    }}
                    className={`rounded-xl border p-3 text-center transition ${
                      date === d.iso
                        ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-navy-900 hover:border-teal-400'
                    }`}
                  >
                    <p className={`text-[10px] font-bold uppercase ${date === d.iso ? 'text-teal-100' : 'text-slate-500'}`}>
                      {d.label}
                    </p>
                    <p className="text-xl font-extrabold tabular-nums leading-tight">{d.dateNum}</p>
                    <p className={`text-[10px] font-semibold ${date === d.iso ? 'text-teal-100' : 'text-slate-500'}`}>
                      {d.monthShort}
                    </p>
                  </button>
                ))}
              </div>
              <div className="mt-3">
                <label className="text-[11px] font-semibold text-slate-500 mr-2" htmlFor="custom-date">
                  Or pick another date:
                </label>
                <input
                  id="custom-date"
                  type="date"
                  min={todayISO()}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setStep(5);
                  }}
                  className="hb-input inline-block w-auto py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Step 5: Time Slots */}
            <div>
              <label className="hb-label">Select Appointment Time Slot</label>
              <div className="flex flex-wrap gap-2.5">
                {availableSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setTimeSlot(slot);
                      setStep(5);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                      timeSlot === slot
                        ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-navy-900 hover:border-teal-500'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="hb-label" htmlFor="op-reason">Reason for Visit / Symptoms</label>
              <textarea
                id="op-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Routine cardiac wellness review, follow-up on lab report…"
                className="hb-input"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!date || !timeSlot) {
                    setError('Please pick a date and time slot first.');
                    return;
                  }
                  if (reason.trim().length < 4) {
                    setError('Please enter a brief reason for your visit (min 4 characters).');
                    return;
                  }
                  setError('');
                  setStep(6);
                }}
                className="hb-btn-primary px-6 py-3"
              >
                Continue to Confirm
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 hb-card p-6 bg-gradient-to-br from-navy-900 to-navy-800 text-white space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-300">Your Selection</p>
            <div className="flex items-center gap-3">
              <Avatar name={selectedDoctor.full_name} size="lg" className="bg-teal-500 text-white" />
              <div>
                <h3 className="font-bold text-base">{selectedDoctor.full_name}</h3>
                <p className="text-xs text-teal-300">{selectedDoctor.specialization}</p>
                <p className="text-xs text-slate-300">{selectedAffiliation.department}</p>
              </div>
            </div>
            <div className="space-y-2 border-t border-white/15 pt-4 text-xs text-slate-200">
              <p className="flex items-start gap-2">
                <Building2 className="h-4 w-4 text-teal-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white block">{selectedHospital.name}</strong>
                  {selectedHospital.address}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-300 fill-amber-300 shrink-0" />
                <span>Hospital Rating: {selectedHospital.rating.toFixed(1)} / 5</span>
              </p>
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-teal-300 shrink-0" />
                <span>{date ? formatDate(date) : 'Select date'} • {timeSlot || 'Select time'}</span>
              </p>
              <p className="pt-2 text-sm font-extrabold text-teal-300">
                Fee: {formatCurrency(selectedAffiliation.consultation_fee)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* STEP 6: REVIEW & CONFIRM APPOINTMENT */}
      {step === 6 && selectedHospital && selectedDoctor && selectedAffiliation && (
        <form onSubmit={handleConfirmBooking} className="max-w-3xl mx-auto hb-card p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-600">Step 6 of 7</p>
            <h2 className="text-2xl font-extrabold text-navy-900">Confirm Your OP Appointment</h2>
            <p className="text-xs text-slate-500 mt-1">
              Verify your hospital, doctor, date, and slot before generating your unique demo OP token.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Hospital</p>
              <p className="text-sm font-extrabold text-navy-900 mt-1">{selectedHospital.name}</p>
              <p className="text-xs text-slate-600 mt-0.5">{selectedHospital.address}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Doctor</p>
              <p className="text-sm font-extrabold text-navy-900 mt-1">{selectedDoctor.full_name}</p>
              <p className="text-xs font-semibold text-teal-700 mt-0.5">
                {selectedDoctor.specialization} • {selectedAffiliation.department}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Date &amp; Time</p>
              <p className="text-sm font-extrabold text-navy-900 mt-1 tabular-nums">
                {formatDate(date)} at {timeSlot}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Consultation Fee</p>
              <p className="text-sm font-extrabold text-navy-900 mt-1 tabular-nums">
                {formatCurrency(selectedAffiliation.consultation_fee)}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-navy-50 p-4 text-sm text-navy-900">
            <strong>Reason for Visit:</strong> {reason}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button type="button" onClick={() => setStep(4)} className="hb-btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Edit Date / Time
            </button>
            <button type="submit" disabled={submitting} className="hb-btn-primary px-6 py-3">
              <CalendarPlus className="h-4 w-4" />
              {submitting ? 'Generating Token…' : 'Confirm & Generate Demo OP Token'}
            </button>
          </div>
        </form>
      )}

      {/* STEP 7: DEDICATED APPOINTMENT CONFIRMATION */}
      {step === 7 && confirmed && confirmedHospital && confirmedDoctor && (
        <div className="max-w-3xl mx-auto hb-card overflow-hidden border-teal-300 shadow-elevated">
          <div className="bg-gradient-to-r from-navy-900 to-teal-700 p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <CheckCircle2 className="h-7 w-7 text-teal-200" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-200">
                  Step 7 of 7 — Booking Confirmed (Demo)
                </p>
                <h2 className="text-2xl font-extrabold mt-0.5">Appointment Confirmed!</h2>
                <p className="text-xs text-slate-200 mt-1">
                  Your unique demo OP token has been generated and saved to your booking history.
                </p>
              </div>
            </div>
            <div className="rounded-2xl bg-white px-5 py-3 text-center text-navy-900 shrink-0 shadow">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">OP Token Number</p>
              <p className="text-2xl font-extrabold tabular-nums text-teal-700">{confirmed.token_number}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Hospital Name &amp; Address</p>
                <Link
                  to={`/hospitals/${confirmedHospital.id}`}
                  className="text-base font-extrabold text-navy-900 hover:text-teal-700 hover:underline mt-1 block"
                >
                  {confirmedHospital.name}
                </Link>
                <p className="text-xs text-slate-600 mt-1">{confirmedHospital.address}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Doctor Name &amp; Specialization</p>
                <p className="text-base font-extrabold text-navy-900 mt-1">{confirmedDoctor.full_name}</p>
                <p className="text-xs font-semibold text-teal-700 mt-1">{confirmedDoctor.specialization}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Appointment Date &amp; Time</p>
                <p className="text-base font-extrabold text-navy-900 mt-1 tabular-nums">
                  {formatDate(confirmed.appointment_date)} at {confirmed.time_slot}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Booking Status</p>
                  <div className="mt-1.5">
                    <Badge variant={statusBadgeVariant(confirmed.status)} className="text-sm px-3 py-1">
                      {confirmed.status}
                    </Badge>
                  </div>
                </div>
                <Ticket className="h-7 w-7 text-teal-600" />
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <button type="button" onClick={startNewBooking} className="hb-btn-secondary">
                Book Another Appointment
              </button>
              <div className="flex gap-2">
                <Link to={`/hospitals/${confirmedHospital.id}`} className="hb-btn-secondary">
                  View Hospital Profile
                </Link>
                {currentUser && (
                  <Link to="/patient" className="hb-btn-primary">
                    Go to Patient Dashboard
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOOKING HISTORY */}
      <div className="hb-card p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-extrabold text-navy-900">Your Booking History</h2>
            <p className="text-xs text-slate-500">Every appointment references its affiliated hospital and doctor.</p>
          </div>
          <Badge variant="navy">{myHistory.length} Bookings</Badge>
        </div>

        {!currentUser ? (
          <p className="text-sm text-slate-500">Sign in to view your appointment history.</p>
        ) : myHistory.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" />}
            title="No appointments yet"
            description="Complete the 7-step booking flow above to generate your first unique demo OP token."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">OP Token</th>
                  <th className="py-3 pr-4">Doctor</th>
                  <th className="py-3 pr-4">Hospital</th>
                  <th className="py-3 pr-4">Date &amp; Slot</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myHistory.map((appt) => {
                  const doc = store.doctors.find((d) => d.id === appt.doctor_id);
                  const hosp = store.hospitals.find((h) => h.id === appt.hospital_id);
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-extrabold text-navy-900 tabular-nums">
                        {appt.token_number}
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-navy-900">{doc?.full_name ?? 'Doctor'}</p>
                        <p className="text-xs text-teal-700">{doc?.specialization}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        {hosp ? (
                          <Link
                            to={`/hospitals/${hosp.id}`}
                            className="font-semibold text-navy-800 hover:text-teal-700 hover:underline"
                          >
                            {hosp.name}
                          </Link>
                        ) : (
                          'Hospital'
                        )}
                      </td>
                      <td className="py-3.5 pr-4 tabular-nums">
                        <p className="font-medium text-navy-900">{formatDate(appt.appointment_date)}</p>
                        <p className="text-xs text-slate-500">{appt.time_slot}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={statusBadgeVariant(appt.status)}>{appt.status}</Badge>
                      </td>
                      <td className="py-3.5 text-right">
                        {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(appt.id, 'cancelled')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  if (currentUser) {
    return (
      <DashboardLayout
        title="OP Appointment Booking"
        subtitle="7-step guided outpatient booking linked to verified hospital–doctor affiliations."
      >
        {content}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">{content}</div>
    </PublicLayout>
  );
};
