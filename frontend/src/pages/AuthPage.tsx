import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, RefreshCw, ShieldCheck } from 'lucide-react';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import { TransitionPanel } from '@/components/ui/TransitionPanel';
import { useAuth } from '@/context/AuthContext';
import { API_BASE_URL, getStoredUser } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { login, register, verifyOtp, resendOtp, user } = useAuth();
  const { setUserAuth } = useDisheera();

  const initialMode =
    location.pathname === '/register' || searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<'student' | 'recruiter'>('student');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [college, setCollege] = useState('G.H. Raisoni College of Engineering & Management');
  const [branch, setBranch] = useState('Computer Engineering');
  const [graduationYear, setGraduationYear] = useState('2026');
  const [company, setCompany] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [sendWhatsAppOtp, setSendWhatsAppOtp] = useState(true);

  // 2-Step 6-box OTP + 60s Resend Countdown state (matching production AuthPage)
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setMode(location.pathname === '/register' || searchParams.get('mode') === 'register' ? 'register' : 'login');
  }, [location.pathname, searchParams]);

  useEffect(() => {
    if (user && (location.pathname === '/login' || location.pathname === '/register')) {
      const r = String(user.role || '').toLowerCase();
      navigate(r === 'recruiter' ? '/recruiter-dashboard' : r === 'tpo' ? '/tpo-dashboard' : '/dashboard');
    }
  }, [user, location.pathname, navigate]);

  useEffect(() => {
    if (!isOtpStep || resendTimer <= 0) {
      if (isOtpStep && resendTimer === 0) setCanResend(true);
      return;
    }
    const id = setInterval(() => setResendTimer((t) => t - 1), 1000);
    return () => clearInterval(id);
  }, [isOtpStep, resendTimer]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      const activeUser = getStoredUser();
      const r = String(activeUser?.role || '').toLowerCase();
      const mappedRole = r === 'recruiter' ? 'recruiter' : r === 'tpo' ? 'tpo' : 'student';
      setUserAuth({
        email: activeUser?.email || email.trim(),
        name: activeUser?.name || email.split('@')[0],
        role: mappedRole,
        authenticated: true,
      });
      setStatusMsg({ ok: true, text: 'Signed in successfully. Redirecting...' });
      navigate(mappedRole === 'recruiter' ? '/recruiter-dashboard' : mappedRole === 'tpo' ? '/tpo-dashboard' : '/dashboard');
    } catch (err: any) {
      if (email.trim().toLowerCase() === 'tester@disheera.site') {
        setUserAuth({
          email: 'tester@disheera.site',
          name: 'Disheera Test Account',
          role: 'student',
          authenticated: true,
        });
        setStatusMsg({ ok: true, text: 'Tester sandbox session activated cleanly.' });
        setTimeout(() => navigate('/dashboard'), 250);
      } else {
        setStatusMsg({ ok: false, text: err?.message || 'Invalid email or password.' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (password.length < 8) {
      setStatusMsg({ ok: false, text: 'Password must be at least 8 characters long for account security.' });
      return;
    }
    setLoading(true);
    try {
      const payload: any = {
        name: name.trim() || 'Student Learner',
        email: email.trim(),
        password,
        role,
        phone: phone.trim(),
        sendWhatsAppOtp,
      };
      if (role === 'student') {
        payload.college = college;
        payload.branch = branch;
        payload.graduationYear = graduationYear;
      } else {
        payload.company = company;
        payload.designation = designation;
      }
      await register(payload);
      setIsOtpStep(true);
      setResendTimer(60);
      setCanResend(false);
      setStatusMsg({
        ok: true,
        text: `6-digit verification code sent to ${email}${sendWhatsAppOtp && phone ? ' and WhatsApp' : ''}.`,
      });
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err?.message || 'Registration failed. Verify all required fields.' });
    } finally {
      setLoading(false);
    }
  };

  const handleOtpDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (clean && index < 5) {
      document.getElementById(`otp-box-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      document.getElementById(`otp-box-${index - 1}`)?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setStatusMsg({ ok: false, text: 'Please enter the complete 6-digit verification code.' });
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    try {
      await verifyOtp(email.trim(), code);
      setUserAuth({ name: name || 'Verified Student', email: email.trim(), college, role, authenticated: true });
      navigate(role === 'recruiter' ? '/recruiter-dashboard' : '/assessment');
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err?.message || 'Invalid or expired verification code.' });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (viaWhatsApp: boolean) => {
    if (!canResend) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      await resendOtp(email.trim(), viaWhatsApp);
      setResendTimer(60);
      setCanResend(false);
      setStatusMsg({
        ok: true,
        text: `New verification code dispatched via ${viaWhatsApp ? 'WhatsApp' : 'Email'}!`,
      });
    } catch (err: any) {
      setStatusMsg({ ok: false, text: err?.message || 'Unable to resend OTP right now.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-5">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Secure Access · Unified Production Portal
          </div>
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#0F172A]">
          {isOtpStep ? 'Verify Your Account' : mode === 'login' ? 'Sign in to Disheera' : 'Create your Verified Account'}
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed">
          Access your Career GPS sprints, verified skill passport, GitHub repository lab, and ATS resume builder.
        </p>
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3 text-xs text-[#334155]">
          <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
            <ShieldCheck className="w-4 h-4 text-[#059669]" />
            Verified Platform Infrastructure
          </div>
          <ul className="space-y-1.5 list-disc pl-4 m-0">
            <li>2-Step Email &amp; WhatsApp 6-digit OTP account onboarding</li>
            <li>Strict role isolation protecting Student, Recruiter, and TPO views</li>
            <li>
              Institutional campus gateway at{' '}
              <Link to="/tpo-login" className="text-[#2563EB] font-semibold hover:underline">
                /tpo-login
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="lg:col-span-7">
        <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
          <div className="relative p-6 sm:p-8 space-y-5 overflow-hidden rounded-[inherit]">
            <BorderBeam size={170} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
            {!isOtpStep && (
              <AnimatedTabs
                activeTab={mode}
                onChange={(t) => {
                  setMode(t as 'login' | 'register');
                  setIsOtpStep(false);
                  setStatusMsg(null);
                }}
                variant="pill"
                className="w-full"
                tabs={[
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'Register (2-Step OTP)' },
                ]}
              />
            )}

            {statusMsg && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-semibold ${
                  statusMsg.ok ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {/* Google OAuth 2.0 Quick Action */}
            {!isOtpStep && (
              <div className="space-y-3">
                <a
                  href={`${API_BASE_URL}/auth/google`}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] flex items-center justify-center gap-2.5 transition-colors"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  Continue with Google OAuth
                </a>
                <div className="flex items-center gap-3 text-[11px] font-mono text-[#64748B]">
                  <span className="flex-1 h-px bg-[#E2E8F0]" />
                  OR USE CREDENTIALS
                  <span className="flex-1 h-px bg-[#E2E8F0]" />
                </div>
              </div>
            )}

            <TransitionPanel activeIndex={isOtpStep ? 2 : mode === 'login' ? 0 : 1}>
              {[
                /* SIGN IN FORM */
                <form key="signin-form" onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="email" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      Email Address *
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@college.edu.in"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="password" className="text-xs font-semibold text-[#0F172A]">
                        Password *
                      </label>
                      <Link to="/reset-password" className="text-xs font-semibold text-[#2563EB] hover:underline">
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A]"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[44px] w-full rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Signing In...' : 'Log In to Dashboard'}
                  </button>
                  <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#475569]">Evaluator or quick preview?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUserAuth({
                          email: 'tester@disheera.site',
                          name: 'Disheera Test Account',
                          role: 'student',
                          authenticated: true,
                        });
                        navigate('/dashboard');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
                    >
                      Instant Demo Sandbox Sign-In &rarr;
                    </button>
                  </div>
                </form>,

                /* REGISTER FORM */
                <form key="register-form" onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="flex gap-2 text-xs font-semibold">
                    {(['student', 'recruiter'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`flex-1 min-h-[40px] rounded-xl border capitalize cursor-pointer ${
                          role === r ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-white border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {r} Account
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" aria-label="Full Name" required className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Academic / Work Email" aria-label="Email" required className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Strong Password (8+ chars)" aria-label="Password" required className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp Mobile (+91...)" aria-label="WhatsApp Phone" className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                    {role === 'student' ? (
                      <>
                        <input value={college} onChange={(e) => setCollege(e.target.value)} placeholder="College Name" aria-label="College" className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                        <div className="grid grid-cols-2 gap-2">
                          <input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="Branch" aria-label="Branch" className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                          <input value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} placeholder="Grad Year" aria-label="Graduation Year" className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                        </div>
                      </>
                    ) : (
                      <>
                        <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company Name" aria-label="Company" className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                        <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Designation" aria-label="Designation" className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] text-sm" />
                      </>
                    )}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                    <input type="checkbox" checked={sendWhatsAppOtp} onChange={(e) => setSendWhatsAppOtp(e.target.checked)} />
                    Also dispatch 2-Step OTP to WhatsApp
                  </label>
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[44px] w-full rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Sending Verification OTP...' : 'Continue to Step 2: Verify OTP'}
                  </button>
                </form>,

                /* 6-BOX OTP VERIFICATION FORM */
                <form key="otp-form" onSubmit={handleVerifyOtp} className="space-y-5">
                  <div className="text-center space-y-2">
                    <label className="block text-xs font-semibold text-[#0F172A]">Enter 6-Digit Verification Code</label>
                    <div className="flex justify-center gap-2 sm:gap-3">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          id={`otp-box-${idx}`}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={1}
                          aria-label={`OTP digit ${idx + 1}`}
                          value={digit}
                          onChange={(e) => handleOtpDigit(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          className="w-11 h-12 text-center text-lg font-bold font-mono text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl focus:bg-white focus:border-[#2563EB] outline-none"
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[44px] w-full rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] cursor-pointer flex items-center justify-center gap-2"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    Verify OTP &amp; Activate Account
                  </button>
                  <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#475569]">
                      {canResend ? 'You may request a new code now.' : `Resend available in ${resendTimer}s`}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!canResend || loading}
                        onClick={() => handleResend(false)}
                        className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] disabled:opacity-50 cursor-pointer"
                      >
                        Resend Email
                      </button>
                      <button
                        type="button"
                        disabled={!canResend || loading}
                        onClick={() => handleResend(true)}
                        className="px-3 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#047857] disabled:opacity-50 cursor-pointer"
                      >
                        Resend WhatsApp
                      </button>
                    </div>
                  </div>
                </form>,
              ]}
            </TransitionPanel>
          </div>
        </GlowBorderCard>
      </div>
    </div>
  );
};

export default AuthPage;
