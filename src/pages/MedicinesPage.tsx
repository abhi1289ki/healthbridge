import React, { useMemo, useState } from 'react';
import { Pill, Plus, CheckCircle2, XCircle, Trash2, Clock, Calendar } from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { Badge, EmptyState, Modal } from '../components/ui';
import { doseLogKey, formatDate, offsetDateISO, todayISO } from '../lib/utils';

export const MedicinesPage: React.FC = () => {
  const { store, currentUser, addMedicine, deleteMedicine, setDoseStatus, notify } = useHealthBridge();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    dosage: '',
    frequency: 'Once daily',
    start_date: todayISO(),
    end_date: offsetDateISO(14),
    reminder_times: '08:30 AM',
    instructions: '',
  });

  const myMedicines = useMemo(
    () => store.medicines.filter((m) => m.patient_id === currentUser?.id),
    [store.medicines, currentUser?.id]
  );

  const dailySlots = useMemo(() => {
    return myMedicines
      .filter((m) => selectedDate >= m.start_date && selectedDate <= m.end_date)
      .flatMap((m) =>
        m.reminder_times.map((time) => ({
          med: m,
          time,
          status: m.dose_logs[doseLogKey(selectedDate, time)],
        }))
      );
  }, [myMedicines, selectedDate]);

  const takenCount = dailySlots.filter((s) => s.status === 'taken').length;
  const adherence = dailySlots.length > 0 ? Math.round((takenCount / dailySlots.length) * 100) : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.dosage.trim()) {
      notify('Please enter medicine name and dosage.', 'error');
      return;
    }
    if (form.end_date < form.start_date) {
      notify('End date must be on or after start date.', 'error');
      return;
    }
    const times = form.reminder_times
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (times.length === 0) {
      notify('Add at least one reminder time (e.g. 08:30 AM).', 'error');
      return;
    }
    await addMedicine({
      name: form.name.trim(),
      dosage: form.dosage.trim(),
      frequency: form.frequency,
      start_date: form.start_date,
      end_date: form.end_date,
      reminder_times: times,
      instructions: form.instructions.trim(),
      prescription_id: null,
    });
    setForm({
      name: '',
      dosage: '',
      frequency: 'Once daily',
      start_date: todayISO(),
      end_date: offsetDateISO(14),
      reminder_times: '08:30 AM',
      instructions: '',
    });
    setModalOpen(false);
  };

  return (
    <DashboardLayout
      title="Medicine Management"
      subtitle="Track dosages, reminder timings, course dates, and daily taken / not-taken logs."
      headerAction={
        <button type="button" onClick={() => setModalOpen(true)} className="hb-btn-primary py-2 text-xs sm:text-sm">
          <Plus className="h-4 w-4" />
          Add Medicine
        </button>
      }
    >
      <div className="space-y-6">
        {/* Adherence Card */}
        <div className="hb-card p-6 grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Daily Adherence Progress
              </p>
              <span className="text-sm font-extrabold text-navy-900 tabular-nums">
                {takenCount} of {dailySlots.length} taken ({adherence}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${adherence}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Demo reminder tracker — always follow your licensed physician's actual prescription instructions.
            </p>
          </div>
          <div className="md:col-span-4">
            <label className="hb-label" htmlFor="med-date">Viewing Schedule Date</label>
            <input
              id="med-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="hb-input"
            />
          </div>
        </div>

        {/* Daily Checklist */}
        <div className="hb-card p-6">
          <h2 className="text-base font-extrabold text-navy-900 mb-4">
            Reminder Checklist — {formatDate(selectedDate)}
          </h2>
          {dailySlots.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-6 w-6" />}
              title="No doses scheduled for this date"
              description="Add a medicine or pick another date within an active course."
            />
          ) : (
            <div className="space-y-3">
              {dailySlots.map(({ med, time, status }) => (
                <div
                  key={`${med.id}-${time}`}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-teal-300 shrink-0">
                      <Pill className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-navy-900">
                        {med.name} <span className="text-teal-700">({med.dosage})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        <strong>{time}</strong> • {med.frequency}
                        {med.instructions ? ` • ${med.instructions}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDoseStatus(med.id, selectedDate, time, 'taken')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        status === 'taken'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-navy-900 hover:border-emerald-400'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => setDoseStatus(med.id, selectedDate, time, 'not_taken')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        status === 'not_taken'
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-slate-200 bg-white text-navy-900 hover:border-rose-400'
                      }`}
                    >
                      <XCircle className="h-4 w-4" />
                      Not Taken
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* All Medicines List */}
        <div>
          <h2 className="text-base font-extrabold text-navy-900 mb-3">All Managed Medicines ({myMedicines.length})</h2>
          {myMedicines.length === 0 ? (
            <EmptyState
              icon={<Pill className="h-6 w-6" />}
              title="Your medicine list is empty"
              description="Click Add Medicine to create your dosage schedule and reminder timings."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {myMedicines.map((med) => (
                <div key={med.id} className="hb-card p-5 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-navy-900">{med.name}</h3>
                      <p className="text-xs font-bold text-teal-700 mt-0.5">{med.dosage} • {med.frequency}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMedicine(med.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Delete ${med.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {med.reminder_times.map((t) => (
                      <Badge key={t} variant="navy">
                        <Clock className="h-3 w-3" /> {t}
                      </Badge>
                    ))}
                  </div>

                  <p className="mt-3 text-xs text-slate-500 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-teal-600" />
                    {formatDate(med.start_date)} → {formatDate(med.end_date)}
                  </p>
                  {med.instructions && (
                    <p className="mt-2 text-xs text-slate-600">{med.instructions}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Medicine Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Medicine Schedule">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="hb-label">Medicine Name</label>
              <input
                required
                className="hb-input"
                placeholder="e.g. Vitamin C (Demo)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Dosage</label>
              <input
                required
                className="hb-input"
                placeholder="e.g. 500 mg / 1 Tablet"
                value={form.dosage}
                onChange={(e) => setForm({ ...form, dosage: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Frequency</label>
              <select
                className="hb-input"
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              >
                <option>Once daily</option>
                <option>Twice daily</option>
                <option>Three times daily</option>
                <option>Once nightly</option>
                <option>As needed</option>
              </select>
            </div>
            <div>
              <label className="hb-label">Reminder Times (comma separated)</label>
              <input
                required
                className="hb-input"
                placeholder="08:30 AM, 08:30 PM"
                value={form.reminder_times}
                onChange={(e) => setForm({ ...form, reminder_times: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">Start Date</label>
              <input
                type="date"
                required
                className="hb-input"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </div>
            <div>
              <label className="hb-label">End Date</label>
              <input
                type="date"
                required
                min={form.start_date}
                className="hb-input"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="hb-label">Instructions</label>
            <input
              className="hb-input"
              placeholder="e.g. Take after breakfast with water"
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="hb-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="hb-btn-primary">
              Save Medicine
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
};
