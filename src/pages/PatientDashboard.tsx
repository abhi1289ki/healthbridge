import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  FileText,
  Pill,
  Bot,
  CheckCircle2,
  XCircle,
  Clock,
  Pencil,
  HeartPulse,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { Avatar, Badge, Modal, StatCard, statusBadgeVariant } from '../components/ui';
import { doseLogKey, formatDate, todayISO } from '../lib/utils';

export const PatientDashboard: React.FC = () => {
  const { store, currentUser, updateProfile, setDoseStatus } = useHealthBridge();
  const [editOpen, setEditOpen] = useState(false);

  const [form, setForm] = useState({
    full_name: currentUser?.full_name ?? '',
    phone: currentUser?.phone ?? '',
    blood_group: currentUser?.blood_group ?? '',
    date_of_birth: currentUser?.date_of_birth ?? '',
    gender: currentUser?.gender ?? '',
    address: currentUser?.address ?? '',
    emergency_contact: currentUser?.emergency_contact ?? '',
    allergies: (currentUser?.allergies ?? []).join(', '),
    chronic_conditions: (currentUser?.chronic_conditions ?? []).join(', '),
  });

  const openEdit = () => {
    setForm({
      full_name: currentUser?.full_name ?? '',
      phone: currentUser?.phone ?? '',
      blood_group: currentUser?.blood_group ?? '',
      date_of_birth: currentUser?.date_of_birth ?? '',
      gender: currentUser?.gender ?? '',
      address: currentUser?.address ?? '',
      emergency_contact: currentUser?.emergency_contact ?? '',
      allergies: (currentUser?.allergies ?? []).join(', '),
      chronic_conditions: (currentUser?.chronic_conditions ?? []).join(', '),
    });
    setEditOpen(true);
  };

  const today = todayISO();

  const upcomingAppointments = useMemo(
    () =>
      store.appointments
        .filter(
          (a) =>
            a.patient_id === currentUser?.id &&
            a.status !== 'cancelled' &&
            a.status !== 'completed'
        )
        .sort((a, b) => a.appointment_date.localeCompare(b.appointment_date)),
    [store.appointments, currentUser?.id]
  );

  const myRecords = useMemo(
    () =>
      store.medical_records
        .filter((r) => r.patient_id === currentUser?.id)
        .sort((a, b) => b.record_date.localeCompare(a.record_date)),
    [store.medical_records, currentUser?.id]
  );

  const myPrescriptions = useMemo(
    () =>
      store.prescriptions
        .filter((p) => p.patient_id === currentUser?.id)
        .sort((a, b) => b.issued_date.localeCompare(a.issued_date)),
    [store.prescriptions, currentUser?.id]
  );

  const myMedicines = useMemo(
    () => store.medicines.filter((m) => m.patient_id === currentUser?.id),
    [store.medicines, currentUser?.id]
  );

  const todayDoses = useMemo(() => {
    return myMedicines.flatMap((m) =>
      m.reminder_times.map((time) => ({
        med: m,
        time,
        status: m.dose_logs[doseLogKey(today, time)],
      }))
    );
  }, [myMedicines, today]);

  const takenCount = todayDoses.filter((d) => d.status === 'taken').length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    await updateProfile(currentUser.id, {
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      blood_group: form.blood_group.trim(),
      date_of_birth: form.date_of_birth,
      gender: form.gender,
      address: form.address.trim(),
      emergency_contact: form.emergency_contact.trim(),
      allergies: form.allergies
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      chronic_conditions: form.chronic_conditions
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setEditOpen(false);
  };

  if (!currentUser) return null;

  return (
    <DashboardLayout
      title={`Welcome, ${currentUser.full_name.split(' ')[0]}`}
      subtitle="Your personal health summary, OP tokens, medical history, and daily medicines."
      headerAction={
        <Link to="/book-op" className="hb-btn-primary py-2 text-xs sm:text-sm">
          <CalendarPlus className="h-4 w-4" />
          Book OP Token
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Stats Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Upcoming Visits"
            value={upcomingAppointments.length}
            helper={upcomingAppointments[0] ? `Next token: ${upcomingAppointments[0].token_number}` : 'No upcoming OP'}
            icon={<CalendarPlus className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Medical Records"
            value={myRecords.length}
            helper="Visits, labs & imaging"
            icon={<FileText className="h-5 w-5" />}
            accent="navy"
          />
          <StatCard
            label="Prescriptions"
            value={myPrescriptions.length}
            helper="Digital Rx history"
            icon={<HeartPulse className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            label="Today's Doses"
            value={`${takenCount}/${todayDoses.length}`}
            helper="Marked taken today"
            icon={<Pill className="h-5 w-5" />}
            accent="emerald"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 8 Cols */}
          <div className="lg:col-span-8 space-y-6">
            {/* Upcoming Appointments */}
            <div className="hb-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-extrabold text-navy-900">Upcoming Appointments</h2>
                  <p className="text-xs text-slate-500">Your active outpatient tokens and schedules.</p>
                </div>
                <Link to="/book-op" className="text-xs font-bold text-teal-700 hover:underline inline-flex items-center gap-1">
                  Manage <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {upcomingAppointments.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  No upcoming appointments. <Link to="/book-op" className="font-bold text-teal-700 underline">Book an OP token</Link>.
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingAppointments.map((appt) => {
                    const doc = store.doctors.find((d) => d.id === appt.doctor_id);
                    const hosp = store.hospitals.find((h) => h.id === appt.hospital_id);
                    return (
                      <div
                        key={appt.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-navy-900 text-white">
                            <span className="text-[9px] uppercase tracking-wider text-teal-300">Token</span>
                            <span className="text-xs font-extrabold tabular-nums">{appt.token_number}</span>
                          </div>
                          <div>
                            <p className="text-sm font-bold text-navy-900">{doc?.full_name ?? 'Doctor'}</p>
                            <p className="text-xs text-slate-500">{hosp?.name ?? 'Hospital'}</p>
                            <p className="mt-0.5 text-xs font-medium text-teal-700 inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {formatDate(appt.appointment_date)} at {appt.time_slot}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={statusBadgeVariant(appt.queue_status)}>
                            {appt.queue_status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Today's Medicine Schedule */}
            <div className="hb-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-extrabold text-navy-900">Today's Medicine Schedule</h2>
                  <p className="text-xs text-slate-500">Quickly mark doses taken or not taken.</p>
                </div>
                <Link to="/medicines" className="text-xs font-bold text-teal-700 hover:underline inline-flex items-center gap-1">
                  Full Schedule <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {todayDoses.length === 0 ? (
                <p className="text-sm text-slate-500 py-3">
                  No medicine reminders scheduled. <Link to="/medicines" className="font-bold text-teal-700 underline">Add a medicine</Link>.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {todayDoses.map(({ med, time, status }) => (
                    <div
                      key={`${med.id}-${time}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-navy-900">
                          {med.name} <span className="font-normal text-slate-500">({med.dosage})</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {time} • {med.instructions || med.frequency}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDoseStatus(med.id, today, time, 'taken')}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            status === 'taken'
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Taken
                        </button>
                        <button
                          type="button"
                          onClick={() => setDoseStatus(med.id, today, time, 'not_taken')}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            status === 'not_taken'
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-rose-400 hover:text-rose-700'
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Not Taken
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Records & Prescriptions */}
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="hb-card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-extrabold text-navy-900">Recent Medical Records</h3>
                  <Link to="/records" className="text-xs font-bold text-teal-700 hover:underline">View all</Link>
                </div>
                <div className="space-y-2.5">
                  {myRecords.slice(0, 3).map((rec) => (
                    <div key={rec.id} className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <p className="text-xs font-bold text-navy-900">{rec.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{rec.diagnosis}</p>
                      <p className="text-[10px] text-teal-700 font-semibold mt-1">{formatDate(rec.record_date)}</p>
                    </div>
                  ))}
                  {myRecords.length === 0 && <p className="text-xs text-slate-500">No medical records yet.</p>}
                </div>
              </div>

              <div className="hb-card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-extrabold text-navy-900">Prescription History</h3>
                  <Link to="/records" className="text-xs font-bold text-teal-700 hover:underline">View all</Link>
                </div>
                <div className="space-y-2.5">
                  {myPrescriptions.slice(0, 3).map((rx) => (
                    <div key={rx.id} className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <p className="text-xs font-bold text-navy-900">{rx.diagnosis}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {rx.medications.length} medication{rx.medications.length === 1 ? '' : 's'}
                      </p>
                      <p className="text-[10px] text-teal-700 font-semibold mt-1">{formatDate(rx.issued_date)}</p>
                    </div>
                  ))}
                  {myPrescriptions.length === 0 && <p className="text-xs text-slate-500">No prescriptions yet.</p>}
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 Cols */}
          <div className="lg:col-span-4 space-y-6">
            {/* Patient Profile Card */}
            <div className="hb-card p-6">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <Avatar name={currentUser.full_name} size="lg" />
                  <div>
                    <h2 className="text-base font-extrabold text-navy-900">{currentUser.full_name}</h2>
                    <p className="text-xs text-slate-500">{currentUser.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openEdit}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                  aria-label="Edit profile"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-navy-50 p-3">
                  <p className="text-slate-500">Blood Group</p>
                  <p className="font-extrabold text-navy-900 mt-0.5">{currentUser.blood_group || '—'}</p>
                </div>
                <div className="rounded-xl bg-navy-50 p-3">
                  <p className="text-slate-500">Gender</p>
                  <p className="font-extrabold text-navy-900 mt-0.5">{currentUser.gender || '—'}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-600">
                <p><strong>Phone:</strong> {currentUser.phone || 'Not set'}</p>
                <p><strong>DOB:</strong> {formatDate(currentUser.date_of_birth)}</p>
                <p><strong>Emergency:</strong> {currentUser.emergency_contact || 'Not set'}</p>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Allergies</p>
                <div className="flex flex-wrap gap-1.5">
                  {currentUser.allergies.length > 0 ? (
                    currentUser.allergies.map((a) => (
                      <Badge key={a} variant="rose"><AlertCircle className="h-3 w-3" /> {a}</Badge>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">None recorded</span>
                  )}
                </div>
              </div>
            </div>

            {/* AI Assistant Quick Card */}
            <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-teal-800 p-6 text-white shadow-elevated">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                <Bot className="h-6 w-6 text-teal-300" />
              </div>
              <h3 className="mt-4 text-lg font-extrabold">AI Healthcare Assistant</h3>
              <p className="mt-1.5 text-xs text-slate-200 leading-relaxed">
                Ask about medical terminology, general wellness tips, or which specialty to book next.
              </p>
              <Link to="/assistant" className="hb-btn-primary mt-4 w-full bg-white text-navy-900 hover:bg-teal-50 text-xs">
                Open Chat Assistant
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Patient Profile">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="hb-label">Full Name</label>
              <input
                className="hb-input"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Phone</label>
              <input
                className="hb-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Blood Group</label>
              <input
                className="hb-input"
                placeholder="e.g. O+"
                value={form.blood_group}
                onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Gender</label>
              <select
                className="hb-input"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="">Select</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="hb-label">Date of Birth</label>
              <input
                type="date"
                className="hb-input"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Emergency Contact</label>
              <input
                className="hb-input"
                value={form.emergency_contact}
                onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="hb-label">Address</label>
            <input
              className="hb-input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="hb-label">Allergies (comma separated)</label>
              <input
                className="hb-input"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Conditions (comma separated)</label>
              <input
                className="hb-input"
                value={form.chronic_conditions}
                onChange={(e) => setForm({ ...form, chronic_conditions: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditOpen(false)} className="hb-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="hb-btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
