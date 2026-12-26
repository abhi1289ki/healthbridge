import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope,
  Users,
  Calendar,
  ClipboardPlus,
  CheckCircle2,
  FileText,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { Avatar, Badge, EmptyState, Modal, StatCard, statusBadgeVariant } from '../components/ui';
import { PrescribedMedication } from '../types';
import { formatCurrency, formatDate } from '../lib/utils';

export const DoctorDashboard: React.FC = () => {
  const {
    store,
    currentUser,
    currentDoctor,
    updateDoctor,
    updateAppointmentStatus,
    updateQueueStatus,
    getAuthorizedPatientsForDoctor,
    getHospitalsForDoctor,
    addPrescription,
    notify,
  } = useHealthBridge();

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [rxOpen, setRxOpen] = useState(false);
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxAdvice, setRxAdvice] = useState('');
  const [rxFollowUp, setRxFollowUp] = useState('');
  const [syncToMeds, setSyncToMeds] = useState(true);
  const [medRows, setMedRows] = useState<PrescribedMedication[]>([
    { name: '', dosage: '', frequency: 'Once daily', duration: '14 days', instructions: '' },
  ]);

  const activeDoctor = currentDoctor ?? store.doctors[0];
  const hospital = store.hospitals.find((h) => h.id === activeDoctor?.hospital_id);
  const doctorAffiliations = useMemo(
    () => (activeDoctor ? getHospitalsForDoctor(activeDoctor.id) : []),
    [activeDoctor, getHospitalsForDoctor]
  );

  const myAppointments = useMemo(
    () =>
      store.appointments
        .filter((a) => a.doctor_id === activeDoctor?.id)
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
    [store.appointments, activeDoctor?.id]
  );

  const authorizedPatients = useMemo(
    () => (activeDoctor ? getAuthorizedPatientsForDoctor(activeDoctor.id) : []),
    [activeDoctor, getAuthorizedPatientsForDoctor]
  );

  const activePatient = useMemo(
    () => authorizedPatients.find((p) => p.id === selectedPatientId) ?? authorizedPatients[0] ?? null,
    [authorizedPatients, selectedPatientId]
  );

  const activePatientRecords = useMemo(
    () =>
      activePatient
        ? store.medical_records
            .filter((r) => r.patient_id === activePatient.id)
            .sort((a, b) => b.record_date.localeCompare(a.record_date))
        : [],
    [store.medical_records, activePatient]
  );

  const activePatientRx = useMemo(
    () =>
      activePatient
        ? store.prescriptions
            .filter((p) => p.patient_id === activePatient.id)
            .sort((a, b) => b.issued_date.localeCompare(a.issued_date))
        : [],
    [store.prescriptions, activePatient]
  );

  const activePatientVisits = useMemo(
    () =>
      activePatient
        ? store.appointments
            .filter((a) => a.patient_id === activePatient.id)
            .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date))
        : [],
    [store.appointments, activePatient]
  );

  const openRxModal = (patientId: string) => {
    setSelectedPatientId(patientId);
    setRxDiagnosis('');
    setRxAdvice('');
    setRxFollowUp('');
    setMedRows([{ name: '', dosage: '', frequency: 'Once daily', duration: '14 days', instructions: '' }]);
    setRxOpen(true);
  };

  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient || !activeDoctor) return;
    const validMeds = medRows.filter((m) => m.name.trim() && m.dosage.trim());
    if (!rxDiagnosis.trim() || validMeds.length === 0) {
      notify('Enter a diagnosis and at least one medication with dosage.', 'error');
      return;
    }
    await addPrescription({
      patient_id: activePatient.id,
      doctor_id: activeDoctor.id,
      hospital_id: activeDoctor.hospital_id,
      diagnosis: rxDiagnosis.trim(),
      medications: validMeds,
      advice: rxAdvice.trim(),
      follow_up_date: rxFollowUp || undefined,
      syncToMedicines: syncToMeds,
    });
    setRxOpen(false);
  };

  if (!activeDoctor) {
    return (
      <DashboardLayout title="Doctor Dashboard">
        <EmptyState
          icon={<Stethoscope className="h-6 w-6" />}
          title="No doctor profile linked"
          description="Ask an administrator to link your user profile to a doctor record."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title={activeDoctor.full_name}
      subtitle={`${activeDoctor.specialization} • ${hospital?.name ?? 'Partner Hospital'}`}
      headerAction={
        <button
          type="button"
          onClick={() => updateDoctor(activeDoctor.id, { is_available: !activeDoctor.is_available })}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            activeDoctor.is_available
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {activeDoctor.is_available ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
          {activeDoctor.is_available ? 'Accepting OP Tokens' : 'Paused Availability'}
        </button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Appointments"
            value={myAppointments.length}
            helper="Assigned to you"
            icon={<Calendar className="h-5 w-5" />}
            accent="teal"
          />
          <StatCard
            label="Authorized Patients"
            value={authorizedPatients.length}
            helper="Active appointment access"
            icon={<Users className="h-5 w-5" />}
            accent="navy"
          />
          <StatCard
            label="Consultation Fee"
            value={formatCurrency(activeDoctor.consultation_fee)}
            helper={activeDoctor.qualifications}
            icon={<Stethoscope className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Completed Visits"
            value={myAppointments.filter((a) => a.status === 'completed').length}
            helper="All recorded consultations"
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="amber"
          />
        </div>

        {/* Doctor Profile Summary */}
        <div className="hb-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={activeDoctor.full_name} size="xl" />
            <div>
              <h2 className="text-base font-extrabold text-navy-900">{activeDoctor.full_name}</h2>
              <p className="text-xs font-semibold text-teal-700">
                {activeDoctor.specialization} • {activeDoctor.qualifications}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentUser?.email} • License: {activeDoctor.license_number || 'DEMO-DOC'} •{' '}
                {activeDoctor.experience_years} yrs exp
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {doctorAffiliations.map(({ hospital: h, affiliation }) => (
              <Link
                key={affiliation.id}
                to={`/hospitals/${h.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                {h.name} ({formatCurrency(affiliation.consultation_fee)})
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeDoctor.availability_days.map((day) => (
              <Badge key={day} variant="navy">{day}</Badge>
            ))}
          </div>
        </div>

        {/* Appointment Management */}
        <div className="hb-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-navy-900">Appointment Management</h2>
              <p className="text-xs text-slate-500">Manage tokens, confirm visits, and complete consultations.</p>
            </div>
          </div>

          {myAppointments.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-6 w-6" />}
              title="No appointments assigned"
              description="Patient OP bookings with you will appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-4">Token</th>
                    <th className="py-3 pr-4">Patient</th>
                    <th className="py-3 pr-4">Date &amp; Slot</th>
                    <th className="py-3 pr-4">Reason</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myAppointments.map((appt) => {
                    const patient = store.profiles.find((p) => p.id === appt.patient_id);
                    return (
                      <tr key={appt.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4 font-extrabold text-navy-900 tabular-nums">
                          {appt.token_number}
                        </td>
                        <td className="py-3.5 pr-4 font-semibold text-navy-900">
                          {patient?.full_name ?? 'Patient'}
                        </td>
                        <td className="py-3.5 pr-4 tabular-nums">
                          <p>{formatDate(appt.appointment_date)}</p>
                          <p className="text-xs text-slate-500">{appt.time_slot}</p>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-600 max-w-xs">{appt.reason}</td>
                        <td className="py-3.5 pr-4">
                          <Badge variant={statusBadgeVariant(appt.status)}>{appt.status}</Badge>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap space-x-1.5">
                          {appt.status !== 'completed' && appt.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => updateQueueStatus(appt.id, 'in_consultation')}
                                className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                              >
                                Call In
                              </button>
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(appt.id, 'completed')}
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                Complete
                              </button>
                            </>
                          )}
                          {patient && appt.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => openRxModal(patient.id)}
                              className="rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-navy-800"
                            >
                              + Demo Rx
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

        {/* Authorized Patient Records */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 hb-card p-5">
            <h2 className="text-sm font-extrabold text-navy-900 mb-1">Authorized Patients</h2>
            <p className="text-[11px] text-slate-500 mb-3">
              RLS-enforced: only patients with an active appointment with you appear here.
            </p>
            <div className="space-y-2">
              {authorizedPatients.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPatientId(p.id)}
                  className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                    activePatient?.id === p.id
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Avatar name={p.full_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-navy-900">{p.full_name}</p>
                    <p className="text-[11px] text-slate-500">
                      Blood: {p.blood_group || '—'} • {p.gender || '—'}
                    </p>
                  </div>
                </button>
              ))}
              {authorizedPatients.length === 0 && (
                <p className="text-xs text-slate-500 py-3">No authorized patients yet.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 hb-card p-6">
            {!activePatient ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="Select an authorized patient"
                description="Choose a patient on the left to view their records, prescriptions, and visit history."
              />
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-navy-900">{activePatient.full_name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Allergies:{' '}
                      <strong className="text-rose-700">
                        {activePatient.allergies.length ? activePatient.allergies.join(', ') : 'None'}
                      </strong>{' '}
                      • Conditions:{' '}
                      <strong>
                        {activePatient.chronic_conditions.length
                          ? activePatient.chronic_conditions.join(', ')
                          : 'None'}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openRxModal(activePatient.id)}
                    className="hb-btn-primary py-2 text-xs"
                  >
                    <ClipboardPlus className="h-4 w-4" />
                    Add Demo Prescription
                  </button>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Medical Records ({activePatientRecords.length})
                  </h3>
                  <div className="space-y-2.5">
                    {activePatientRecords.map((rec) => (
                      <div key={rec.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-navy-900">{rec.title}</span>
                          <span className="text-[11px] text-slate-500 tabular-nums">{formatDate(rec.record_date)}</span>
                        </div>
                        <p className="text-xs font-semibold text-teal-700 mt-0.5">{rec.diagnosis}</p>
                        <p className="text-xs text-slate-600 mt-1">{rec.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Prescriptions ({activePatientRx.length})
                  </h3>
                  <div className="space-y-2">
                    {activePatientRx.map((rx) => (
                      <div key={rx.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                        <div className="flex justify-between gap-2 font-bold text-navy-900">
                          <span>{rx.diagnosis}</span>
                          <span className="text-slate-500">{formatDate(rx.issued_date)}</span>
                        </div>
                        <p className="text-slate-600 mt-1">
                          {rx.medications.map((m) => `${m.name} (${m.dosage})`).join(' • ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Visit History ({activePatientVisits.length})
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {activePatientVisits.map((v) => (
                      <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                        <span className="font-semibold text-navy-900 tabular-nums">
                          {formatDate(v.appointment_date)} • Token {v.token_number}
                        </span>
                        <span className="text-slate-600 truncate max-w-xs">{v.reason}</span>
                        <Badge variant={statusBadgeVariant(v.status)}>{v.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Demo Prescription Modal */}
      <Modal
        open={rxOpen}
        onClose={() => setRxOpen(false)}
        title="Add Demo Prescription"
        subtitle={activePatient ? `For ${activePatient.full_name} (Fictional Demo Record)` : undefined}
      >
        <form onSubmit={handleAddPrescription} className="space-y-4">
          <div>
            <label className="hb-label">Assessment / Diagnosis (Demo)</label>
            <input
              required
              className="hb-input"
              placeholder="e.g. Seasonal allergic rhinitis (fictional)"
              value={rxDiagnosis}
              onChange={(e) => setRxDiagnosis(e.target.value)}
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="hb-label mb-0">Demo Medications</label>
              <button
                type="button"
                onClick={() =>
                  setMedRows((prev) => [
                    ...prev,
                    { name: '', dosage: '', frequency: 'Once daily', duration: '7 days', instructions: '' },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Medication
              </button>
            </div>
            {medRows.map((row, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <input
                  required
                  className="hb-input sm:col-span-4 py-2 text-xs"
                  placeholder="Medicine name"
                  value={row.name}
                  onChange={(e) =>
                    setMedRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                    )
                  }
                />
                <input
                  required
                  className="hb-input sm:col-span-2 py-2 text-xs"
                  placeholder="Dosage"
                  value={row.dosage}
                  onChange={(e) =>
                    setMedRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, dosage: e.target.value } : r))
                    )
                  }
                />
                <input
                  className="hb-input sm:col-span-3 py-2 text-xs"
                  placeholder="Frequency"
                  value={row.frequency}
                  onChange={(e) =>
                    setMedRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, frequency: e.target.value } : r))
                    )
                  }
                />
                <div className="sm:col-span-3 flex gap-1.5">
                  <input
                    className="hb-input py-2 text-xs"
                    placeholder="Duration"
                    value={row.duration}
                    onChange={(e) =>
                      setMedRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, duration: e.target.value } : r))
                      )
                    }
                  />
                  {medRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMedRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-2 text-rose-600 hover:bg-rose-100"
                      aria-label="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="hb-label">Follow-up Date</label>
              <input
                type="date"
                className="hb-input"
                value={rxFollowUp}
                onChange={(e) => setRxFollowUp(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-navy-900 mt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToMeds}
                onChange={(e) => setSyncToMeds(e.target.checked)}
                className="accent-teal-600 h-4 w-4"
              />
              Add to patient's medicine tracker
            </label>
          </div>

          <div>
            <label className="hb-label">Care Advice</label>
            <textarea
              rows={2}
              className="hb-input"
              placeholder="Rest, hydration, follow-up instructions…"
              value={rxAdvice}
              onChange={(e) => setRxAdvice(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRxOpen(false)} className="hb-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="hb-btn-primary">
              Save Demo Prescription
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
