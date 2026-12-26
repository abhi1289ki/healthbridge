import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Phone, ArrowRight, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { PublicLayout } from '../components/PublicLayout';
import { BrandLogo, Badge } from '../components/ui';
import { UserRole } from '../types';
import { dashboardPathForRole } from '../lib/utils';

export const LoginPage: React.FC = () => {
  const { login, loginAsDemoUser, mode } = useHealthBridge();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 4) {
      setError('Please enter your password.');
      return;
    }
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Sign-in failed.');
      return;
    }
    navigate(redirectTo || dashboardPathForRole(res.user?.role ?? 'patient'), { replace: true });
  };

  const quickLogin = (role: UserRole) => {
    const user = loginAsDemoUser(role);
    if (user) {
      navigate(redirectTo || dashboardPathForRole(user.role), { replace: true });
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 hb-card p-7 sm:p-9">
            <BrandLogo />
            <h1 className="mt-6 text-2xl font-extrabold text-navy-900">Sign in to HealthBridge</h1>
            <p className="mt-1 text-sm text-slate-500">
              Access your appointments, medical records, medicines, and care dashboards.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="hb-label" htmlFor="login-email">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="hb-label" htmlFor="login-password">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="hb-input pl-10"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="hb-btn-primary w-full py-3">
                {submitting ? 'Signing in…' : 'Sign In'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-500">
              New to HealthBridge?{' '}
              <Link to="/register" className="font-bold text-teal-700 hover:underline">
                Create an account
              </Link>
            </p>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-teal-900 p-7 sm:p-9 text-white flex flex-col justify-between shadow-elevated">
            <div>
              <Badge variant="teal" className="bg-teal-400/20 text-teal-200 border-teal-300/30">
                {mode === 'supabase' ? 'Supabase Auth Mode' : 'Hackathon Quick Demo Access'}
              </Badge>
              <h2 className="mt-4 text-xl font-extrabold">One-Click Role Exploration</h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {mode === 'supabase'
                  ? 'Sign in with your Supabase Auth credentials. Seeded hospital and doctor directory data is ready to browse.'
                  : 'Test every role immediately in our fictional local sandbox—no password setup required.'}
              </p>

              {mode === 'demo' && (
                <div className="mt-6 grid gap-2.5">
                  {(
                    [
                      ['patient', 'Patient Portal', 'Ananya Verma — Records, Medicines & OP Booking'],
                      ['doctor', 'Doctor Console', 'Dr. Aarav Mehta — Queue & Authorized Patients'],
                      ['hospital_admin', 'Hospital Admin', 'Neha Kapoor — Crestview Doctors & Live Queue'],
                      ['platform_admin', 'Platform Admin', 'Vikram Rao — Users, Hospitals & Analytics'],
                    ] as const
                  ).map(([role, label, desc]) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => quickLogin(role)}
                      className="flex items-center justify-between rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left transition hover:bg-white/20"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{label}</p>
                        <p className="text-xs text-slate-300">{desc}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-teal-300 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-8 flex items-start gap-2.5 rounded-xl bg-white/10 p-3.5 text-xs text-slate-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-teal-300 shrink-0" />
              <span>
                Row Level Security (RLS) isolates patient data, restricts doctors to authorized patients,
                and keeps Gemini API keys strictly server-side in Supabase Edge Functions.
              </span>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useHealthBridge();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('patient');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setSubmitting(true);
    const res = await register({ full_name: fullName, email, phone, password, role });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Registration failed.');
      return;
    }
    navigate(dashboardPathForRole(res.user?.role ?? role), { replace: true });
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="hb-card p-7 sm:p-9">
          <BrandLogo />
          <h1 className="mt-6 text-2xl font-extrabold text-navy-900">Create your HealthBridge account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Start booking OP appointments, organizing records, and tracking daily medicines.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="hb-label" htmlFor="reg-name">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Jordan Patel"
                  className="hb-input pl-10"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="hb-label" htmlFor="reg-email">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="hb-label" htmlFor="reg-phone">Phone (Optional)</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="hb-label" htmlFor="reg-password">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="hb-label" htmlFor="reg-role">Account Role</label>
                <select
                  id="reg-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="hb-input"
                >
                  <option value="patient">Patient</option>
                  <option value="doctor">Doctor (Demo)</option>
                  <option value="hospital_admin">Hospital Admin (Demo)</option>
                </select>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="hb-btn-primary w-full py-3 mt-2">
              {submitting ? 'Creating account…' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-teal-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};
