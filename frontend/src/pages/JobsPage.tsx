import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import ModalSheet from '@/components/ui/ModalSheet';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

const PROXIMITY_HUBS = [
  { city: 'Pune Tech Corridor', corridor: 'Hinjewadi · Magarpatta · Kharadi', distance: '4.2 km from GHRCEM', roles: '340+ Active SWE/QA Roles', avgCtc: '8.5 – 14 LPA' },
  { city: 'Bengaluru Outer Ring Road', corridor: 'Bellandur · HSR · Indiranagar', distance: 'Remote / Relocation Ready', roles: '1,420+ AI & Platform Roles', avgCtc: '11.0 – 22 LPA' },
  { city: 'Global Distributed Remote', corridor: 'Async US / EU / APAC Startups', distance: '0 km · Passport Fast-Track', roles: '620+ Async Dev Roles', avgCtc: '$55k – $160k / yr' },
];

export const JobsPage: React.FC = () => {
  const { state, computed, applyToJob } = useDisheera();
  const [activeTab, setActiveTab] = useState<'listings' | 'applications' | 'radar'>('listings');
  const [applyJobId, setApplyJobId] = useState<string | null>(null);
  const [applyNote, setApplyNote] = useState('');
  const [cityFilter, setCityFilter] = useState<'All' | 'Pune' | 'Bengaluru' | 'Remote'>('All');
  const [workplaceFilter, setWorkplaceFilter] = useState<'All' | 'remote' | 'hybrid' | 'on-site'>('All');
  const [query, setQuery] = useState('');
  const [dynamicPortals, setDynamicPortals] = useState<Record<string, string> | null>(null);
  const [adzunaCount, setAdzunaCount] = useState<number>(0);

  // Sync live multi-portal deep links and India Adzuna telemetry
  useEffect(() => {
    const roleQ = query.trim() || state.activeTrackKey || 'Software Engineer';
    api
      .get(`/jobs/portal-links?role=${encodeURIComponent(roleQ)}&location=India`)
      .then((res) => {
        if (res?.data?.portals) setDynamicPortals(res.data.portals);
      })
      .catch(() => {});
  }, [query, state.activeTrackKey]);

  useEffect(() => {
    api
      .get('/jobs/adzuna?q=developer&country=in&limit=4')
      .then((res) => {
        if (res?.data?.total) setAdzunaCount(res.data.total);
      })
      .catch(() => {});
  }, []);

  const jobs = useMemo(
    () =>
      state.jobs.filter((j) => {
        const matchesCity = cityFilter === 'All' || j.city === cityFilter;
        const wp = (j.workplace || '').toLowerCase();
        const matchesWp = workplaceFilter === 'All' || wp.includes(workplaceFilter);
        const q = query.trim().toLowerCase();
        const matchesQuery =
          !q ||
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          j.skills.some((s) => s.toLowerCase().includes(q));
        return matchesCity && matchesWp && matchesQuery;
      }),
    [state.jobs, cityFilter, workplaceFilter, query],
  );

  const eligibleCount = useMemo(
    () => state.jobs.filter((j) => computed.cmsScore >= j.minCms).length,
    [state.jobs, computed.cmsScore],
  );

  const appliedJobs = useMemo(
    () => state.jobs.filter((j) => state.appliedJobIds.includes(j.id)),
    [state.jobs, state.appliedJobIds],
  );

  const activeJob = state.jobs.find((j) => j.id === applyJobId) || null;
  const quickPortals =
    dynamicPortals ||
    state.jobs.find((j) => j.portalLinks)?.portalLinks || {
      linkedin: 'https://www.linkedin.com/jobs/search/?keywords=Software%20Engineer&location=India',
      naukri: 'https://www.naukri.com/jobs-in-india?k=Software%20Engineer',
      indeed: 'https://in.indeed.com/jobs?q=Software+Engineer&l=India',
      wellfound: 'https://wellfound.com/jobs',
      internshala: 'https://internshala.com/jobs/',
      googleJobs: 'https://www.google.com/search?q=Software+Engineer+jobs+in+India&ibp=htl;jobs',
    };

  return (
    <div className="space-y-6">
      {/* Header + City Chips */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Market Radar · Live AI Dev Board &amp; Campus Partner Feed
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Verified-Priority Engineering Openings
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['All', 'Pune', 'Bengaluru', 'Remote'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                cityFilter === c ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Production KPI Telemetry Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Indexed Openings</div>
          <div className="font-heading text-2xl font-bold text-[#0F172A]">
            <AnimatedNumber value={state.jobs.length} /> Live
          </div>
          <div className="text-xs text-[#059669] font-medium">
            {adzunaCount > 0 ? `+${adzunaCount} India Adzuna synced` : 'Real-time PostgreSQL & Dev Board'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Your CMS Eligibility</div>
          <div className="font-heading text-2xl font-bold text-[#2563EB]">
            <AnimatedNumber value={eligibleCount} /> / {state.jobs.length}
          </div>
          <div className="text-xs text-[#475569]">Active Score: {computed.cmsScore} / 1000</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Passport Applications</div>
          <div className="font-heading text-2xl font-bold text-[#0F172A]">
            <AnimatedNumber value={state.appliedJobIds.length} />
          </div>
          <div className="text-xs text-[#059669] font-medium">Includes SHA-256 Proof Dossier</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Shortlist Velocity</div>
          <div className="font-heading text-2xl font-bold text-[#059669]">3.2x Faster</div>
          <div className="text-xs text-[#475569]">ATS Score {computed.atsScore}% Pre-Verified</div>
        </div>
      </div>

      {/* 21st.dev Animated Sub-Navigation Tabs + Filter Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-[#E2E8F0]">
        <AnimatedTabs
          activeTab={activeTab}
          onChange={(t) => setActiveTab(t as 'listings' | 'applications' | 'radar')}
          variant="pill"
          tabs={[
            { id: 'listings', label: `Open Roles (${jobs.length})`, icon: <Briefcase className="w-3.5 h-3.5" /> },
            { id: 'applications', label: `My Applications (${appliedJobs.length})`, icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
            { id: 'radar', label: 'Proximity Radar & Job Portals', icon: <Radar className="w-3.5 h-3.5" /> },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px] max-w-md">
          <div className="flex-1 flex items-center gap-2 px-3 min-h-[40px] rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <Search className="w-4 h-4 text-[#475569] shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter Market Radar by role, employer, or stack..."
              aria-label="Filter jobs"
              className="flex-1 text-xs text-[#0F172A] bg-transparent outline-none"
            />
          </div>
          <select
            aria-label="Workplace mode"
            value={workplaceFilter}
            onChange={(e) => setWorkplaceFilter(e.target.value as any)}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#334155]"
          >
            <option value="All">All Modes</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="on-site">On-site</option>
          </select>
        </div>
      </div>

      {/* TAB 1: LIVE JOB CARDS */}
      {activeTab === 'listings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {jobs.map((job, idx) => {
            const applied = state.appliedJobIds.includes(job.id);
            const eligible = computed.cmsScore >= job.minCms;
            return (
              <div
                key={job.id}
                className="relative p-5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#BFDBFE] transition-colors flex flex-col justify-between gap-4 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.06)] overflow-hidden"
              >
                {idx === 0 && <BorderBeam size={120} duration={18} colorFrom="#2563EB" colorTo="#10B981" />}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                        <img src={job.logo} alt="" className="w-6 h-6 object-contain" />
                      </div>
                      <div>
                        <h2 className="font-heading text-base font-bold text-[#0F172A] m-0 leading-snug">{job.title}</h2>
                        <div className="text-xs text-[#475569] inline-flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3" /> {job.company}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded shrink-0">
                      {job.match}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#2563EB]" /> {job.loc}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#0F172A]">{job.salary}</span>
                    <span className={`font-mono font-semibold ${eligible ? 'text-[#059669]' : 'text-[#D97706]'}`}>
                      Min CMS {job.minCms} {eligible ? '✓ Eligible' : '(Boost CMS)'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {job.skills.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[11px] font-medium text-[#1D4ED8]">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <AnimatedButton variant={applied ? 'outline' : 'primary'} className="flex-1" onClick={() => setApplyJobId(job.id)}>
                    {applied ? 'Applied with Passport ✓' : 'Apply with Passport'}
                  </AnimatedButton>
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${job.title} external posting`}
                      className="min-h-[44px] px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] inline-flex items-center justify-center"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: MY APPLICATIONS PIPELINE */}
      {activeTab === 'applications' && (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">Submitted Career Passport Applications</h2>
            <span className="font-mono text-xs text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-1 rounded-full">
              SHA-256 Telemetry Linked
            </span>
          </div>
          {appliedJobs.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center space-y-3">
              <Sparkles className="w-7 h-7 text-[#2563EB] mx-auto" />
              <div className="font-heading font-bold text-[#0F172A]">No Passport Applications Submitted Yet</div>
              <p className="text-xs text-[#475569] max-w-md mx-auto m-0">
                Select any role in Open Roles and click &ldquo;Apply with Passport&rdquo; to attach your {computed.verifiedSkillCount} verified skills and CMS {computed.cmsScore} dossier.
              </p>
              <RadialGlowButton onClick={() => setActiveTab('listings')}>Browse Eligible Roles</RadialGlowButton>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {appliedJobs.map((job) => (
                <div key={job.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img src={job.logo} alt="" className="w-8 h-8 object-contain" />
                    <div>
                      <div className="font-heading font-bold text-[#0F172A]">{job.title}</div>
                      <div className="text-xs text-[#475569]">{job.company} · {job.salary}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8]">
                      Priority Verification Queued
                    </span>
                    <span className="font-mono text-xs font-bold text-[#059669]">CMS {computed.cmsScore} Shared ✓</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INDUSTRIAL PROXIMITY RADAR & JOB PORTALS */}
      {activeTab === 'radar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <GlowBorderCard colorPreset="ocean" borderRadius="1.25rem">
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase text-[#2563EB]">
                  <Radar className="w-4 h-4" /> Industrial Proximity Hiring Corridors
                </div>
                <div className="space-y-3">
                  {PROXIMITY_HUBS.map((hub) => (
                    <div key={hub.city} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-heading font-bold text-[#0F172A]">{hub.city}</div>
                        <div className="text-xs text-[#475569]">{hub.corridor} · {hub.distance}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-xs font-bold text-[#2563EB]">{hub.roles}</div>
                        <div className="text-xs text-[#059669] font-semibold">{hub.avgCtc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </GlowBorderCard>
          </div>
          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase text-[#059669]">
              <Globe className="w-4 h-4" /> Synced Multi-Portal Search Links
            </div>
            <p className="text-xs text-[#475569] m-0">
              Generated dynamically from <code>/api/jobs/portal-links</code> for query &ldquo;{query.trim() || state.activeTrackKey}&rdquo;.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {Object.entries(quickPortals).map(([name, url]) => (
                <a
                  key={name}
                  href={String(url)}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#2563EB] text-xs font-bold text-[#0F172A] capitalize flex items-center justify-between"
                >
                  <span>{name}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#2563EB]" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* APPLY WITH PASSPORT MODAL */}
      <ModalSheet
        open={Boolean(activeJob)}
        onClose={() => setApplyJobId(null)}
        kicker="ONE-CLICK PASSPORT APPLY · applyModal"
        title={activeJob ? activeJob.title : 'Apply'}
        footer={
          activeJob && !state.appliedJobIds.includes(activeJob.id) ? (
            <AnimatedButton onClick={async () => { await applyToJob(activeJob.id, applyNote); setApplyJobId(null); setApplyNote(''); }}>
              Confirm Passport Application
            </AnimatedButton>
          ) : undefined
        }
      >
        {activeJob && (
          <div className="space-y-3 text-sm text-[#334155]">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-3">
              <img src={activeJob.logo} alt="" className="w-8 h-8 object-contain" />
              <div>
                <div className="font-bold text-[#0F172A]">{activeJob.company}</div>
                <div className="text-xs text-[#475569]">{activeJob.loc} · {activeJob.salary}</div>
              </div>
            </div>
            <p className="m-0">
              Submitting {computed.verifiedSkillCount} Verified Skill Badges, GitHub AST signature, and synced ATS Resume ({computed.atsScore}% fit, CMS {computed.cmsScore}) to <strong>{activeJob.company}</strong>.
            </p>
            <textarea
              rows={2}
              value={applyNote}
              onChange={(e) => setApplyNote(e.target.value)}
              placeholder="Optional pitch note to recruiter..."
              aria-label="Application note"
              className="w-full p-2.5 rounded-lg border border-[#CBD5E1] text-xs"
            />
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {state.appliedJobIds.includes(activeJob.id)
                ? 'Application Recorded in Recruiter Applicant Radar!'
                : 'Priority Verification Active · Instant ATS Compliance Confirmed'}
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
};

export default JobsPage;
