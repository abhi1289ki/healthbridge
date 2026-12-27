import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Menu,
  X,
  Home,
  Building2,
  Stethoscope,
  CalendarCheck,
  Navigation,
  ScanLine,
  Bot,
  LogOut,
  LayoutDashboard,
  ChevronDown,
  Phone,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { Avatar, BrandLogo, DemoBanner } from './ui';
import { cn, dashboardPathForRole, ROLE_LABELS } from '../lib/utils';
import { EASE_PREMIUM, PageTransition } from './MotionPrimitives';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { mode, currentUser, logout } = useHealthBridge();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/hospitals', label: 'Hospitals', icon: Building2 },
    { to: '/doctors', label: 'Doctors', icon: Stethoscope },
    { to: '/book-op', label: 'Appointments', icon: CalendarCheck },
    { to: '/real-hospitals', label: 'Directions', icon: Navigation },
    { to: '/medicine-scanner', label: 'Medicine Scanner', icon: ScanLine },
    { to: '/assistant', label: 'AI Assistant', icon: Bot },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#17324D]">
      <DemoBanner mode={mode} />
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-sm no-print">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-0.5" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition whitespace-nowrap',
                      isActive
                        ? 'bg-[#EAF3FF] text-[#1259C3]'
                        : 'text-[#17324D]/80 hover:bg-slate-100 hover:text-[#1259C3]'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* Auth / Profile Menu */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-[#17324D] hover:bg-[#EAF3FF] hover:border-[#B0D0FF] transition"
                >
                  <Avatar name={currentUser.full_name} size="sm" />
                  <span className="max-w-[120px] truncate">{currentUser.full_name.split(' ')[0]}</span>
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                </button>
                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-elevated z-50"
                    >
                      <div className="px-3 py-2 border-b border-slate-100 mb-1">
                        <p className="text-xs font-bold text-[#17324D] truncate">{currentUser.full_name}</p>
                        <p className="text-[11px] font-semibold text-[#1259C3]">{ROLE_LABELS[currentUser.role]}</p>
                      </div>
                      <Link
                        to={dashboardPathForRole(currentUser.role)}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#17324D] hover:bg-[#EAF3FF]"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#1259C3]" />
                        My Dashboard
                      </Link>
                      <Link
                        to="/security"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#17324D] hover:bg-[#EAF3FF]"
                      >
                        <Navigation className="h-4 w-4 text-[#1259C3]" />
                        Device Security
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileMenuOpen(false);
                          await logout();
                          navigate('/');
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <Link to="/login" className="hb-btn-secondary py-2 px-4 text-sm">
                  Login
                </Link>
                <Link to="/register" className="hb-btn-primary py-2 px-4 text-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile / Tablet Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="xl:hidden rounded-xl border border-slate-200 p-2 text-[#17324D] hover:bg-[#EAF3FF]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile / Tablet Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              className="overflow-hidden border-t border-slate-200 bg-white xl:hidden"
            >
              <div className="px-4 py-3 grid gap-1 sm:grid-cols-2">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold',
                          isActive
                            ? 'bg-[#EAF3FF] text-[#1259C3]'
                            : 'text-[#17324D] hover:bg-slate-50'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </div>
              <div className="border-t border-slate-100 px-4 py-3 flex flex-wrap gap-2">
                {currentUser ? (
                  <>
                    <Link
                      to={dashboardPathForRole(currentUser.role)}
                      onClick={() => setMobileOpen(false)}
                      className="hb-btn-primary flex-1"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      My Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        setMobileOpen(false);
                        navigate('/');
                      }}
                      className="hb-btn-secondary"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMobileOpen(false)} className="hb-btn-secondary flex-1">
                      Login
                    </Link>
                    <Link to="/register" onClick={() => setMobileOpen(false)} className="hb-btn-primary flex-1">
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>

      <footer className="bg-white border-t border-slate-200 text-[#17324D] mt-16 no-print">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <BrandLogo />
              <p className="mt-3 max-w-md text-sm text-slate-600 leading-relaxed">
                Your Complete Healthcare Companion. Find real hospitals, explore doctors, book
                appointments, scan medicines, get directions, and ask HealthBridge AI — all in one
                simple, trustworthy place.
              </p>
              <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-800">
                <Phone className="h-3.5 w-3.5 text-rose-600" />
                For medical emergencies, call 108 / 112 / 911 immediately.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#1259C3] mb-3">Quick Links</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link to="/hospitals" className="hover:text-[#1259C3]">Hospitals</Link></li>
                <li><Link to="/doctors" className="hover:text-[#1259C3]">Doctors</Link></li>
                <li><Link to="/book-op" className="hover:text-[#1259C3]">Appointments</Link></li>
                <li><Link to="/medicine-scanner" className="hover:text-[#1259C3]">Medicine Scanner</Link></li>
                <li><Link to="/assistant" className="hover:text-[#1259C3]">AI Assistant</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#1259C3] mb-3">Portals</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link to="/patient" className="hover:text-[#1259C3]">Patient Dashboard</Link></li>
                <li><Link to="/doctor" className="hover:text-[#1259C3]">Doctor Dashboard</Link></li>
                <li><Link to="/hospital-admin" className="hover:text-[#1259C3]">Hospital Admin</Link></li>
                <li><Link to="/admin" className="hover:text-[#1259C3]">Platform Admin</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500">
            <span>© 2026 HealthBridge — Your Complete Healthcare Companion.</span>
            <span>Built for clarity, accessibility, and privacy.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
