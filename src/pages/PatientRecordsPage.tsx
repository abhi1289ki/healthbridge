import React, { useMemo, useState } from 'react';
import { FileText, ClipboardList, Printer, Activity, Calendar, Building2, UserCheck } from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { Badge, EmptyState, Modal, statusBadgeVariant } from '../components/ui';
import { Prescription } from '../types';
import { formatDate } from '../lib/utils';

export const PatientRecordsPage: React.FC = () => {
  const { store, currentUser } = useHealthBridge();
  const [tab, setTab] = useState<'records' | 'prescriptions' | 'visits'>('records');
  const [typeFilter, setTypeFilter] = useState('all');
  const [activeRx, setActiveRx] = useState<Prescription | null>(null);

  const records = useMemo(
    () =>
      store.medical_records
        .filter((r) => r.patient_id === currentUser?.id)
        .filter((r) => typeFilter === 'all' || r.record_type === typeFilter)
        .sort((a, b) => b.record_date.localeCompare(a.record_date)),
    [store.medical_records, currentUser?.id, typeFilter]
  );

  const prescriptions = useMemo(
    () =>
      store.prescriptions
        .filter((p) => p.patient_id === currentUser?.id)
        .sort((a, b) => b.issued_date.localeCompare(a.issued_date)),
    [store.prescriptions, currentUser?.id]
  );

  const visits = useMemo(
    () =>
      store.appointments
        .filter((a) => a.patient_id === currentUser?.id)
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date)),
    [store.appointments, currentUser?.id]
  );

  const doctorName = (id?: string | null) =>
    store.doctors.find((d) => d.id === id)?.full_name ?? 'Attending Physician';
  const hospitalName = (id?: string | null) =>
    store.hospitals.find((h) => h.id === id)?.name ?? 'Partner Hospital';

  return (
    <DashboardLayout
      title="Patient Medical Records"
      subtitle="Medical history, diagnosis notes, prescription archive, report references, and visits."
    >
      <div className="space-y-6">
        {/* Summary banner */}
        {currentUser && (
          <div className="hb-card p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-navy-900 to-navy-800 text-white">
            <div>
              <p className="text-xs uppercase tracking-wider text-teal-300 font-bold">Medical History Profile</p>
              <h2 className="text-lg font-extrabold mt-0.5">{currentUser.full_name}</h2>
              <p className="text-xs text-slate-300 mt-1">
                Blood Group: <strong>{currentUser.blood_group || '—'}</strong> • Allergies:{' '}
                <strong>{currentUser.allergies.length ? currentUser.allergies.join(', ') : 'None'}</strong> •
                Conditions:{' '}
                <strong>{currentUser.chronic_conditions.length ? currentUser.chronic_conditions.join(', ') : 'None'}</strong>
              </p>
            </div>
            <Badge variant="teal" className="bg-white/15 text-teal-200 border-white/20">
              Protected by RLS
            </Badge>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {(
              [
                ['records', `Medical Records (${records.length})`, <FileText key="r" className="h-4 w-4" />],
                ['prescriptions', `Prescriptions (${prescriptions.length})`, <ClipboardList key="p" className="h-4 w-4" />],
                ['visits', `Visit History (${visits.length})`, <Calendar key="v" className="h-4 w-4" />],
              ] as const
            ).map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  tab === key ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>

          {tab === 'records' && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="hb-input w-auto py-2 text-xs font-semibold"
              aria-label="Filter record type"
            >
              <option value="all">All Record Types</option>
              <option value="visit">Visit Notes</option>
              <option value="diagnosis">Diagnoses</option>
              <option value="lab_report">Lab Reports</option>
              <option value="imaging">Imaging / ECG</option>
            </select>
          )}
        </div>

        {/* Tab Content */}
        {tab === 'records' && (
          records.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="No medical records in this view"
              description="Records added by authorized doctors during consultations will appear here."
            />
          ) : (
            <div className="space-y-4">
              {records.map((rec) => (
                <div key={rec.id} className="hb-card p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={rec.record_type === 'lab_report' ? 'teal' : rec.record_type === 'imaging' ? 'navy' : 'green'}>
                          {rec.record_type.replace('_', ' ')}
                        </Badge>
                        {rec.report_reference && (
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            Ref: {rec.report_reference}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-extrabold text-navy-900">{rec.title}</h3>
                      <p className="text-sm font-semibold text-teal-700 mt-0.5">Diagnosis: {rec.diagnosis}</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {formatDate(rec.record_date)}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{rec.summary}</p>

                  {Object.keys(rec.vitals).length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {Object.entries(rec.vitals).map(([k, v]) =>
                        v ? (
                          <span
                            key={k}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-navy-900"
                          >
                            <Activity className="h-3 w-3 text-teal-600" />
                            {k.toUpperCase()}: {v}
                          </span>
                        ) : null
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-teal-600" /> {doctorName(rec.doctor_id)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 text-navy-700" /> {hospitalName(rec.hospital_id)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'prescriptions' && (
          prescriptions.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title="No prescriptions yet"
              description="Digital prescriptions issued by doctors appear here for quick reference."
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {prescriptions.map((rx) => (
                <div key={rx.id} className="hb-card p-6 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="teal">Fictional Demo Rx</Badge>
                      <h3 className="mt-2 text-base font-extrabold text-navy-900">{rx.diagnosis}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {doctorName(rx.doctor_id)} • {hospitalName(rx.hospital_id)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {formatDate(rx.issued_date)}
                    </span>
                  </div>
                  <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5">
                    {rx.medications.map((m, idx) => (
                      <div key={idx} className="text-xs border-b last:border-b-0 border-slate-200/70 pb-2 last:pb-0">
                        <p className="font-bold text-navy-900">
                          {m.name} — <span className="text-teal-700">{m.dosage}</span>
                        </p>
                        <p className="text-slate-600">{m.frequency} • {m.duration}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-slate-600 flex-1">
                    <strong>Advice:</strong> {rx.advice}
                  </p>
                  <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500">
                      Follow-up: {formatDate(rx.follow_up_date)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveRx(rx)}
                      className="hb-btn-secondary py-1.5 text-xs"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      View / Print
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'visits' && (
          <div className="hb-card p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Token</th>
                  <th className="py-3 pr-4">Doctor</th>
                  <th className="py-3 pr-4">Hospital</th>
                  <th className="py-3 pr-4">Reason</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visits.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3.5 pr-4 tabular-nums font-medium">{formatDate(v.appointment_date)}</td>
                    <td className="py-3.5 pr-4 font-bold tabular-nums text-navy-900">{v.token_number}</td>
                    <td className="py-3.5 pr-4">{doctorName(v.doctor_id)}</td>
                    <td className="py-3.5 pr-4 text-slate-600">{hospitalName(v.hospital_id)}</td>
                    <td className="py-3.5 pr-4 text-xs text-slate-600 max-w-xs">{v.reason}</td>
                    <td className="py-3.5">
                      <Badge variant={statusBadgeVariant(v.status)}>{v.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Printable Prescription Modal */}
      <Modal
        open={Boolean(activeRx)}
        onClose={() => setActiveRx(null)}
        title="Prescription Summary (Fictional Demo)"
        subtitle={activeRx ? `Issued ${formatDate(activeRx.issued_date)}` : undefined}
      >
        {activeRx && (
          <div className="space-y-4">
            <div className="rounded-xl bg-navy-50 p-4 text-sm">
              <p className="font-bold text-navy-900">{doctorName(activeRx.doctor_id)}</p>
              <p className="text-xs text-slate-600">{hospitalName(activeRx.hospital_id)}</p>
              <p className="mt-2 text-xs text-teal-800 font-semibold">Diagnosis: {activeRx.diagnosis}</p>
            </div>
            <div className="space-y-2.5">
              {activeRx.medications.map((m, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-3.5 text-sm">
                  <p className="font-bold text-navy-900">{idx + 1}. {m.name} ({m.dosage})</p>
                  <p className="text-xs text-slate-600 mt-0.5">{m.frequency} • {m.duration}</p>
                  {m.instructions && <p className="text-xs text-teal-700 mt-1">{m.instructions}</p>}
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <strong>Doctor's Advice:</strong> {activeRx.advice}
            </div>
            <p className="text-[11px] text-amber-700">
              Notice: This is a fictional demonstration record created inside HealthBridge and is not a real medical prescription.
            </p>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="hb-btn-primary py-2 text-xs">
                <Printer className="h-4 w-4" /> Print Copy
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
};
