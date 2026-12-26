export function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().split('T')[0];
}

export function offsetDateISO(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().split('T')[0];
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/\(Demo\)/gi, '').replace(/^Dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function generateDemoToken(existingTokens: string[], hospitalName?: string): string {
  const letters =
    (hospitalName ?? 'HB')
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 2)
      .toUpperCase() || 'HB';
  const used = new Set(existingTokens.map((t) => t.toUpperCase()));
  let num = 201 + existingTokens.length;
  let candidate = `${letters}-${num}`;
  while (used.has(candidate.toUpperCase())) {
    num += 1;
    candidate = `${letters}-${num}`;
  }
  return candidate;
}

export function getNextAvailableDates(availableDays: string[], count = 7): Array<{ iso: string; dayShort: string; label: string; dateNum: string; monthShort: string }> {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const allowed = new Set(availableDays.map((d) => d.slice(0, 3).toLowerCase()));
  const results: Array<{ iso: string; dayShort: string; label: string; dateNum: string; monthShort: string }> = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  for (let i = 0; i < 30 && results.length < count; i += 1) {
    const d = new Date(cursor);
    d.setDate(cursor.getDate() + i);
    const dayShort = dayNames[d.getDay()];
    if (allowed.size === 0 || allowed.has(dayShort.toLowerCase())) {
      const offset = d.getTimezoneOffset() * 60000;
      const iso = new Date(d.getTime() - offset).toISOString().split('T')[0];
      results.push({
        iso,
        dayShort,
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayShort,
        dateNum: String(d.getDate()),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
      });
    }
  }
  return results;
}

export function avatarColorClasses(seed: string): string {
  const palette = [
    'bg-navy-900 text-white',
    'bg-teal-700 text-white',
    'bg-sky-800 text-white',
    'bg-slate-800 text-teal-200',
    'bg-cyan-800 text-white',
    'bg-indigo-900 text-teal-200',
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % palette.length;
  }
  return palette[Math.abs(hash) % palette.length];
}

export const ROLE_LABELS: Record<string, string> = {
  patient: 'Patient',
  doctor: 'Doctor',
  hospital_admin: 'Hospital Admin',
  platform_admin: 'Platform Admin',
};

export function dashboardPathForRole(role: string): string {
  switch (role) {
    case 'doctor':
      return '/doctor';
    case 'hospital_admin':
      return '/hospital-admin';
    case 'platform_admin':
      return '/admin';
    default:
      return '/patient';
  }
}

export function doseLogKey(dateISO: string, time: string): string {
  return `${dateISO}|${time}`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
