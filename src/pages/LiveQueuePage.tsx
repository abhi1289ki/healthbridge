import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  UserCheck,
  UserMinus,
  Users,
  AlertTriangle,
  ShieldCheck,
  XCircle,
  ClipboardList,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { DashboardLayout } from '../components/DashboardLayout';
import { PublicLayout } from '../components/PublicLayout';
import { Badge, StatCard } from '../components/ui';
import {
  calculateQueueMetrics,
  createInitialDemoQueueState,
  formatToken,
  OpQueueEntry,
  OpQueueState,
  OpQueueStatus,
  QUEUE_STORAGE_KEY,
  statusBadgeVariant,
  statusLabel,
} from '../lib/opQueue';
import { generateId } from '../lib/utils';

function loadQueue(): OpQueueState {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return createInitialDemoQueueState();
    return JSON.parse(raw) as OpQueueState;
  } catch {
    return createInitialDemoQueueState();
  }
}

export const LiveQueuePage: React.FC = () => {
  const { currentUser, notify } = useHealthBridge();
  const [roleView, setRoleView] = useState<'patient' | 'doctor' | 'receptionist'>('patient');
  const [state, setState] = useState<OpQueueState>(() => loadQueue());
  const [walkInName, setWalkInName] = useState('');
  const [delayInput, setDelayInput] = useState(15);
  const [nowTick, setNowTick] = useState(Date.now());

  // Persist & broadcast changes across tabs
  const commit = useCallback((updater: (prev: OpQueueState) => OpQueueState) => {
    setState((prev) => {
      const next = updater(prev);
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Real-time cross-tab sync + 15-second ETA ticker
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === QUEUE_STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue));
        } catch {
          // ignore malformed event
        }
      }
    };
    window.addEventListener('storage', onStorage);
    const timer = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
    };
  }, []);

  const myEntry = useMemo(
    () => state.entries.find((e) => e.is_current_patient) ?? state.entries[state.entries.length - 1] ?? null,
    [state.entries]
  );

  const metrics = useMemo(
    () => calculateQueueMetrics(state, myEntry?.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, myEntry?.id, nowTick]
  );

  const pushNotif = (prev: OpQueueState, message: string, type: 'info' | 'warning' | 'success' | 'urgent' = 'info') => [
    {
      id: generateId('qn'),
      message,
      type,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
    ...prev.notifications.slice(0, 14),
  ];

  const pushAudit = (prev: OpQueueState, actor: string, action: string, details: string) => [
    {
      id: generateId('ql'),
      actor,
      action,
      details,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
    ...prev.audit_logs.slice(0, 29),
  ];

  const notifyPatientTurn = (nextState: OpQueueState): OpQueueState => {
    const target = nextState.entries.find((e) => e.is_current_patient);
    if (!target) return nextState;
    const m = calculateQueueMetrics(nextState, target.id);
    if (target.status === 'called' || target.status === 'in_consultation') {
      return {
        ...nextState,
        notifications: pushNotif(nextState, 'Please be ready! Your consultation is starting now.', 'urgent'),
      };
    }
    if (m.patientsAhead === 1 || m.patientsAhead === 2) {
      return {
        ...nextState,
        notifications: pushNotif(
          nextState,
          `Your token is approaching. Only ${m.patientsAhead} patient${m.patientsAhead === 1 ? '' : 's'} ahead of you.`,
          'warning'
        ),
      };
    }
    return nextState;
  };

  // Patient Check-In (prevents duplicate check-ins)
  const handlePatientCheckIn = (entryId: string) => {
    const target = state.entries.find((e) => e.id === entryId);
    if (!target) return;
    if (target.checked_in_at) {
      notify('You have already checked in.', 'info');
      return;
    }
    commit((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id === entryId ? { ...e, status: 'waiting', checked_in_at: new Date().toISOString() } : e
      ),
      notifications: pushNotif(prev, `Check-in successful for ${formatToken(target.token_number)}. You are now waiting.`, 'success'),
      audit_logs: pushAudit(prev, target.patient_name, 'Checked In', `${formatToken(target.token_number)} checked in`),
    }));
    notify('Check-in successful!');
  };

  // Doctor: Call Next Patient
  const handleCallNext = () => {
    if (state.session.is_paused) {
      notify('Queue is paused. Resume the queue first.', 'error');
      return;
    }
    const next = metrics.nextWaiting;
    if (!next) {
      notify('No waiting patients in the queue.', 'info');
      return;
    }
    commit((prev) => {
      const updated: OpQueueState = {
        ...prev,
        entries: prev.entries.map((e) =>
          e.id === next.id ? { ...e, status: 'called', called_at: new Date().toISOString() } : e
        ),
        audit_logs: pushAudit(prev, 'Doctor', 'Called Next', `Called ${formatToken(next.token_number)} (${next.patient_name})`),
      };
      return notifyPatientTurn(updated);
    });
    notify(`Called ${formatToken(next.token_number)}.`);
  };

  // Doctor: Start Consultation
  const handleStartConsultation = (entry: OpQueueEntry) => {
    commit((prev) => {
      const updated: OpQueueState = {
        ...prev,
        entries: prev.entries.map((e) =>
          e.id === entry.id
            ? { ...e, status: 'in_consultation', consultation_started_at: new Date().toISOString() }
            : e
        ),
        audit_logs: pushAudit(prev, 'Doctor', 'Started Consultation', `Started ${formatToken(entry.token_number)}`),
      };
      return notifyPatientTurn(updated);
    });
    notify(`Consultation started for ${formatToken(entry.token_number)}.`);
  };

  // Doctor: Complete Consultation (updates average consultation duration)
  const handleCompleteConsultation = (entry: OpQueueEntry) => {
    commit((prev) => {
      let nextAvg = prev.session.avg_consultation_minutes;
      if (entry.consultation_started_at) {
        const dur = Math.max(
          2,
          Math.round((Date.now() - new Date(entry.consultation_started_at).getTime()) / 60000)
        );
        nextAvg = Math.round((prev.session.avg_consultation_minutes * 0.7) + (dur * 0.3));
      }
      const updated: OpQueueState = {
        ...prev,
        session: { ...prev.session, avg_consultation_minutes: nextAvg },
        entries: prev.entries.map((e) =>
          e.id === entry.id
            ? { ...e, status: 'completed', consultation_completed_at: new Date().toISOString() }
            : e
        ),
        notifications: pushNotif(
          prev,
          `${formatToken(entry.token_number)} completed. Queue positions and estimated times updated.`,
          'success'
        ),
        audit_logs: pushAudit(prev, 'Doctor', 'Completed Consultation', `Completed ${formatToken(entry.token_number)}`),
      };
      return notifyPatientTurn(updated);
    });
    notify(`Completed ${formatToken(entry.token_number)}.`);
  };

  const handleStatusChange = (entry: OpQueueEntry, nextStatus: OpQueueStatus, actor = 'Doctor') => {
    commit((prev) => {
      const updated: OpQueueState = {
        ...prev,
        entries: prev.entries.map((e) => (e.id === entry.id ? { ...e, status: nextStatus } : e)),
        audit_logs: pushAudit(prev, actor, `Marked ${statusLabel(nextStatus)}`, `${formatToken(entry.token_number)} (${entry.patient_name})`),
      };
      return notifyPatientTurn(updated);
    });
    notify(`${formatToken(entry.token_number)} marked as ${statusLabel(nextStatus)}.`, 'info');
  };

  const handleTogglePause = () => {
    commit((prev) => ({
      ...prev,
      session: { ...prev.session, is_paused: !prev.session.is_paused },
      notifications: pushNotif(
        prev,
        prev.session.is_paused ? 'Doctor resumed the OP queue.' : 'OP queue is temporarily paused.',
        'warning'
      ),
      audit_logs: pushAudit(
        prev,
        'Doctor',
        prev.session.is_paused ? 'Resumed Queue' : 'Paused Queue',
        'Updated queue active state'
      ),
    }));
  };

  const handleReportDelay = () => {
    const mins = Math.max(0, Number(delayInput) || 0);
    commit((prev) => ({
      ...prev,
      session: { ...prev.session, delay_minutes: mins },
      notifications: pushNotif(
        prev,
        mins > 0
          ? `Your doctor is running approximately ${mins} minutes late.`
          : 'Doctor delay cleared. Estimates updated.',
        mins > 0 ? 'warning' : 'success'
      ),
      audit_logs: pushAudit(prev, 'Doctor', 'Delay Reported', `Set delay to ${mins} minutes`),
    }));
    notify(`Doctor delay updated to ${mins} min.`);
  };

  const handleRegisterWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    const name = walkInName.trim();
    if (!name) return;
    commit((prev) => {
      const nextToken = prev.session.last_token_number + 1;
      const entry: OpQueueEntry = {
        id: generateId('qe'),
        session_id: prev.session.id,
        patient_name: `${name} (Walk-in)`,
        token_number: nextToken,
        priority_level: 'normal',
        status: 'waiting',
        is_walk_in: true,
        checked_in_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      return {
        ...prev,
        session: { ...prev.session, last_token_number: nextToken },
        entries: [...prev.entries, entry],
        audit_logs: pushAudit(prev, 'Receptionist', 'Walk-in Added', `Issued ${formatToken(nextToken)} to ${name}`),
      };
    });
    setWalkInName('');
    notify('Walk-in patient added to queue.');
  };

  const handlePriorityToggle = (entry: OpQueueEntry) => {
    const nextPriority = entry.priority_level === 'normal' ? 'priority' : 'normal';
    commit((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id === entry.id ? { ...e, priority_level: nextPriority, priority_reason: 'Authorized staff assessment' } : e
      ),
      audit_logs: pushAudit(
        prev,
        'Hospital Staff',
        'Priority Changed',
        `${formatToken(entry.token_number)} set to ${nextPriority}`
      ),
    }));
    notify(`${formatToken(entry.token_number)} updated to ${nextPriority}.`, 'info');
  };

  const resetDemoQueue = () => {
    const fresh = createInitialDemoQueueState();
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(fresh));
    setState(fresh);
    notify('Demo OP queue reset.', 'info');
  };

  const totalTokens = state.entries.length || 1;
  const progressPct = Math.min(
    100,
    Math.round(((totalTokens - metrics.patientsAhead) / totalTokens) * 100)
  );

  const content = (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="hb-card p-5 sm:p-6 bg-gradient-to-r from-[#1259C3] to-[#2878E5] text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <Badge variant="teal" className="bg-white/20 text-white border-white/30 mb-2">
            Real-Time OP Queue • Clearly Labelled Demo Sandbox
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Live OP Queue Management</h1>
          <p className="mt-1 text-sm text-blue-50">
            {state.session.hospital_name} • {state.session.doctor_name} • {state.session.department} • {state.session.session_name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {state.session.is_paused && (
            <Badge variant="amber" className="bg-amber-400 text-amber-950 border-amber-300">
              Queue Paused
            </Badge>
          )}
          <button
            type="button"
            onClick={resetDemoQueue}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Test Queue
          </button>
        </div>
      </div>

      {/* Role View Switcher */}
      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            ['patient', 'Patient Live Queue', <Activity key="p" className="h-4 w-4" />],
            ['doctor', 'Doctor Queue Control', <UserCheck key="d" className="h-4 w-4" />],
            ['receptionist', 'Receptionist / Admin', <ClipboardList key="r" className="h-4 w-4" />],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setRoleView(key)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              roleView === key ? 'bg-[#1259C3] text-white shadow-sm' : 'text-slate-600 hover:text-[#17324D]'
            }`}
          >
            {icon} {label}
          </button>
        ))}
      </div>

      {/* PATIENT LIVE QUEUE VIEW */}
      {roleView === 'patient' && myEntry && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <div className="hb-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1259C3]">Your OP Appointment</p>
                  <h2 className="mt-1 text-3xl sm:text-4xl font-extrabold text-[#17324D] tabular-nums">
                    {formatToken(myEntry.token_number)}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">{myEntry.patient_name} • {state.session.session_date}</p>
                </div>
                <Badge variant={statusBadgeVariant(myEntry.status)} className="text-sm px-3.5 py-1">
                  {statusLabel(myEntry.status)}
                </Badge>
              </div>

              <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
                <div className="rounded-xl bg-[#EAF3FF] p-4">
                  <p className="text-[11px] font-bold uppercase text-[#1259C3]">Now Serving</p>
                  <p className="text-xl font-extrabold text-[#17324D] mt-1 tabular-nums">
                    {metrics.currentConsult ? formatToken(metrics.currentConsult.token_number) : 'Idle'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Patients Ahead</p>
                  <p className="text-xl font-extrabold text-[#17324D] mt-1 tabular-nums">{metrics.patientsAhead}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Estimated Wait</p>
                  <p className="text-xl font-extrabold text-[#1259C3] mt-1 tabular-nums">
                    {metrics.estimatedWaitMinutes} min
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Est. Time</p>
                  <p className="text-xl font-extrabold text-[#17324D] mt-1 tabular-nums">
                    {metrics.estimatedTimeLabel}
                  </p>
                </div>
              </div>

              {state.session.delay_minutes > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  Doctor is running approximately {state.session.delay_minutes} minutes late. Estimates include this delay.
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1.5">
                  <span>Queue Progress</span>
                  <span>{progressPct}% closer to your turn</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2878E5] to-[#1259C3] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  * Waiting time is an <strong>estimate</strong> based on average consultation duration ({state.session.avg_consultation_minutes} min) and current queue status — not an exact guarantee.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {!myEntry.checked_in_at && myEntry.status === 'booked' ? (
                  <button
                    type="button"
                    onClick={() => handlePatientCheckIn(myEntry.id)}
                    className="hb-btn-primary px-6 py-3"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    I Have Arrived — Check In
                  </button>
                ) : (
                  <Badge variant="green" className="py-1.5 px-3">
                    Checked in {myEntry.checked_in_at ? new Date(myEntry.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Live Notifications */}
          <div className="lg:col-span-4 hb-card p-5 space-y-3 h-fit">
            <h3 className="text-sm font-extrabold text-[#17324D] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#1259C3]" /> Live Queue Notifications
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {state.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3 text-xs ${
                    n.type === 'urgent'
                      ? 'border-rose-200 bg-rose-50 text-rose-900 font-semibold'
                      : n.type === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <p>{n.message}</p>
                  <p className="mt-1 text-[10px] opacity-70">{n.timestamp}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DOCTOR QUEUE CONTROL VIEW */}
      {roleView === 'doctor' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Waiting Patients" value={metrics.waitingCount} icon={<Users className="h-5 w-5" />} accent="teal" />
            <StatCard label="Completed" value={metrics.completedCount} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
            <StatCard label="Skipped / Absent" value={metrics.skippedCount + metrics.absentCount} icon={<UserMinus className="h-5 w-5" />} accent="amber" />
            <StatCard label="Avg Duration" value={`${state.session.avg_consultation_minutes} min`} icon={<Clock className="h-5 w-5" />} accent="navy" />
          </div>

          <div className="hb-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleCallNext} className="hb-btn-primary">
                  <Play className="h-4 w-4" /> Call Next Patient
                </button>
                <button type="button" onClick={handleTogglePause} className="hb-btn-secondary">
                  {state.session.is_paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  {state.session.is_paused ? 'Resume Queue' : 'Pause Queue'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={delayInput}
                  onChange={(e) => setDelayInput(Number(e.target.value))}
                  className="hb-input w-20 py-2 text-xs"
                  aria-label="Delay minutes"
                />
                <button type="button" onClick={handleReportDelay} className="hb-btn-navy py-2 text-xs">
                  Report Delay (min)
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {state.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 min-w-[78px] items-center justify-center rounded-xl bg-[#1259C3] px-2 text-xs font-extrabold text-white tabular-nums">
                      {formatToken(entry.token_number)}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#17324D]">
                        {entry.patient_name}{' '}
                        {entry.priority_level !== 'normal' && (
                          <Badge variant="rose" className="ml-1">{entry.priority_level}</Badge>
                        )}
                      </p>
                      <Badge variant={statusBadgeVariant(entry.status)}>{statusLabel(entry.status)}</Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(entry.status === 'called' || entry.status === 'waiting' || entry.status === 'checked_in') && (
                      <button
                        type="button"
                        onClick={() => handleStartConsultation(entry)}
                        className="rounded-lg bg-[#1259C3] px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Start
                      </button>
                    )}
                    {entry.status === 'in_consultation' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteConsultation(entry)}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Complete
                      </button>
                    )}
                    {entry.status !== 'completed' && entry.status !== 'cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(entry, 'skipped')}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900"
                        >
                          <SkipForward className="h-3 w-3" /> Skip
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(entry, 'absent')}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Absent
                        </button>
                      </>
                    )}
                    {(entry.status === 'skipped' || entry.status === 'absent') && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(entry, 'waiting')}
                        className="rounded-lg border border-[#1259C3] bg-[#EAF3FF] px-2.5 py-1.5 text-xs font-semibold text-[#1259C3]"
                      >
                        Recall
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* RECEPTIONIST / HOSPITAL ADMIN VIEW */}
      {roleView === 'receptionist' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-5">
            <form onSubmit={handleRegisterWalkIn} className="hb-card p-5 flex flex-col sm:flex-row gap-2.5 items-end">
              <div className="flex-1 w-full">
                <label className="hb-label" htmlFor="walkin-name">Register Walk-in Patient</label>
                <input
                  id="walkin-name"
                  className="hb-input"
                  placeholder="Enter patient name to issue next OP token…"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                />
              </div>
              <button type="submit" className="hb-btn-primary py-2.5 px-5 whitespace-nowrap">
                <Plus className="h-4 w-4" /> Add to Queue
              </button>
            </form>

            <div className="hb-card p-5 space-y-2.5">
              <h3 className="text-sm font-extrabold text-[#17324D] mb-2">All Queue Entries</h3>
              {state.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-extrabold text-[#1259C3] mr-2 tabular-nums">
                      {formatToken(entry.token_number)}
                    </span>
                    <span className="font-bold text-[#17324D]">{entry.patient_name}</span>
                    <span className="ml-2">
                      <Badge variant={statusBadgeVariant(entry.status)}>{statusLabel(entry.status)}</Badge>
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    {!entry.checked_in_at && entry.status === 'booked' && (
                      <button
                        type="button"
                        onClick={() => handlePatientCheckIn(entry.id)}
                        className="rounded-lg border border-[#1259C3] bg-[#EAF3FF] px-2.5 py-1 font-semibold text-[#1259C3]"
                      >
                        Check In
                      </button>
                    )}
                    {entry.status !== 'completed' && entry.status !== 'cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePriorityToggle(entry)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-[#17324D]"
                        >
                          {entry.priority_level === 'normal' ? 'Set Priority' : 'Set Normal'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(entry, 'cancelled', 'Receptionist')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700"
                        >
                          <XCircle className="h-3 w-3" /> Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 hb-card p-5 space-y-3 h-fit">
            <h3 className="text-sm font-extrabold text-[#17324D] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1259C3]" /> Queue Audit Log
            </h3>
            <p className="text-[11px] text-slate-500">
              Receptionists cannot view confidential medical records unless separately authorized.
            </p>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {state.audit_logs.map((log) => (
                <div key={log.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px]">
                  <p className="font-bold text-[#17324D]">{log.action} — {log.actor}</p>
                  <p className="text-slate-600">{log.details}</p>
                  <p className="text-slate-400 mt-0.5">{log.timestamp}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (currentUser) {
    return (
      <DashboardLayout title="Live OP Queue" subtitle="Real-time token tracking, wait estimates & queue controls.">
        {content}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{content}</div>
    </PublicLayout>
  );
};
