import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Code2,
  Crown,
  GitBranch,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import ModalSheet from '@/components/ui/ModalSheet';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import { SubscriptionModal } from '@/components/SubscriptionModal';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

const SKILL_LOGOS: Record<string, string> = {
  React: '/assets/tech-logos/frameworks/react.svg',
  JavaScript: '/assets/tech-logos/languages/javascript.svg',
  TypeScript: '/assets/tech-logos/languages/typescript.svg',
  'Node.js': '/assets/tech-logos/frameworks/nodejs.svg',
  PostgreSQL: '/assets/tech-logos/databases/postgresql.svg',
  Python: '/assets/tech-logos/languages/python.svg',
  Docker: '/assets/tech-logos/cloud/docker.svg',
};

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { state, computed, syncFromBackend, toggleGitHub, addSkill, submitVivaDefense } = useDisheera();
  const [modal, setModal] = useState<'skills' | 'interview' | 'certificate' | 'resume' | null>(null);
  const [showSubModal, setShowSubModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentToast, setPaymentToast] = useState<string | null>(null);
  const [newSkill, setNewSkill] = useState('');
  const [interviewDraft, setInterviewDraft] = useState(
    'Using PostgreSQL atomic transactions with row-level locks and idempotency keys prevents double-credit webhook races.',
  );
  const [interviewFeedback, setInterviewFeedback] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('order_id');
    if (orderId) {
      api
        .post('/payments/verify', { orderId })
        .then((res) => {
          if (res?.success) {
            setPaymentToast('Payment Verified! Your Pro Career Accelerator membership is active.');
            syncFromBackend();
          }
        })
        .catch(() => {})
        .finally(() => {
          window.history.replaceState({}, document.title, window.location.pathname);
        });
    }
  }, []);

  const ringCircumference = 2 * Math.PI * 44;
  const ringOffset = ringCircumference - (computed.readinessScore / 100) * ringCircumference;
  const lockedSkills = state.skills.filter((s) => s.status === 'Locked').map((s) => s.name);

  return (
    <div className="space-y-6">
      {paymentToast && (
        <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46]">
          {paymentToast}
        </div>
      )}

      {/* Header Cluster */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-11 h-11 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Career GPS · {state.user.college.split('(')[0].trim()} · {state.user.ghConnected ? 'GitHub Verified' : 'GitHub Unlinked'}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              {state.user.name}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            title="Refresh Live Telemetry"
            aria-label="Refresh Live Telemetry"
            onClick={async () => {
              setRefreshing(true);
              await syncFromBackend();
              setRefreshing(false);
            }}
            className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#475569] inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`} />
          </button>
          <AnimatedButton variant="outline" onClick={() => setShowSubModal(true)}>
            <Crown className="w-4 h-4 text-[#D97706]" />
            {state.subscription.isActive ? `Pro (${state.subscription.daysRemaining}d)` : 'Upgrade Pro'}
          </AnimatedButton>
          <AnimatedButton variant="outline" onClick={() => setModal('skills')}>
            Manage Skills
          </AnimatedButton>
          <RadialGlowButton onClick={() => setModal('certificate')}>
            View Digital Credential
          </RadialGlowButton>
        </div>
      </div>

      {state.subscription.isActive && state.subscription.daysRemaining <= 5 && (
        <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs font-semibold text-[#92400E] flex flex-wrap items-center justify-between gap-2">
          <span>
            Pro Career Accelerator expires in {state.subscription.daysRemaining}d ({state.subscription.hoursRemaining}h). Renew to keep unlimited Viva &amp; lab access.
          </span>
          <button type="button" onClick={() => setShowSubModal(true)} className="underline font-bold cursor-pointer">
            Extend Membership &rarr;
          </button>
        </div>
      )}

      {/* Section 1.5: 4-Criteria Readiness Hero Card with SVG Gauge */}
      <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                Career GPS Readiness Index
              </span>
              <span className="font-mono text-xs font-bold text-[#059669]">
                {computed.readinessScore >= 85 ? 'JOB READY: QUALIFIED (TIER 3)' : 'BUILDING READINESS'}
              </span>
              {state.whatsappActive && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
                  WhatsApp Active
                </span>
              )}
            </div>
            <div>
              <h2 className="font-heading text-2xl font-bold text-[#0F172A] m-0">
                Job Readiness Index: <span className="font-mono text-[#2563EB]">{computed.readinessScore}%</span>
              </h2>
              <p className="text-sm text-[#475569] mt-1 mb-0">
                {lockedSkills.length > 0
                  ? `Next Action: Clear ${lockedSkills[0]} 90s Quiz to boost readiness toward 100%.`
                  : `All ${computed.verifiedSkillCount} tracked skills verified cleanly!`}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {[
                ['1. Technical Skills', `${computed.verifiedSkillCount} / ${state.skills.length} Verified`, `${Math.round((computed.verifiedSkillCount / Math.max(1, state.skills.length)) * 100)}%`],
                ['2. Weekly Sprints', `${computed.completedWeeksCount} / ${computed.totalWeeksCount} Weeks`, `${Math.round((computed.completedWeeksCount / Math.max(1, computed.totalWeeksCount)) * 100)}%`],
                ['3. GitHub AST Code', state.user.ghConnected ? '6 Public Repos' : 'Disconnected', state.user.ghConnected ? '96%' : '0%'],
                ['4. AI Viva & ATS', `CMS ${computed.cmsScore} / ATS ${computed.atsScore}%`, `${state.vivaScore}%`],
              ].map(([title, sub, val]) => (
                <div key={title} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="text-xs font-semibold text-[#0F172A]">{title}</div>
                  <div className="text-[11px] text-[#475569] mt-0.5">{sub}</div>
                  <div className="font-mono text-xs font-bold text-[#059669] mt-1">{val}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100" aria-label={`Readiness gauge ${computed.readinessScore}%`}>
                <circle cx="50" cy="50" r="44" fill="none" stroke="#E2E8F0" strokeWidth="8" />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-extrabold text-[#0F172A] inline-flex items-center">
                  <AnimatedNumber value={computed.readinessScore} />%
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">Score</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-3 w-full">
              <AnimatedButton variant="outline" className="flex-1 text-xs" onClick={() => setModal('interview')}>
                Mock Interview
              </AnimatedButton>
              <AnimatedButton variant="outline" className="flex-1 text-xs" onClick={() => setModal('resume')}>
                Resume Viewer
              </AnimatedButton>
            </div>
          </div>
        </div>
      </GlowBorderCard>

      {/* 7:5 Cockpit Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2.5">
              <img src="/assets/tech-logos/cloud/github.svg" alt="GitHub" className="w-6 h-6" />
              <div>
                <div className="font-mono text-[11px] font-semibold uppercase text-[#2563EB]">
                  Code-Grounded Learning
                </div>
                <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">
                  GitHub Study Lab &amp; Repositories
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleGitHub}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <img src="/assets/tech-logos/cloud/github.svg" alt="" className="w-3.5 h-3.5" />
              {state.user.ghConnected ? `${state.user.githubHandle} · Synced` : 'Connect GitHub (1-Click)'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono text-[#475569]">
              <span>AST Language Breakdown</span>
              <span>TypeScript 48% · React 31% · Node/SQL 21%</span>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden flex bg-[#F1F5F9]">
              <div className="bg-[#2563EB]" style={{ width: '48%' }} />
              <div className="bg-[#0EA5E9]" style={{ width: '31%' }} />
              <div className="bg-[#059669]" style={{ width: '21%' }} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { repo: 'disheera-crm-api', lang: 'TypeScript', stars: 14, verified: 'AST Verified' },
              { repo: 'react-audit-workspace', lang: 'React + Vite', stars: 19, verified: 'AST Verified' },
              { repo: 'pg-vector-indexer', lang: 'PostgreSQL / Node', stars: 9, verified: lockedSkills.includes('PostgreSQL') ? 'Quiz Pending' : 'AST Verified' },
              { repo: 'docker-sre-lab', lang: 'Docker / Nginx', stars: 7, verified: 'Sprint Week 4' },
            ].map((r) => (
              <div key={r.repo} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[#2563EB]" />
                    {r.repo}
                  </span>
                  <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857]">
                    {r.verified}
                  </span>
                </div>
                <div className="text-[11px] text-[#475569]">{r.lang} · ★ {r.stars}</div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-[#0F172A] m-0">
                Real-Time Job Matches &amp; Bridge the Gap
              </h3>
              <button
                type="button"
                onClick={() => navigate('/jobs')}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Open Market Radar ({state.jobs.length}) &rarr;
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {state.jobs.slice(0, 2).map((job) => (
                <div key={job.id} className="p-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#0F172A]">{job.title}</div>
                    <div className="text-[#475569]">{job.company} · {job.match}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/jobs')}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] font-semibold cursor-pointer"
                  >
                    {state.appliedJobIds.includes(job.id) ? 'Applied ✓' : 'Apply'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="relative rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4 overflow-hidden">
            <BorderBeam size={150} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">
                Verified Skills &amp; Evidence Ledger
              </h2>
              <span className="font-mono text-xs font-semibold text-[#059669]">180d Currency</span>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {state.skills.map((s) => (
                <div key={s.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    {SKILL_LOGOS[s.name] ? (
                      <img src={SKILL_LOGOS[s.name]} alt={s.name} className="w-5 h-5 object-contain" />
                    ) : (
                      <Code2 className="w-4 h-4 text-[#2563EB]" />
                    )}
                    <div>
                      <span className="font-semibold text-[#0F172A]">{s.name}</span>
                      <span className="text-[#475569]"> · {s.level}</span>
                    </div>
                  </div>
                  {s.status === 'Verified' ? (
                    <span className="font-mono font-semibold text-[#059669]">{s.tier}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('/quiz')}
                      className="font-mono font-semibold text-[#D97706] hover:underline cursor-pointer"
                    >
                      {s.tier} &rarr;
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate(`/roadmap?track=${state.activeTrackKey}`)}
              className="min-h-[44px] w-full rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              Continue {state.activeTrackKey} Sprint &rarr;
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-[#0F172A] m-0">
                AI Resume Lab &amp; ATS Scorer
              </h3>
              <span className="font-mono text-sm font-bold text-[#059669]">{computed.atsScore}% ATS</span>
            </div>
            <div className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div className="h-full bg-[#059669]" style={{ width: `${computed.atsScore}%` }} />
            </div>
            <p className="text-xs text-[#475569] m-0">
              {computed.verifiedSkillCount} verified skills synced directly into your A4 LaTeX Resume.
            </p>
            <button
              type="button"
              onClick={() => navigate('/resume-builder')}
              className="min-h-[40px] w-full rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] cursor-pointer"
            >
              Open ATS Resume Builder &rarr;
            </button>
          </div>
        </div>
      </div>

      <ModalSheet open={modal === 'skills'} onClose={() => setModal(null)} kicker="COMPETENCY MANAGER · manageSkillsModal" title="Manage Skills & Verification Status">
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">
            Self-rating is locked. Add a skill and verify via 90-second Reality Check Quiz or GitHub AST.
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              placeholder="Add custom skill (e.g. Docker)"
              aria-label="Add custom skill"
              className="flex-1 min-h-[44px] px-3 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A]"
            />
            <AnimatedButton onClick={() => { if (!newSkill.trim()) return; addSkill(newSkill); setNewSkill(''); }}>
              Add Skill
            </AnimatedButton>
          </div>
          <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
            {state.skills.map((s) => (
              <div key={s.name} className="px-3.5 py-2.5 bg-white flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F172A] flex items-center gap-2">
                  {SKILL_LOGOS[s.name] && <img src={SKILL_LOGOS[s.name]} alt="" className="w-4 h-4" />}
                  {s.name}
                </span>
                <span className="font-mono text-[#475569]">{s.tier}</span>
              </div>
            ))}
          </div>
        </div>
      </ModalSheet>

      <ModalSheet
        open={modal === 'interview'}
        onClose={() => setModal(null)}
        kicker="AI VOICE CHAMBER · mockInterviewModal"
        title="Technical Scenario Mock Interview"
        footer={
          <button
            type="button"
            onClick={async () => {
              const s = await submitVivaDefense(interviewDraft);
              setInterviewFeedback(`STAR Rubric Updated cleanly: ${s}/100 recorded to Career Passport & Readiness Score.`);
            }}
            className="min-h-[44px] px-4 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
          >
            Submit Answer for STAR Rubric
          </button>
        }
      >
        <div className="space-y-4">
          {interviewFeedback && (
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46]">
              {interviewFeedback}
            </div>
          )}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="font-mono text-xs text-[#2563EB] font-semibold mb-1">PROMPT 1 OF 3 · ARCHITECTURE</div>
            <p className="text-sm font-semibold text-[#0F172A] m-0">
              How would you prevent race conditions when two users submit a roadmap verification webhook concurrently?
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              ['Technical Depth', `${state.vivaScore}/100`],
              ['System Design', '88/100'],
              ['STAR Clarity', '90/100'],
              ['Confidence', '89/100'],
            ].map(([k, v]) => (
              <div key={k} className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
                <div className="text-[#475569]">{k}</div>
                <div className="font-mono font-bold text-[#1D4ED8]">{v}</div>
              </div>
            ))}
          </div>
          <textarea rows={4} value={interviewDraft} onChange={(e) => setInterviewDraft(e.target.value)} aria-label="Mock interview answer" className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A]" />
        </div>
      </ModalSheet>

      <ModalSheet open={modal === 'certificate'} onClose={() => setModal(null)} kicker="ACCREDITATION SHEET · certificateModal" title="Disheera Verified Job-Ready Credential" size="xl">
        <div className="p-6 sm:p-8 rounded-2xl border-2 border-[#2563EB]/25 bg-white text-center space-y-4">
          <div className="flex items-center justify-center gap-2.5">
            <img src="/assets/logo.svg" alt="Disheera Seal" className="w-10 h-10 object-contain" />
            <div className="text-left">
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#2563EB]">
                Disheera Accreditation
              </div>
              <div className="font-heading text-sm font-bold text-[#0F172A]">Verified Institutional Ledger</div>
            </div>
          </div>
          <div className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
            Certificate of Job Readiness
          </div>
          <p className="text-sm text-[#334155] m-0">
            Awarded to <strong>{state.user.name}</strong> · CMS Score <strong className="font-mono text-[#2563EB]">{computed.cmsScore} / 1000</strong> · Readiness {computed.readinessScore}%
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-xs text-[#065F46]">
            <ShieldCheck className="w-4 h-4" /> Verify at disheera.site/verify?certId=DSH-2026-GHRCEM-{computed.cmsScore}
          </div>
        </div>
      </ModalSheet>

      <ModalSheet open={modal === 'resume'} onClose={() => setModal(null)} kicker="RESUME PREVIEW · resumeViewerModal" title="Synced ATS Resume Preview" size="lg">
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2 text-xs text-[#334155]">
            <div className="font-heading text-base font-bold text-[#0F172A]">{state.user.name} — Full-Stack Developer</div>
            <p className="m-0">{state.resumeSummary}</p>
            <p className="m-0 font-mono text-[#059669]">ATS Score: {computed.atsScore}% · Verified Skills: {state.skills.filter((s) => s.status === 'Verified').map((s) => s.name).join(', ')}</p>
          </div>
          <AnimatedButton onClick={() => { setModal(null); navigate('/resume-builder'); }}>
            Edit inside Resume Builder &rarr;
          </AnimatedButton>
        </div>
      </ModalSheet>

      <SubscriptionModal
        isOpen={showSubModal}
        onClose={() => setShowSubModal(false)}
        onSuccess={() => syncFromBackend()}
        currentDaysRemaining={state.subscription.daysRemaining}
        isPro={state.subscription.isActive}
      />
    </div>
  );
};

export default DashboardPage;
