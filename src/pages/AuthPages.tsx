import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  User,
  Phone,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
} from 'lucide-react';
import { useHealthBridge } from '../context/HealthBridgeContext';
import { PublicLayout } from '../components/PublicLayout';
import { BrandLogo, Badge, Modal } from '../components/ui';
import { OtpInput } from '../components/OtpInput';
import { UserRole } from '../types';
import { dashboardPathForRole } from '../lib/utils';
import { formatE164Phone, recordAuthenticatedDeviceSession } from '../lib/deviceSecurity';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const COUNTRY_CODES = [
  { code: '+91', label: '+91 (IN)' },
  { code: '+1', label: '+1 (US/CA)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+61', label: '+61 (AU)' },
  { code: '+971', label: '+971 (AE)' },
  { code: '+65', label: '+65 (SG)' },
];

type VerificationState = 'not_verified' | 'pending' | 'verified' | 'failed';

function statusLabel(state: VerificationState): string {
  switch (state) {
    case 'verified':
      return 'Verified';
    case 'pending':
      return 'Verification pending';
    case 'failed':
      return 'Verification failed';
    default:
      return 'Not verified';
  }
}

function statusVariant(state: VerificationState): 'green' | 'amber' | 'rose' | 'slate' {
  switch (state) {
    case 'verified':
      return 'green';
    case 'pending':
      return 'amber';
    case 'failed':
      return 'rose';
    default:
      return 'slate';
  }
}

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const LoginPage: React.FC = () => {
  const {
    mode,
    login,
    loginAsDemoUser,
    signInWithGoogle,
    sendPhoneOtp,
    verifyPhoneOtp,
    sendPasswordReset,
    notify,
  } = useHealthBridge();

  const [loginMethod, setLoginMethod] = useState<'phone_otp' | 'password'>('phone_otp');

  // Mobile OTP login state
  const [countryCode, setCountryCode] = useState('+91');
  const [localPhone, setLocalPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpAttempts, setOtpAttempts] = useState(0);

  // Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Forgot password modal
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ ok?: boolean; msg: string } | null>(null);
  const [resetSending, setResetSending] = useState(false);

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setInterval(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [otpCooldown]);

  const e164Phone = formatE164Phone(countryCode, localPhone);

  const handleGoogleSignIn = async () => {
    setError('');
    const res = await signInWithGoogle(redirectTo || '/patient');
    if (!res.ok) {
      setError(res.error ?? 'Google Sign-In could not be started.');
    }
  };

  const handleSendLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!/^\+[1-9]\d{6,14}$/.test(e164Phone)) {
      setError('Enter a valid mobile number with country code.');
      return;
    }
    setSubmitting(true);
    const res = await sendPhoneOtp(e164Phone, false);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not send SMS OTP.');
      return;
    }
    setOtpSent(true);
    setOtpCooldown(60);
    setOtpAttempts(0);
    setInfo(`6-digit SMS OTP sent to ${e164Phone}.`);
  };

  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (otpAttempts >= 5) {
      setError('Maximum attempts reached. Please request a new OTP.');
      return;
    }
    if (otpCode.length !== 6) {
      setError('Enter the 6-digit SMS code.');
      return;
    }
    setSubmitting(true);
    const res = await verifyPhoneOtp(e164Phone, otpCode, false);
    if (!res.ok || !res.userId) {
      setSubmitting(false);
      setOtpAttempts((a) => a + 1);
      setError(res.error ?? 'Invalid or expired OTP.');
      return;
    }
    await recordAuthenticatedDeviceSession(res.userId, 'phone_otp');
    let role: UserRole = 'patient';
    if (supabase) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', res.userId)
        .single();
      if (prof?.role) role = prof.role as UserRole;
    }
    setSubmitting(false);
    notify('Signed in via mobile OTP!');
    navigate(redirectTo || dashboardPathForRole(role), { replace: true });
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim()) {
      setError('Enter your email address or mobile number.');
      return;
    }
    if (password.length < 4) {
      setError('Enter your password.');
      return;
    }
    setSubmitting(true);
    const res = await login(identifier, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Sign-in failed.');
      return;
    }
    navigate(redirectTo || dashboardPathForRole(res.user?.role ?? 'patient'), { replace: true });
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetStatus(null);
    setResetSending(true);
    const res = await sendPasswordReset(resetEmail);
    setResetSending(false);
    if (!res.ok) {
      setResetStatus({ ok: false, msg: res.error ?? 'Could not send recovery email.' });
      return;
    }
    setResetStatus({
      ok: true,
      msg: 'Password recovery email sent! Check your inbox and follow the secure Supabase link.',
    });
    notify('Password recovery email sent.');
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="hb-card p-7 sm:p-9 space-y-6">
          <div>
            <BrandLogo />
            <h1 className="mt-5 text-2xl font-extrabold text-[#17324D]">Sign in to HealthBridge</h1>
            <p className="mt-1 text-sm text-slate-500">
              Continue with Google or verify your registered mobile number with SMS OTP.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Configuration Required:</strong> Add{' '}
                <code className="bg-white px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
                <code className="bg-white px-1 rounded">VITE_SUPABASE_ANON_KEY</code> to enable Google Sign-In and real SMS OTP.
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="flex items-start gap-2 rounded-xl border border-[#B0D0FF] bg-[#EAF3FF] px-3.5 py-2.5 text-sm text-[#17324D]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1259C3]" />
              <span>{info}</span>
            </div>
          )}

          {/* Option 1: Continue with Google */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#17324D] shadow-sm transition hover:bg-[#EAF3FF] hover:border-[#2878E5]"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Toggle between Mobile OTP & Password */}
          <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-[#F6F8FB] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setLoginMethod('phone_otp');
                setError('');
              }}
              className={`rounded-lg py-2 transition ${
                loginMethod === 'phone_otp' ? 'bg-[#1259C3] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Mobile Number &amp; OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMethod('password');
                setError('');
              }}
              className={`rounded-lg py-2 transition ${
                loginMethod === 'password' ? 'bg-[#1259C3] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Password Login
            </button>
          </div>

          {/* Option 2: Mobile Number & OTP */}
          {loginMethod === 'phone_otp' ? (
            !otpSent ? (
              <form onSubmit={handleSendLoginOtp} className="space-y-4">
                <div>
                  <label className="hb-label" htmlFor="login-phone">Mobile Number</label>
                  <div className="flex gap-2">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="hb-input w-28"
                      aria-label="Country code"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        id="login-phone"
                        type="tel"
                        required
                        value={localPhone}
                        onChange={(e) => setLocalPhone(e.target.value)}
                        placeholder="9876543210"
                        className="hb-input pl-10"
                      />
                    </div>
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="hb-btn-primary w-full py-3">
                  {submitting ? 'Sending OTP…' : 'Send SMS OTP'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyLoginOtp} className="space-y-4">
                <div>
                  <p className="text-xs text-slate-600 mb-2">
                    Enter the 6-digit SMS code sent to <strong>{e164Phone}</strong> (attempts left: {5 - otpAttempts})
                  </p>
                  <OtpInput value={otpCode} onChange={setOtpCode} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode('');
                    }}
                    className="font-semibold text-slate-600 hover:underline"
                  >
                    Change mobile number
                  </button>
                  <button
                    type="button"
                    disabled={otpCooldown > 0}
                    onClick={handleSendLoginOtp}
                    className="font-semibold text-[#1259C3] disabled:text-slate-400"
                  >
                    {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
                <button type="submit" disabled={submitting || otpCode.length !== 6} className="hb-btn-primary w-full py-3">
                  {submitting ? 'Verifying…' : 'Verify & Sign In'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )
          ) : (
            /* Password Login */
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="hb-label" htmlFor="login-identifier">
                  Email Address or Mobile Number
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="login-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@gmail.com or +919876543210"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="hb-label" htmlFor="login-password">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(identifier.includes('@') ? identifier : '');
                      setResetStatus(null);
                      setResetOpen(true);
                    }}
                    className="mb-1.5 text-xs font-semibold text-[#1259C3] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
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
          )}

          <p className="text-center text-sm text-slate-500">
            New to HealthBridge?{' '}
            <Link to="/register" className="font-bold text-[#1259C3] hover:underline">
              Create verified account
            </Link>
          </p>

          <div className="flex items-start gap-2 rounded-xl bg-[#F6F8FB] border border-slate-200 p-3 text-[11px] text-slate-600">
            <ShieldCheck className="h-4 w-4 text-[#1259C3] shrink-0 mt-0.5" />
            <span>
              You are automatically redirected to your authorized dashboard based on your verified database role.
            </span>
          </div>

          {mode === 'demo' && (
            <div className="rounded-2xl border border-[#B0D0FF] bg-[#EAF3FF] p-4 space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1259C3]">
                One-Click Demo Accounts (Local Mode)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['patient', 'Patient (Ananya)'],
                    ['doctor', 'Doctor (Dr. Aarav)'],
                    ['hospital_admin', 'Hospital Admin'],
                    ['platform_admin', 'Platform Admin'],
                  ] as const
                ).map(([roleKey, label]) => (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => {
                      const u = loginAsDemoUser(roleKey);
                      if (u) navigate(redirectTo || dashboardPathForRole(u.role), { replace: true });
                    }}
                    className="rounded-xl border border-[#B0D0FF] bg-white px-3 py-2 text-xs font-bold text-[#17324D] hover:bg-[#1259C3] hover:text-white transition"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-600">
                Or use Password Login with <code className="bg-white px-1 rounded">ananya.demo@healthbridge.example</code> (any password).
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Your Password"
        subtitle="We will send a secure password recovery link via Supabase Auth."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleForgotPassword} className="space-y-4">
          {resetStatus && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                resetStatus.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {resetStatus.msg}
            </div>
          )}
          <div>
            <label className="hb-label" htmlFor="reset-email">Registered Email Address</label>
            <input
              id="reset-email"
              type="email"
              required
              className="hb-input"
              placeholder="you@gmail.com"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetOpen(false)} className="hb-btn-secondary">
              Close
            </button>
            <button type="submit" disabled={resetSending} className="hb-btn-primary">
              <KeyRound className="h-4 w-4" />
              {resetSending ? 'Sending…' : 'Send Recovery Email'}
            </button>
          </div>
        </form>
      </Modal>
    </PublicLayout>
  );
};

export const RegisterPage: React.FC = () => {
  const {
    register,
    signInWithGoogle,
    sendEmailOtp,
    verifyEmailOtp,
    sendPhoneOtp,
    verifyPhoneOtp,
    completeVerifiedRegistration,
  } = useHealthBridge();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [localPhone, setLocalPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('patient');

  // Explicit verification states
  const [emailState, setEmailState] = useState<VerificationState>('not_verified');
  const [emailMethod, setEmailMethod] = useState<'google_oauth' | 'email_otp'>('email_otp');
  const [googleUserId, setGoogleUserId] = useState<string | undefined>(undefined);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [emailAttempts, setEmailAttempts] = useState(0);

  const [phoneState, setPhoneState] = useState<VerificationState>('not_verified');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneCooldown, setPhoneCooldown] = useState(0);
  const [phoneAttempts, setPhoneAttempts] = useState(0);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);

  // Detect verified Google OAuth callback session
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (!user) return;
      const provider = user.app_metadata?.provider;
      const isGoogleVerified =
        provider === 'google' && Boolean(user.email) && Boolean(user.email_confirmed_at);
      if (isGoogleVerified && user.email) {
        setEmail(user.email);
        setEmailState('verified');
        setEmailMethod('google_oauth');
        setGoogleUserId(user.id);
        if (user.user_metadata?.full_name && !fullName) {
          setFullName(user.user_metadata.full_name);
        }
      }
      if (user.phone && user.phone_confirmed_at) {
        setPhoneState('verified');
      }
    });
  }, [fullName]);

  useEffect(() => {
    if (emailCooldown <= 0 && phoneCooldown <= 0) return;
    const t = window.setInterval(() => {
      setEmailCooldown((c) => Math.max(0, c - 1));
      setPhoneCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [emailCooldown, phoneCooldown]);

  const e164Phone = formatE164Phone(countryCode, localPhone);

  const handleSendEmailOtp = async () => {
    setStatusMsg(null);
    if (!email.trim().includes('@')) {
      setStatusMsg({ type: 'error', text: 'Enter a valid email address first.' });
      return;
    }
    setBusyAction('sendEmail');
    const res = await sendEmailOtp(email);
    setBusyAction(null);
    if (!res.ok) {
      setEmailState('failed');
      setStatusMsg({ type: 'error', text: res.error ?? 'Could not send verification email.' });
      return;
    }
    setEmailState('pending');
    setEmailCooldown(60);
    setEmailAttempts(0);
    setStatusMsg({
      type: 'info',
      text: `Verification email / 6-digit OTP sent to ${email}.`,
    });
  };

  const handleVerifyEmailOtp = async () => {
    setStatusMsg(null);
    if (emailAttempts >= 5) {
      setEmailState('failed');
      setStatusMsg({ type: 'error', text: 'Maximum verification attempts reached. Please resend a new OTP.' });
      return;
    }
    if (emailOtp.length !== 6) {
      setStatusMsg({ type: 'error', text: 'Enter the 6-digit code from your email.' });
      return;
    }
    setBusyAction('verifyEmail');
    const res = await verifyEmailOtp(email, emailOtp);
    setBusyAction(null);
    if (!res.ok) {
      setEmailAttempts((a) => a + 1);
      setEmailState('failed');
      setStatusMsg({ type: 'error', text: res.error ?? 'Invalid or expired email OTP.' });
      return;
    }
    setEmailState('verified');
    setEmailMethod('email_otp');
    setStatusMsg({ type: 'success', text: `Email ${email} verified!` });
  };

  const handleSendPhoneOtp = async () => {
    setStatusMsg(null);
    if (!/^\+[1-9]\d{6,14}$/.test(e164Phone)) {
      setStatusMsg({ type: 'error', text: 'Enter a valid mobile number with country code.' });
      return;
    }
    setBusyAction('sendPhone');
    const res = await sendPhoneOtp(e164Phone, emailState === 'verified');
    setBusyAction(null);
    if (!res.ok) {
      setPhoneState('failed');
      setStatusMsg({ type: 'error', text: res.error ?? 'Could not send SMS OTP.' });
      return;
    }
    setPhoneState('pending');
    setPhoneCooldown(60);
    setPhoneAttempts(0);
    setStatusMsg({
      type: 'info',
      text: `6-digit SMS OTP sent to ${e164Phone}.`,
    });
  };

  const handleVerifyPhoneOtp = async () => {
    setStatusMsg(null);
    if (phoneAttempts >= 5) {
      setPhoneState('failed');
      setStatusMsg({ type: 'error', text: 'Maximum SMS OTP attempts reached. Request a new code.' });
      return;
    }
    if (phoneOtp.length !== 6) {
      setStatusMsg({ type: 'error', text: 'Enter the 6-digit SMS OTP.' });
      return;
    }
    setBusyAction('verifyPhone');
    const res = await verifyPhoneOtp(e164Phone, phoneOtp, emailState === 'verified');
    setBusyAction(null);
    if (!res.ok) {
      setPhoneAttempts((a) => a + 1);
      setPhoneState('failed');
      setStatusMsg({ type: 'error', text: res.error ?? 'Invalid or expired SMS OTP.' });
      return;
    }
    setPhoneState('verified');
    setStatusMsg({ type: 'success', text: `Mobile number ${e164Phone} verified!` });
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (fullName.trim().length < 2) {
      setStatusMsg({ type: 'error', text: 'Please enter your full name.' });
      return;
    }
    if (!email.trim().includes('@')) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      setStatusMsg({ type: 'error', text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      setStatusMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setBusyAction('register');

    // If both Email & Mobile OTP were verified in-session, finalize via updateUser
    if (emailState === 'verified' && phoneState === 'verified') {
      const res = await completeVerifiedRegistration({
        full_name: fullName,
        email,
        phone: e164Phone,
        password,
        role,
        emailMethod,
        googleUserId,
      });
      setBusyAction(null);
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: res.error ?? 'Registration failed.' });
        return;
      }
      navigate(dashboardPathForRole(res.user?.role ?? role), { replace: true });
      return;
    }

    // Standard Supabase Email + Password SignUp (triggers Supabase email confirmation)
    const res = await register({
      full_name: fullName,
      email,
      password,
      role,
      phone: e164Phone || undefined,
    });
    setBusyAction(null);
    if (!res.ok) {
      setStatusMsg({ type: 'error', text: res.error ?? 'Registration failed.' });
      return;
    }
    if (res.needsEmailConfirmation) {
      setEmailState('pending');
      setStatusMsg({
        type: 'success',
        text: `Account created for ${email}! Check your inbox and click the confirmation link, then sign in.`,
      });
      return;
    }
    navigate(dashboardPathForRole(res.user?.role ?? role), { replace: true });
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="hb-card p-6 sm:p-9 space-y-6">
          <div>
            <BrandLogo />
            <h1 className="mt-5 text-2xl font-extrabold text-[#17324D]">
              Create Your HealthBridge Account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select your role once and verify both your email and mobile number.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                External Auth &amp; SMS Configuration Required
              </p>
              <p>
                Configure <code className="bg-white px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
                <code className="bg-white px-1 rounded">VITE_SUPABASE_ANON_KEY</code>, enable Google OAuth in Supabase Auth, and configure Twilio under Supabase Phone Auth.
              </p>
            </div>
          )}

          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                statusMsg.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : statusMsg.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-[#B0D0FF] bg-[#EAF3FF] text-[#17324D]'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleCompleteRegistration} className="space-y-5">
            {/* Full Name & Single Account Role */}
            <div className="grid gap-4 sm:grid-cols-2">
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
                    placeholder="e.g. Ananya Verma"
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
                  <option value="doctor">Doctor</option>
                  <option value="hospital_admin">Hospital Administrator</option>
                </select>
              </div>
            </div>

            {/* 1. EMAIL VERIFICATION */}
            <div className="rounded-2xl border border-slate-200 bg-[#F6F8FB] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#17324D]">
                  1. Email / Google Verification
                </span>
                <Badge variant={statusVariant(emailState)}>{statusLabel(emailState)}</Badge>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    disabled={emailState === 'verified'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="hb-input pl-10"
                  />
                </div>
                {emailState !== 'verified' && (
                  <button
                    type="button"
                    disabled={busyAction === 'sendEmail' || emailCooldown > 0}
                    onClick={handleSendEmailOtp}
                    className="hb-btn-primary py-2.5 text-xs whitespace-nowrap"
                  >
                    {emailCooldown > 0 ? (
                      <>
                        <Clock className="h-3.5 w-3.5" /> Resend ({emailCooldown}s)
                      </>
                    ) : busyAction === 'sendEmail' ? (
                      'Sending…'
                    ) : (
                      'Verify Email'
                    )}
                  </button>
                )}
              </div>

              {emailState !== 'verified' && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await signInWithGoogle('/register');
                      if (!res.ok) {
                        setEmailState('failed');
                        setStatusMsg({ type: 'error', text: res.error ?? 'Google OAuth failed.' });
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-[#17324D] hover:bg-[#EAF3FF]"
                  >
                    <GoogleIcon />
                    Continue with Google (Instant Gmail Verification)
                  </button>

                  {emailState === 'pending' && (
                    <div className="pt-2 space-y-2">
                      <p className="text-xs text-slate-600">Enter 6-digit Email OTP:</p>
                      <div className="flex flex-wrap items-center gap-3">
                        <OtpInput value={emailOtp} onChange={setEmailOtp} />
                        <button
                          type="button"
                          disabled={busyAction === 'verifyEmail' || emailOtp.length !== 6}
                          onClick={handleVerifyEmailOtp}
                          className="hb-btn-navy py-2.5 text-xs"
                        >
                          {busyAction === 'verifyEmail' ? 'Verifying…' : 'Confirm Email OTP'}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 2. MOBILE SMS OTP VERIFICATION */}
            <div className="rounded-2xl border border-slate-200 bg-[#F6F8FB] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#17324D]">
                  2. Mobile Number SMS Verification
                </span>
                <Badge variant={statusVariant(phoneState)}>{statusLabel(phoneState)}</Badge>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  disabled={phoneState === 'verified'}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="hb-input sm:w-32"
                  aria-label="Country code"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    disabled={phoneState === 'verified'}
                    value={localPhone}
                    onChange={(e) => setLocalPhone(e.target.value)}
                    placeholder="9876543210"
                    className="hb-input pl-10"
                  />
                </div>
                {phoneState !== 'verified' && (
                  <button
                    type="button"
                    disabled={busyAction === 'sendPhone' || phoneCooldown > 0}
                    onClick={handleSendPhoneOtp}
                    className="hb-btn-primary py-2.5 text-xs whitespace-nowrap"
                  >
                    {phoneCooldown > 0 ? (
                      <>
                        <Clock className="h-3.5 w-3.5" /> Resend ({phoneCooldown}s)
                      </>
                    ) : busyAction === 'sendPhone' ? (
                      'Sending…'
                    ) : (
                      'Verify Mobile Number'
                    )}
                  </button>
                )}
              </div>

              {phoneState === 'pending' && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs text-slate-600">
                    Enter 6-digit SMS OTP sent to <strong>{e164Phone}</strong> (attempts left: {5 - phoneAttempts}):
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <OtpInput value={phoneOtp} onChange={setPhoneOtp} />
                    <button
                      type="button"
                      disabled={busyAction === 'verifyPhone' || phoneOtp.length !== 6}
                      onClick={handleVerifyPhoneOtp}
                      className="hb-btn-navy py-2.5 text-xs"
                    >
                      {busyAction === 'verifyPhone' ? 'Verifying…' : 'Confirm SMS OTP'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Passwords */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="hb-label" htmlFor="reg-password">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="hb-label" htmlFor="reg-confirm">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="hb-input pl-10"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busyAction === 'register'}
              className="hb-btn-primary w-full py-3"
            >
              {busyAction === 'register'
                ? 'Creating Account…'
                : emailState === 'verified' && phoneState === 'verified'
                ? 'Complete Verified Registration'
                : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-[#1259C3] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};
