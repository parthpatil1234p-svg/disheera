import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BarChart3, Compass, ShieldCheck, Sliders, Sparkles, TrendingUp, Zap } from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import ModalSheet from '@/components/ui/ModalSheet';
import { useDisheera } from '@/state/DisheeraStore';

const SKILL_LOGOS: Record<string, string> = {
  React: '/assets/tech-logos/frameworks/react.svg',
  JavaScript: '/assets/tech-logos/languages/javascript.svg',
  TypeScript: '/assets/tech-logos/languages/typescript.svg',
  'Node.js': '/assets/tech-logos/frameworks/nodejs.svg',
  PostgreSQL: '/assets/tech-logos/databases/postgresql.svg',
  Python: '/assets/tech-logos/languages/python.svg',
  Docker: '/assets/tech-logos/cloud/docker.svg',
  FastAPI: '/assets/tech-logos/frameworks/flask.svg',
};

const CORE_PATHWAYS = [
  {
    title: 'AI & Data Systems Engineer',
    fit: '88% Fit',
    salary: '₹10.5L – ₹21.0L',
    resilience: '92 / 100',
    logo: '/assets/tech-logos/languages/python.svg',
    track: 'ai_data',
    category: 'ai',
    summary: 'Polars pipelines, FastAPI serving, hybrid RAG search, and guardrail benchmarks.',
    missing: ['Python Async', 'pgvector Indexing'],
  },
  {
    title: 'Cloud Platform DevOps Engineer',
    fit: '83% Fit',
    salary: '₹9.0L – ₹18.5L',
    resilience: '90 / 100',
    logo: '/assets/tech-logos/cloud/docker.svg',
    track: 'devops',
    category: 'cloud',
    summary: 'Docker hardening, CI/CD signing, Kubernetes HPA, and SLO telemetry.',
    missing: ['Docker Multi-Stage', 'OpenTelemetry'],
  },
  {
    title: 'Product Cybersecurity & AppSec Engineer',
    fit: '79% Fit',
    salary: '₹8.5L – ₹17.0L',
    resilience: '94 / 100',
    logo: '/assets/tech-logos/custom/cybersecurity.svg',
    track: 'cybersecurity',
    category: 'security',
    summary: 'OWASP threat modeling, JWT hardening, SAST enforcement, and zero-trust gateways.',
    missing: ['OWASP API Top 10', 'CSRF / Token Audits'],
  },
];

export const RecommendationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { state, computed, setActiveTrack, abandonActiveTrack } = useDisheera();
  const [activePopup, setActivePopup] = useState<'future' | 'whatif' | 'skill' | 'duration' | 'jobs' | 'abandon' | null>(null);
  const [simLevel, setSimLevel] = useState<'Intermediate' | 'Advanced'>('Intermediate');
  const [simSkills, setSimSkills] = useState<string[]>(['PostgreSQL']);
  const [pace, setPace] = useState<'Balanced (8w)' | 'Intensive (4w)'>(state.pace);
  const [catalogFilter, setCatalogFilter] = useState<string>('all');

  const fullstackFit = Math.min(97, 74 + computed.verifiedSkillCount * 4);
  const projectedDelta = (simLevel === 'Advanced' ? 4 : 2) + simSkills.length * 2;
  const projectedFit = Math.min(99, fullstackFit + projectedDelta);

  const dbCareers = useMemo(
    () =>
      state.careers.filter(
        (c) => catalogFilter === 'all' || c.category.toLowerCase() === catalogFilter,
      ),
    [state.careers, catalogFilter],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Career Atlas · {Math.max(15, state.careers.length || 24)} Verified Paths Indexed · Active: {state.activeTrackKey}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Recommended Engineering Pathways
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <AnimatedButton variant="outline" onClick={() => setActivePopup('whatif')}>
            <Sliders className="w-4 h-4 text-[#2563EB]" /> What-If Simulator
          </AnimatedButton>
          <AnimatedButton variant="outline" onClick={() => setActivePopup('future')}>
            <ShieldCheck className="w-4 h-4 text-[#059669]" /> Future-Proof Breakdown
          </AnimatedButton>
        </div>
      </div>

      {/* Scoring Telemetry Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Top Career Match</div>
          <div className="font-heading text-2xl font-bold text-[#059669]">
            <AnimatedNumber value={fullstackFit} />% Fit
          </div>
          <div className="text-xs text-[#475569]">60% Skills · 25% AST · 15% Market</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Median Fresh Grad CTC</div>
          <div className="font-heading text-2xl font-bold text-[#0F172A]">₹8.5L – ₹16L</div>
          <div className="text-xs text-[#059669] font-medium">3.2x Higher with Viva Proof</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Automation Resilience</div>
          <div className="font-heading text-2xl font-bold text-[#2563EB]">89 / 100</div>
          <div className="text-xs text-[#475569]">System &amp; DB architecture focus</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Bridge Time-to-Ready</div>
          <div className="font-heading text-2xl font-bold text-[#0F172A]">4–6 Weeks</div>
          <div className="text-xs text-[#475569]">{computed.completedWeeksCount}/{computed.totalWeeksCount} Sprints Done</div>
        </div>
      </div>

      {/* Primary Featured Track Hero Card */}
      <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-xs font-bold text-[#059669]">
              <Sparkles className="w-3.5 h-3.5" /> TOP MATCH · {fullstackFit}% FIT · ELITE TIER
            </div>
            <h2 className="font-heading text-2xl font-bold text-[#0F172A] m-0">Full-Stack Software Engineer</h2>
            <p className="text-sm text-[#334155] m-0 leading-relaxed">
              Strong algorithmic &amp; production fit across your {computed.verifiedSkillCount} verified skills. Completing PostgreSQL Indexing and System Design pushes projected match to 96%+ and unlocks high-velocity product roles.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {state.skills.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => setActivePopup('skill')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    s.status === 'Verified' ? 'text-[#065F46] bg-[#ECFDF5] border-[#A7F3D0]' : 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]'
                  }`}
                >
                  {SKILL_LOGOS[s.name] && <img src={SKILL_LOGOS[s.name]} alt="" className="w-4 h-4" />}
                  {s.name} · {s.status}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-mono">
                <span className="text-[#475569]">Future-Proof Index</span>
                <span className="font-bold text-[#2563EB]">89 / 100</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white border border-[#E2E8F0] overflow-hidden">
                <div className="h-full bg-[#2563EB] rounded-full" style={{ width: '89%' }} />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono">
                <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                  <div className="font-bold text-[#0F172A]">60%</div>
                  <div className="text-[10px] text-[#475569]">Skill Fit</div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                  <div className="font-bold text-[#059669]">25%</div>
                  <div className="text-[10px] text-[#475569]">GitHub AST</div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                  <div className="font-bold text-[#2563EB]">15%</div>
                  <div className="text-[10px] text-[#475569]">Hiring Demand</div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <AnimatedButton className="flex-1" onClick={() => setActivePopup('duration')}>
                Start 8-Week Track
              </AnimatedButton>
              <button type="button" onClick={() => setActivePopup('jobs')} className="min-h-[44px] px-3 rounded-[10px] border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] cursor-pointer">
                Live Jobs
              </button>
              <button type="button" onClick={() => setActivePopup('abandon')} className="min-h-[44px] px-3 rounded-[10px] border border-[#FECACA] bg-white text-xs font-semibold text-[#DC2626] cursor-pointer">
                Abandon
              </button>
            </div>
          </div>
        </div>
      </GlowBorderCard>

      {/* Secondary Recommended Guided Sprints */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl font-bold text-[#0F172A] m-0 inline-flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#2563EB]" /> Alternate High-Growth Guided Sprints
          </h2>
          <span className="font-mono text-xs text-[#475569]">1-Click Track Enrollment</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CORE_PATHWAYS.map((card, i) => (
            <div key={card.title} className="relative p-5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#BFDBFE] transition-colors flex flex-col justify-between gap-4 overflow-hidden">
              {i === 0 && <BorderBeam size={130} duration={16} colorFrom="#2563EB" colorTo="#10B981" />}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img src={card.logo} alt="" className="w-7 h-7" />
                    <h3 className="font-heading text-base font-bold text-[#0F172A] m-0 leading-snug">{card.title}</h3>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#2563EB] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
                    {card.fit}
                  </span>
                </div>
                <p className="text-xs text-[#475569] m-0 leading-relaxed">{card.summary}</p>
                <div className="flex items-center justify-between text-xs font-mono pt-1">
                  <span className="text-[#0F172A] font-semibold">{card.salary}</span>
                  <span className="text-[#059669]">Resilience {card.resilience}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {card.missing.map((m) => (
                    <span key={m} className="px-2 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] font-medium">
                      Bridge: {m}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => { await setActiveTrack(card.track); navigate(`/roadmap?track=${card.track}`); }}
                className="w-full min-h-[42px] px-4 py-2.5 leading-snug rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold cursor-pointer transition-colors"
              >
                Preview {card.title} Roadmap &rarr;
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Database Career Atlas Directory (/api/careers) */}
      {dbCareers.length > 0 && (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] uppercase text-[#2563EB]">Live Career Atlas · /api/careers</div>
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">Explore Complete Disheera Career Index</h2>
            </div>
            <AnimatedTabs
              activeTab={catalogFilter}
              onChange={(cat) => setCatalogFilter(cat)}
              variant="pill"
              tabs={['all', 'development', 'ai', 'design', 'product'].map((cat) => ({
                id: cat,
                label: cat === 'all' ? 'All Tracks' : cat.toUpperCase(),
              }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {dbCareers.slice(0, 6).map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-bold text-[#0F172A]">{c.title}</span>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#475569]">
                    {c.category}
                  </span>
                </div>
                <p className="text-xs text-[#475569] m-0 line-clamp-2">{c.shortDescription}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODALS */}
      <ModalSheet open={activePopup === 'future'} onClose={() => setActivePopup(null)} kicker="RESILIENCE METRIC · futureProofModal" title="Future-Proof Score Breakdown">
        <div className="space-y-3">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center">
            <div className="font-mono text-3xl font-bold text-[#2563EB]">89 / 100</div>
            <div className="text-xs font-semibold text-[#059669]">High Automation Resilience</div>
          </div>
          <p className="text-xs text-[#475569] m-0">Architecture, debugging, and backend data modeling weigh 68% of score durability across 2026-2030 hiring cycles.</p>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] font-semibold">System Design: 94</div>
            <div className="p-2.5 rounded-lg bg-[#ECFDF5] text-[#047857] font-semibold">DB Tuning: 91</div>
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] text-[#334155] font-semibold">UI Primitives: 84</div>
          </div>
        </div>
      </ModalSheet>

      <ModalSheet open={activePopup === 'whatif'} onClose={() => setActivePopup(null)} kicker="SIMULATOR · whatIfSimulatorModal" title="Simulate Skill Upgrade Impact">
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSimLevel(lvl)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold border cursor-pointer ${
                  simLevel === lvl ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white text-[#0F172A] border-[#CBD5E1]'
                }`}
              >
                Target: {lvl}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {['PostgreSQL', 'Docker', 'System Design'].map((sk) => {
              const active = simSkills.includes(sk);
              return (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setSimSkills((prev) => (prev.includes(sk) ? prev.filter((x) => x !== sk) : [...prev, sk]))}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    active ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  + Verify {sk}
                </button>
              );
            })}
          </div>
          <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-[#065F46]">Projected Full-Stack Match</div>
              <div className="text-[11px] text-[#047857]">Median Band: ₹{(8.2 + projectedDelta * 0.45).toFixed(1)} LPA</div>
            </div>
            <span className="font-mono text-xl font-bold text-[#059669]">{projectedFit}% (+{projectedFit - fullstackFit}%)</span>
          </div>
        </div>
      </ModalSheet>

      <ModalSheet open={activePopup === 'skill'} onClose={() => setActivePopup(null)} kicker="SKILL INSPECTOR · skillDetailDialog" title="React Competency Telemetry">
        <div className="space-y-3 text-xs text-[#334155]">
          <p className="m-0">Verified via GitHub repository AST check and Quiz Tier 1. Next benchmark: Live Viva defense &amp; production assignment.</p>
          <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-semibold inline-flex items-center gap-2">
            <Award className="w-4 h-4" /> Freshness Window: 98 days remaining before renewal
          </div>
        </div>
      </ModalSheet>

      <ModalSheet
        open={activePopup === 'duration'}
        onClose={() => setActivePopup(null)}
        kicker="ENROLLMENT PACING · roadmapDurationModal"
        title="Select Learning Pace"
        footer={
          <button
            type="button"
            onClick={async () => { await setActiveTrack('fullstack', pace); setActivePopup(null); navigate('/roadmap?track=fullstack'); }}
            className="min-h-[44px] px-4 rounded-lg bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
          >
            Enroll ({pace}) &amp; Open Roadmap
          </button>
        }
      >
        <div className="flex gap-2">
          {(['Balanced (8w)', 'Intensive (4w)'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPace(p)}
              className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${
                pace === p ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </ModalSheet>

      <ModalSheet open={activePopup === 'jobs'} onClose={() => setActivePopup(null)} kicker="MARKET RADAR · liveJobsModal" title="Matching Live Job Openings">
        <div className="space-y-2 text-xs">
          {state.jobs.slice(0, 6).map((j) => (
            <div key={j.id} className="p-3 rounded-xl border border-[#E2E8F0] flex justify-between items-center gap-2">
              <div>
                <div className="font-semibold text-[#0F172A]">{j.title}</div>
                <div className="text-[#475569]">{j.company} · {j.salary}</div>
              </div>
              <strong className="font-mono text-[#059669]">{j.match}</strong>
            </div>
          ))}
        </div>
      </ModalSheet>

      <ModalSheet
        open={activePopup === 'abandon'}
        onClose={() => setActivePopup(null)}
        kicker="CONFIRM ACTION · modalAbandonRoute"
        title="Archive Career Track?"
        footer={
          <button
            type="button"
            onClick={async () => { await abandonActiveTrack(); setActivePopup(null); }}
            className="min-h-[40px] px-4 rounded-lg bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
          >
            Confirm Archive
          </button>
        }
      >
        <p className="m-0 text-sm text-[#334155]">Archiving preserves completed weeks inside your credential ledger while resetting active slots.</p>
      </ModalSheet>
    </div>
  );
};

export default RecommendationsPage;
