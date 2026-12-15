import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import { api } from '@/services/api';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
    } catch {
      // Zero user-enumeration leakage
    } finally {
      setLoading(false);
    }
    setStatus({
      ok: true,
      text: 'If your email exists in Disheera, a 6-digit single-use recovery code has been dispatched.',
    });
    setStep('confirm');
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setStatus({ ok: false, text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ ok: false, text: 'Passwords do not match. Re-enter both fields.' });
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email: email.trim(),
        otp: otp.trim(),
        token: otp.trim(),
        newPassword,
      });
      setStatus({ ok: true, text: 'Password updated cleanly. Redirecting to Sign In...' });
      setTimeout(() => navigate('/login'), 1200);
    } catch (err: any) {
      setStatus({ ok: false, text: err?.message || 'Unable to reset password — verify recovery code.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      <div className="lg:col-span-5 space-y-4">
        <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase text-[#2563EB]">
          <Lock className="w-4 h-4" /> Zero-Leak Credential Recovery
        </div>
        <h1 className="font-heading text-3xl font-bold text-[#0F172A] m-0">Reset Your Account Password</h1>
        <p className="text-sm text-[#475569] m-0 leading-relaxed">
          Single-use encrypted tokens are dispatched over transactional email and expire within 15 minutes. Your Career Passport SHA-256 history remains untouched.
        </p>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-2 text-xs text-[#334155]">
          <div className="font-bold text-[#0F172A] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#059669]" /> Account Protection Standard
          </div>
          <ul className="m-0 pl-4 space-y-1">
            <li>Passwords hashed with adaptive bcrypt work factor</li>
            <li>Zero user-enumeration timing leakage on recovery request</li>
            <li>Password confirmation parity &amp; minimum 8-char policy</li>
          </ul>
        </div>
      </div>

      <div className="lg:col-span-7">
        <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
          <div className="relative p-6 sm:p-8 space-y-5 overflow-hidden rounded-[inherit]">
            <BorderBeam size={150} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
            <div className="flex items-center gap-2 font-heading text-lg font-bold text-[#0F172A]">
              <KeyRound className="w-5 h-5 text-[#2563EB]" />
              {step === 'request' ? 'Step 1: Request Recovery Code' : 'Step 2: Apply New Password'}
            </div>

            {status && (
              <div
                className={`p-3.5 rounded-xl border text-xs font-semibold ${
                  status.ok ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {status.text}
              </div>
            )}

            {step === 'request' ? (
              <form onSubmit={handleRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Registered Account Email *</label>
                  <input
                    type="email"
                    aria-label="Recovery Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu.in"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[44px] px-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                  <Link
                    to="/login"
                    className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#334155] inline-flex items-center"
                  >
                    Back to Sign In
                  </Link>
                </div>
              </form>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">6-Digit Recovery Code *</label>
                  <input
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP / token"
                    aria-label="Reset Token"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">New Strong Password (8+ chars) *</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New Password"
                      aria-label="New Password"
                      required
                      className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                    <button
                      type="button"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#475569] cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Confirm New Password *</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter New Password"
                    aria-label="Confirm New Password"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] px-6 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Updating...' : 'Confirm New Password'}
                </button>
              </form>
            )}
          </div>
        </GlowBorderCard>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
