import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_PREMIUM, PageTransition } from './MotionPrimitives';
import {
  LayoutDashboard,
  Building2,
  Stethoscope,
  CalendarPlus,
  FileText,
  Pill,
  Bot,
  ShieldCheck,
  ClipboardList,
  LogOut,
  Menu,
  X,
  RotateCcw,
  Home,
  ScanLine,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { Avatar, BrandLogo, DemoBanner } from './ui';
import { cn, ROLE_LABELS } from '../lib/utils';

interface NavEntry {
  to: string;
  label: string;
  icon: React.ReactNode;
}

export const DashboardLayout: React.FC<{
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, headerAction, children }) => {
  const { mode, currentUser, logout, resetDemoData, loginAsDemoUser } = useHealthBridge();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const role = currentUser?.role ?? 'patient';

  const navByRole: Record<string, NavEntry[]> = {
    patient: [
      { to: '/patient', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
      { to: '/book-op', label: 'Book OP Token', icon: <CalendarPlus className="h-4 w-4" /> },
      { to: '/live-queue', label: 'Live OP Queue', icon: <ClipboardList className="h-4 w-4" /> },
      { to: '/records', label: 'Medical Records', icon: <FileText className="h-4 w-4" /> },
      { to: '/medicines', label: 'Medicines', icon: <Pill className="h-4 w-4" /> },
      { to: '/medicine-scanner', label: 'Medicine Scanner', icon: <ScanLine className="h-4 w-4" /> },
      { to: '/assistant', label: 'AI Assistant', icon: <Bot className="h-4 w-4" /> },
    ],
    doctor: [
      { to: '/doctor', label: 'Doctor Console', icon: <Stethoscope className="h-4 w-4" /> },
      { to: '/assistant', label: 'AI Assistant', icon: <Bot className="h-4 w-4" /> },
    ],
    hospital_admin: [
      { to: '/hospital-admin', label: 'Hospital Console', icon: <Building2 className="h-4 w-4" /> },
      { to: '/assistant', label: 'AI Assistant', icon: <Bot className="h-4 w-4" /> },
    ],
    platform_admin: [
      { to: '/admin', label: 'Platform Admin', icon: <ShieldCheck className="h-4 w-4" /> },
      { to: '/hospital-admin', label: 'Hospital View', icon: <ClipboardList className="h-4 w-4" /> },
      { to: '/assistant', label: 'AI Assistant', icon: <Bot className="h-4 w-4" /> },
    ],
  };

  const sharedExplore: NavEntry[] = [
    { to: '/', label: 'Home', icon: <Home className="h-4 w-4" /> },
    { to: '/hospitals', label: 'Hospitals', icon: <Building2 className="h-4 w-4" /> },
    { to: '/doctors', label: 'Doctors', icon: <Stethoscope className="h-4 w-4" /> },
    { to: '/security', label: 'Device Security', icon: <ShieldCheck className="h-4 w-4" /> },
  ];

  const primaryLinks = navByRole[role] ?? navByRole.patient;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 text-[#17324D]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <BrandLogo />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <nav className="space-y-1">
            {primaryLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition',
                    isActive
                      ? 'bg-[#1259C3] text-white shadow-sm'
                      : 'text-[#17324D]/80 hover:bg-[#EAF3FF] hover:text-[#1259C3]'
                  )
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div>
          <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Explore
          </p>
          <nav className="space-y-1">
            {sharedExplore.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition',
                    isActive
                      ? 'bg-[#EAF3FF] text-[#1259C3] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#17324D]'
                  )
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {mode === 'demo' && (
          <div className="rounded-xl bg-[#EAF3FF] border border-[#B0D0FF]/60 p-3 mx-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1259C3] mb-2">
              Quick Role Switcher
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['patient', 'Patient', '/patient'],
                  ['doctor', 'Doctor', '/doctor'],
                  ['hospital_admin', 'Hospital', '/hospital-admin'],
                  ['platform_admin', 'Admin', '/admin'],
                ] as const
              ).map(([r, label, path]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    loginAsDemoUser(r);
                    setSidebarOpen(false);
                    navigate(path);
                  }}
                  className={cn(
                    'rounded-lg px-2 py-1.5 text-xs font-semibold transition',
                    role === r
                      ? 'bg-[#1259C3] text-white'
                      : 'bg-white text-[#17324D] border border-slate-200 hover:border-[#2878E5]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={resetDemoData}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Local Data
            </button>
          </div>
        )}
      </div>

      {currentUser && (
        <div className="border-t border-slate-100 p-4 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <Avatar name={currentUser.full_name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#17324D]">{currentUser.full_name}</p>
              <p className="text-xs font-semibold text-[#1259C3]">{ROLE_LABELS[currentUser.role]}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FA]">
      <DemoBanner mode={mode} />
      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen no-print">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {sidebarOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex no-print">
              <motion.div
                initial={{ x: -288 }}
                animate={{ x: 0 }}
                exit={{ x: -288 }}
                transition={{ duration: 0.28, ease: EASE_PREMIUM }}
                className="w-72 max-w-[85vw] h-full shadow-2xl"
              >
                {sidebarContent}
              </motion.div>
              <motion.button
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                aria-label="Close overlay"
                className="flex-1 bg-navy-950/60 backdrop-blur-sm"
                onClick={() => setSidebarOpen(false)}
              />
            </div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md no-print">
            <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden rounded-xl border border-slate-200 p-2 text-navy-900 hover:bg-slate-50"
                  aria-label="Open menu"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-extrabold tracking-tight text-navy-900 sm:text-2xl">
                    {title}
                  </h1>
                  {subtitle && <p className="truncate text-xs sm:text-sm text-slate-500">{subtitle}</p>}
                </div>
              </div>
              {headerAction && <div className="shrink-0">{headerAction}</div>}
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
      </div>
    </div>
  );
};
