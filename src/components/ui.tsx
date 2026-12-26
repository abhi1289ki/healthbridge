import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X, Star } from 'lucide-react';
import { avatarColorClasses, cn, getInitials } from '../lib/utils';
import { EASE_PREMIUM } from './MotionPrimitives';

export const BrandLogo: React.FC<{ light?: boolean; compact?: boolean }> = ({ light, compact }) => (
  <div className="inline-flex items-center gap-2.5">
    <div
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-xl shadow-sm',
        light ? 'bg-teal-500 text-white' : 'bg-gradient-to-br from-navy-900 to-teal-600 text-white'
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13c2.5-5 6.5-5 9 0s6.5 5 9 0" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12M8.5 12h7" />
      </svg>
    </div>
    {!compact && (
      <div className="leading-tight">
        <div className={cn('text-lg font-extrabold tracking-tight', light ? 'text-white' : 'text-navy-900')}>
          Health<span className={light ? 'text-teal-300' : 'text-teal-600'}>Bridge</span>
        </div>
        <div className={cn('text-[10px] font-medium tracking-wide', light ? 'text-slate-300' : 'text-slate-500')}>
          Complete Healthcare Companion
        </div>
      </div>
    )}
  </div>
);

export const HospitalLogo: React.FC<{
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ name, size = 'md', className }) => {
  const sizes = {
    sm: 'h-9 w-9 text-xs rounded-xl',
    md: 'h-11 w-11 text-sm rounded-xl',
    lg: 'h-16 w-16 text-lg rounded-2xl',
  };
  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-navy-900 to-teal-600 font-extrabold text-white shadow-sm ring-2 ring-white',
        sizes[size],
        className
      )}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
};

export const Avatar: React.FC<{
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ name, size = 'md', className }) => {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
    xl: 'h-16 w-16 text-xl',
  };
  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-2xl font-bold shadow-sm',
        sizes[size],
        avatarColorClasses(name),
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'teal' | 'navy' | 'green' | 'amber' | 'rose' | 'slate';
  className?: string;
}> = ({ children, variant = 'slate', className }) => {
  const styles = {
    teal: 'bg-teal-50 text-teal-800 border-teal-200',
    navy: 'bg-navy-50 text-navy-800 border-navy-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  helper?: string;
  icon: React.ReactNode;
  accent?: 'teal' | 'navy' | 'amber' | 'emerald';
}> = ({ label, value, helper, icon, accent = 'teal' }) => {
  const iconBg = {
    teal: 'bg-teal-50 text-teal-700',
    navy: 'bg-navy-50 text-navy-800',
    amber: 'bg-amber-50 text-amber-700',
    emerald: 'bg-emerald-50 text-emerald-700',
  };
  return (
    <div className="hb-card p-5 flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-1.5 text-2xl font-extrabold text-navy-900 tabular-nums">{value}</p>
        {helper && <p className="mt-1 text-xs text-slate-500">{helper}</p>}
      </div>
      <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', iconBg[accent])}>
        {icon}
      </div>
    </div>
  );
};

export const StarRating: React.FC<{ rating: number; count?: number }> = ({ rating, count }) => (
  <span className="inline-flex items-center gap-1 text-sm font-semibold text-navy-900 tabular-nums">
    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
    {rating.toFixed(1)}
    {typeof count === 'number' && <span className="text-xs font-normal text-slate-500">({count})</span>}
  </span>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, title, subtitle, onClose, children, maxWidth = 'max-w-2xl' }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/55 p-4 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.24, ease: EASE_PREMIUM }}
          className={cn('relative w-full rounded-2xl bg-white shadow-elevated max-h-[90vh] flex flex-col border border-slate-200/80', maxWidth)}
        >
          <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-lg font-bold text-navy-900">{title}</h3>
              {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-navy-900"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const ToastContainer: React.FC<{
  toasts: Array<{ id: string; message: string; type: 'success' | 'error' | 'info' }>;
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => (
  <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm no-print pointer-events-none">
    <AnimatePresence>
      {toasts.map((t) => (
        <motion.div
          key={t.id}
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 24, scale: 0.95 }}
          transition={{ duration: 0.24, ease: EASE_PREMIUM }}
          className={cn(
            'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-elevated bg-white/95 backdrop-blur-md',
            t.type === 'success' && 'border-teal-200 text-navy-900',
            t.type === 'error' && 'border-rose-200 text-rose-800',
            t.type === 'info' && 'border-slate-200 text-navy-900'
          )}
        >
          {t.type === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />}
          {t.type === 'error' && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
          {t.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />}
          <span className="flex-1">{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-slate-400 hover:text-navy-900"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);

export const DemoBanner: React.FC<{ mode: 'supabase' | 'demo' }> = ({ mode }) => (
  <div className="bg-[#EAF3FF] border-b border-[#D5E7FF] text-[#17324D] text-xs py-1.5 px-4 no-print">
    <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="inline-block h-2 w-2 rounded-full bg-[#1259C3]" />
        <span>
          {mode === 'supabase' ? (
            <>
              Connected to <strong>Supabase</strong> • Real-data healthcare platform
            </>
          ) : (
            <>
              <strong>Local Mode</strong> — Real hospitals via OpenStreetMap • Connect Supabase for full accounts &amp; live AI
            </>
          )}
        </span>
      </div>
      <span className="text-[#1259C3] font-semibold hidden sm:inline">
        Emergency? Call 108 / 112 / 911
      </span>
    </div>
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
      {icon}
    </div>
    <h4 className="text-base font-bold text-navy-900">{title}</h4>
    <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export function statusBadgeVariant(status: string): 'teal' | 'navy' | 'green' | 'amber' | 'rose' | 'slate' {
  switch (status) {
    case 'confirmed':
    case 'completed':
    case 'taken':
      return 'green';
    case 'in_consultation':
    case 'called':
      return 'teal';
    case 'scheduled':
    case 'waiting':
      return 'amber';
    case 'cancelled':
    case 'skipped':
    case 'not_taken':
      return 'rose';
    default:
      return 'slate';
  }
}
