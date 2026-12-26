// Dynamic Live OP Queue Engine & Waiting Time Estimator.
// Syncs live via `localStorage` + cross-tab `storage` events in local mode,
// and uses Supabase Realtime when configured in `.env`.

export type OpQueueStatus =
  | 'booked'
  | 'checked_in'
  | 'waiting'
  | 'called'
  | 'in_consultation'
  | 'completed'
  | 'skipped'
  | 'absent'
  | 'cancelled';

export interface OpQueueSession {
  id: string;
  hospital_name: string;
  doctor_name: string;
  department: string;
  session_date: string;
  session_name: string;
  avg_consultation_minutes: number;
  delay_minutes: number;
  is_paused: boolean;
  last_token_number: number;
}

export interface OpQueueEntry {
  id: string;
  session_id: string;
  patient_name: string;
  is_current_patient?: boolean;
  token_number: number;
  priority_level: 'normal' | 'priority' | 'emergency';
  priority_reason?: string;
  status: OpQueueStatus;
  is_walk_in: boolean;
  checked_in_at?: string;
  called_at?: string;
  consultation_started_at?: string;
  consultation_completed_at?: string;
  created_at: string;
}

export interface QueueNotification {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'urgent';
  timestamp: string;
}

export interface QueueAuditLog {
  id: string;
  actor: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface OpQueueState {
  session: OpQueueSession;
  entries: OpQueueEntry[];
  notifications: QueueNotification[];
  audit_logs: QueueAuditLog[];
}

export const QUEUE_STORAGE_KEY = 'healthbridge_live_op_queue_v1';

export const ACTIVE_WAITING_STATUSES: OpQueueStatus[] = ['booked', 'checked_in', 'waiting', 'called'];

export function formatToken(num: number): string {
  return `Token ${String(num).padStart(2, '0')}`;
}

export function statusLabel(status: OpQueueStatus): string {
  const map: Record<OpQueueStatus, string> = {
    booked: 'Booked',
    checked_in: 'Checked In',
    waiting: 'Waiting',
    called: 'Called',
    in_consultation: 'In Consultation',
    completed: 'Completed',
    skipped: 'Skipped',
    absent: 'Absent',
    cancelled: 'Cancelled',
  };
  return map[status];
}

export function statusBadgeVariant(
  status: OpQueueStatus
): 'teal' | 'navy' | 'green' | 'amber' | 'rose' | 'slate' {
  switch (status) {
    case 'in_consultation':
    case 'called':
      return 'teal';
    case 'completed':
      return 'green';
    case 'checked_in':
    case 'waiting':
      return 'navy';
    case 'booked':
      return 'slate';
    case 'skipped':
    case 'absent':
      return 'amber';
    case 'cancelled':
      return 'rose';
  }
}

// Validated status transition guard
export function canTransition(from: OpQueueStatus, to: OpQueueStatus): boolean {
  if (from === to) return false;
  if (from === 'completed' || from === 'cancelled') return false;
  return true;
}

// Dynamic waiting time estimation:
// Estimated Wait = (patientsAhead * avgDuration) + remainingCurrentConsult + delayMinutes
export function calculateQueueMetrics(state: OpQueueState, targetEntryId?: string) {
  const { session, entries } = state;
  const activeOrdered = [...entries]
    .filter((e) => ACTIVE_WAITING_STATUSES.includes(e.status))
    .sort((a, b) => {
      const rank = { emergency: 0, priority: 1, normal: 2 };
      if (rank[a.priority_level] !== rank[b.priority_level]) {
        return rank[a.priority_level] - rank[b.priority_level];
      }
      return a.token_number - b.token_number;
    });

  const currentConsult = entries.find((e) => e.status === 'in_consultation') ?? null;
  const nextWaiting = activeOrdered[0] ?? null;

  let remainingCurrentMin = 0;
  if (currentConsult && currentConsult.consultation_started_at) {
    const elapsedMin = Math.floor(
      (Date.now() - new Date(currentConsult.consultation_started_at).getTime()) / 60000
    );
    remainingCurrentMin = Math.max(0, session.avg_consultation_minutes - elapsedMin);
  }

  const target = targetEntryId ? entries.find((e) => e.id === targetEntryId) ?? null : null;
  let patientsAhead = 0;
  let estimatedWaitMinutes = 0;
  let estimatedTimeLabel = '—';

  if (target) {
    if (target.status === 'in_consultation' || target.status === 'called') {
      patientsAhead = 0;
      estimatedWaitMinutes = 0;
      estimatedTimeLabel = 'Now';
    } else if (ACTIVE_WAITING_STATUSES.includes(target.status)) {
      const idx = activeOrdered.findIndex((e) => e.id === target.id);
      patientsAhead = idx > 0 ? idx : 0;
      estimatedWaitMinutes =
        patientsAhead * session.avg_consultation_minutes +
        remainingCurrentMin +
        session.delay_minutes;
      const eta = new Date(Date.now() + estimatedWaitMinutes * 60000);
      estimatedTimeLabel = eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  }

  const completedCount = entries.filter((e) => e.status === 'completed').length;
  const skippedCount = entries.filter((e) => e.status === 'skipped').length;
  const absentCount = entries.filter((e) => e.status === 'absent').length;
  const waitingCount = activeOrdered.length;

  return {
    currentConsult,
    nextWaiting,
    activeOrdered,
    patientsAhead,
    estimatedWaitMinutes,
    estimatedTimeLabel,
    remainingCurrentMin,
    completedCount,
    skippedCount,
    absentCount,
    waitingCount,
  };
}

export function createInitialDemoQueueState(): OpQueueState {
  const today = new Date().toISOString().split('T')[0];
  const nowIso = new Date().toISOString();
  const fourMinAgo = new Date(Date.now() - 4 * 60000).toISOString();

  return {
    session: {
      id: 'demo-session-1',
      hospital_name: 'Demo Queue Hospital (Test Sandbox)',
      doctor_name: 'Demo Attending Physician',
      department: 'General Medicine',
      session_date: today,
      session_name: 'Morning OP Session',
      avg_consultation_minutes: 10,
      delay_minutes: 0,
      is_paused: false,
      last_token_number: 6,
    },
    entries: [
      {
        id: 'qe-1',
        session_id: 'demo-session-1',
        patient_name: 'Demo Patient 1',
        token_number: 1,
        priority_level: 'normal',
        status: 'completed',
        is_walk_in: false,
        checked_in_at: nowIso,
        consultation_completed_at: nowIso,
        created_at: nowIso,
      },
      {
        id: 'qe-2',
        session_id: 'demo-session-1',
        patient_name: 'Demo Patient 2',
        token_number: 2,
        priority_level: 'normal',
        status: 'completed',
        is_walk_in: false,
        checked_in_at: nowIso,
        consultation_completed_at: nowIso,
        created_at: nowIso,
      },
      {
        id: 'qe-3',
        session_id: 'demo-session-1',
        patient_name: 'Demo Patient 3',
        token_number: 3,
        priority_level: 'normal',
        status: 'in_consultation',
        is_walk_in: false,
        checked_in_at: nowIso,
        consultation_started_at: fourMinAgo,
        created_at: nowIso,
      },
      {
        id: 'qe-4',
        session_id: 'demo-session-1',
        patient_name: 'Demo Patient 4',
        token_number: 4,
        priority_level: 'normal',
        status: 'waiting',
        is_walk_in: false,
        checked_in_at: nowIso,
        created_at: nowIso,
      },
      {
        id: 'qe-5',
        session_id: 'demo-session-1',
        patient_name: 'Demo Patient 5',
        token_number: 5,
        priority_level: 'normal',
        status: 'checked_in',
        is_walk_in: true,
        checked_in_at: nowIso,
        created_at: nowIso,
      },
      {
        id: 'qe-6',
        session_id: 'demo-session-1',
        patient_name: 'You (Demo Patient)',
        is_current_patient: true,
        token_number: 6,
        priority_level: 'normal',
        status: 'booked',
        is_walk_in: false,
        created_at: nowIso,
      },
    ],
    notifications: [
      {
        id: 'qn-1',
        message: 'Appointment confirmed. Check in when you arrive at the hospital.',
        type: 'info',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ],
    audit_logs: [
      {
        id: 'ql-1',
        actor: 'System',
        action: 'Session Started',
        details: 'OP Queue initialized with 6 demo test entries (clearly labelled sample data).',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ],
  };
}
