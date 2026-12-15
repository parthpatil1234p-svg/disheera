import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Building2, CheckCircle2, ShieldCheck } from 'lucide-react';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

export const TpoLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setUserAuth } = useDisheera();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('tpo@ghrcem.edu.in');
  const [aisheOrPass, setAisheOrPass] = useState(mode === 'login' ? 'ghrcem-demo-pass' : 'C-41234');
  const [collegeName, setCollegeName] = useState('G.H. Raisoni College of Engineering & Management, Pune');

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      {/* Left: Institutional Value & AISHE Trust Column */}
      <div className="lg:col-span-5 space-y-5">
        <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase text-[#2563EB]">
          <img src="/assets/logo.svg" alt="Disheera" className="w-6 h-6 rounded" />
          Institutional Gateway · NAAC Metric 5.2.1
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#0F172A] m-0 leading-tight">
          {mode === 'login' ? 'College TPO Placement Portal' : 'Onboard Your Institution (AISHE)'}
        </h1>
        <p className="text-sm sm:text-base text-[#475569] m-0 leading-relaxed">
          Real-time placement readiness telemetry, Skill Deficit Heatmaps across CSE/IT/AI&amp;DS cohorts, and audit-ready IQAC NAAC 5.2.1 reports.
        </p>

        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-3 text-xs text-[#334155]">
          <div className="font-bold text-[#0F172A] inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#059669]" /> Partnered Campus Benchmarks
          </div>
          <div className="flex items-start gap-2">
            <Building2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <span>AISHE-verified college domains unlock direct campus cohorts</span>
          </div>
          <div className="flex items-start gap-2">
            <BarChart3 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <span>1-click CSV &amp; PDF exports for NIRF &amp; NAAC institutional audits</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <span>Light-theme WCAG AAA workspace synced to Employer Radar</span>
          </div>
        </div>
      </div>

      {/* Right: Institutional Form Sheet */}
      <div className="lg:col-span-7">
        <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
          <div className="relative p-6 sm:p-8 space-y-5 overflow-hidden rounded-[inherit]">
            <BorderBeam size={160} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
              <div>
                <div className="font-heading text-lg font-bold text-[#0F172A]">
                  {mode === 'login' ? 'Sign In to TPO Cockpit' : 'Register AISHE Campus Code'}
                </div>
                <div className="text-xs text-[#475569]">Default Verified Partner: GHRCEM Pune (AISHE C-41234)</div>
              </div>
              <AnimatedTabs
                activeTab={mode}
                onChange={(m) => setMode(m as 'login' | 'register')}
                variant="pill"
                tabs={[
                  { id: 'login', label: 'TPO Sign In' },
                  { id: 'register', label: 'Register College' },
                ]}
              />
            </div>

            <div className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Institution Name</label>
                  <input
                    aria-label="Institution Name"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">Official Institutional Email</label>
                  <input
                    aria-label="Official Institutional Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {mode === 'login' ? 'Institutional Password' : 'AISHE College Code'}
                  </label>
                  <input
                    aria-label="AISHE Code or Password"
                    type={mode === 'login' ? 'password' : 'text'}
                    value={aisheOrPass}
                    onChange={(e) => setAisheOrPass(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] text-sm font-mono text-[#0F172A]"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (mode === 'register') {
                  await api.post('/campus/register', { email, aisheCode: aisheOrPass, collegeName }).catch(() => {});
                } else {
                  await api.post('/campus/login', { email, password: aisheOrPass }).catch(() => {});
                }
                setUserAuth({ email, role: 'tpo', authenticated: true });
                navigate('/tpo-dashboard');
              }}
              className="w-full min-h-[46px] px-6 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              {mode === 'login' ? 'Enter Institutional Cockpit' : 'Submit Institutional Onboarding'} &rarr;
            </button>
          </div>
        </GlowBorderCard>
      </div>
    </div>
  );
};

export default TpoLoginPage;
