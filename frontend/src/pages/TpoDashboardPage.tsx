import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet } from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import ModalSheet from '@/components/ui/ModalSheet';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import StatsCounter from '@/components/ui/StatsCounter';
import { api } from '@/services/api';
import { useDisheera, type CohortRow } from '@/state/DisheeraStore';

export const TpoDashboardPage: React.FC = () => {
  const { state, dispatchTpoCalibration } = useDisheera();
  const [dossierStudent, setDossierStudent] = useState<CohortRow | null>(null);
  const [naacModalOpen, setNaacModalOpen] = useState(false);
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [batchYear, setBatchYear] = useState<'2025' | '2026' | '2027'>('2026');
  const [copied, setCopied] = useState(false);
  const [csvDownloaded, setCsvDownloaded] = useState(false);
  const [liveBatchSize, setLiveBatchSize] = useState(1840);
  const [powQuotient, setPowQuotient] = useState(68.2);

  useEffect(() => {
    api
      .get(`/campus/tpo-analytics?batchYear=${batchYear}`)
      .then((res) => {
        const d = res?.data;
        if (d?.totalStudentsMonitored || d?.batchSize) setLiveBatchSize(d.totalStudentsMonitored || d.batchSize);
        if (d?.naacCriterion5Metrics?.handsOnProofOfWorkQuotient) {
          setPowQuotient(d.naacCriterion5Metrics.handsOnProofOfWorkQuotient);
        }
      })
      .catch(() => {});
  }, [batchYear]);

  const skillDeficits = [
    { skill: 'Docker & Containerization', deficit: state.tpoCalibrated ? '-18% Deficit' : '-43% Deficit', priority: state.tpoCalibrated ? 'Calibrated' : 'High Priority', pct: state.tpoCalibrated ? 18 : 43, tone: state.tpoCalibrated ? 'text-[#047857] bg-[#ECFDF5]' : 'text-[#BE123C] bg-[#FFE4E6]', bar: state.tpoCalibrated ? 'bg-[#059669]' : 'bg-[#E11D48]', logo: '/assets/tech-logos/cloud/docker.svg' },
    { skill: 'FastAPI & REST Services', deficit: state.tpoCalibrated ? '-14% Deficit' : '-32% Deficit', priority: state.tpoCalibrated ? 'Calibrated' : 'High Priority', pct: state.tpoCalibrated ? 14 : 32, tone: state.tpoCalibrated ? 'text-[#047857] bg-[#ECFDF5]' : 'text-[#BE123C] bg-[#FFE4E6]', bar: state.tpoCalibrated ? 'bg-[#059669]' : 'bg-[#E11D48]', logo: '/assets/tech-logos/languages/python.svg' },
    { skill: 'System Design & Caching', deficit: state.tpoCalibrated ? '-19% Deficit' : '-36% Deficit', priority: state.tpoCalibrated ? 'Calibrated' : 'High Priority', pct: state.tpoCalibrated ? 19 : 36, tone: state.tpoCalibrated ? 'text-[#047857] bg-[#ECFDF5]' : 'text-[#BE123C] bg-[#FFE4E6]', bar: state.tpoCalibrated ? 'bg-[#059669]' : 'bg-[#E11D48]', logo: '/assets/tech-logos/databases/postgresql.svg' },
    { skill: 'React & TypeScript State', deficit: state.tpoCalibrated ? '-9% Deficit' : '-24% Deficit', priority: state.tpoCalibrated ? 'On Track' : 'Medium Priority', pct: state.tpoCalibrated ? 9 : 24, tone: state.tpoCalibrated ? 'text-[#047857] bg-[#ECFDF5]' : 'text-[#B45309] bg-[#FEF3C7]', bar: state.tpoCalibrated ? 'bg-[#059669]' : 'bg-[#D97706]', logo: '/assets/tech-logos/frameworks/react.svg' },
  ];

  const visibleCohort = state.cohort.filter((r) => branchFilter === 'All' || r.branch.startsWith(branchFilter));

  const triggerCsvDownload = () => {
    const rows = [
      ['MaskedID', 'Student', 'Branch', 'CMS', 'VerifiedSkills', 'Status'],
      ...state.cohort.map((r) => [r.id, r.name, r.branch, String(r.cms), r.verified, r.status]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'NAAC_GHRCEM_C41234_2026.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setCsvDownloaded(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-11 h-11 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold uppercase text-[#2563EB]">
              <span>NAAC &amp; NIRF Criterion 5 Operating System</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">AISHE: {state.user.aishe}</span>
              <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]">Verified Institution</span>
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0 mt-0.5">{state.user.college}</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Graduating batch year"
            value={batchYear}
            onChange={(e) => setBatchYear(e.target.value as '2025' | '2026' | '2027')}
            className="min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] bg-white font-mono text-xs font-semibold text-[#0F172A]"
          >
            <option value="2025">2025 Batch</option>
            <option value="2026">2026 Batch</option>
            <option value="2027">2027 Batch</option>
          </select>
          <RadialGlowButton onClick={() => setNaacModalOpen(true)}>
            <FileSpreadsheet className="w-4 h-4" /> Export IQAC NAAC Report
          </RadialGlowButton>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Graduating Batch Size', value: liveBatchSize, suffix: '' },
          { label: 'Placement Readiness Index', value: state.tpoCalibrated ? 81 : 72, suffix: '%' },
          { label: 'NAAC Metric 5.2.1 Status', textValue: `Proof Quotient ${powQuotient}%` },
          { label: 'Verified Merit Passports', value: 294, suffix: '' },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#475569]">{k.label}</div>
            <div className="text-2xl font-extrabold text-[#0F172A] mt-1 font-mono">
              {'textValue' in k && k.textValue ? (
                <span className="text-[#047857]">{k.textValue}</span>
              ) : (
                <StatsCounter value={k.value || 0} suffix={k.suffix || ''} />
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 relative rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4 overflow-hidden">
          <BorderBeam size={160} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase text-[#2563EB]">Cohort Telemetry</div>
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">Module 1: Batch Skill Deficit Heatmap</h2>
            </div>
            <button type="button" onClick={dispatchTpoCalibration} className="min-h-[38px] px-3.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer">
              {state.tpoCalibrated ? 'Roadmap Calibration Dispatched ✓' : 'Dispatch Roadmap Calibration'}
            </button>
          </div>
          <div className="space-y-3.5">
            {skillDeficits.map((item) => (
              <div key={item.skill} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A] flex items-center gap-2">
                    <img src={item.logo} alt="" className="w-4 h-4" />
                    {item.skill}
                  </span>
                  <span className={`font-mono font-bold px-2 py-0.5 rounded ${item.tone}`}>{item.deficit} ({item.priority})</span>
                </div>
                <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div className={`h-full rounded-full transition-all duration-300 ${item.bar}`} style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <GlowBorderCard colorPreset="emerald" borderRadius="1rem" className="lg:col-span-4">
          <div className="p-6 space-y-4">
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase text-[#059669]">IQAC &amp; Accreditation</div>
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">Module 2: NAAC Analytics</h2>
              <p className="text-xs text-[#475569] mt-1 mb-0">Instant 1-click audit sheets formatted for IQAC and NAAC Peer Team inspections.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between">
              <span className="text-xs font-bold text-[#1E3A8A]">NAAC Metric 5.2.1</span>
              <span className="font-mono text-sm font-extrabold text-[#2563EB]">{state.tpoCalibrated ? '81.4% Verified' : '74.2% Verified'}</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between">
              <span className="text-xs font-bold text-[#065F46]">NAAC Metric 5.1.4</span>
              <span className="font-mono text-sm font-extrabold text-[#059669]">98.1% Covered</span>
            </div>
            <AnimatedButton className="w-full" onClick={() => setNaacModalOpen(true)}>Export IQAC NAAC Report (PDF &amp; Excel)</AnimatedButton>
          </div>
        </GlowBorderCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-[#0F172A] m-0">Module 4: Student Cohort Management</h2>
            <AnimatedTabs
              activeTab={branchFilter}
              onChange={(b) => setBranchFilter(b)}
              variant="pill"
              tabs={['All', 'CSE', 'IT', 'AI & DS', 'E&TC'].map((br) => ({ id: br, label: br }))}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-mono">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">CMS Score</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {visibleCohort.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{r.name} <span className="font-mono text-[#475569]">#{r.id}</span></td>
                    <td className="py-3 px-4 text-[#475569]">{r.branch}</td>
                    <td className="py-3 px-4 font-mono font-bold text-[#2563EB]">{r.cms}</td>
                    <td className="py-3 px-4">
                      <button type="button" onClick={() => setDossierStudent(r)} className="min-h-[36px] px-3 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] font-semibold hover:bg-[#EFF6FF] cursor-pointer">
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
            <h2 className="font-heading text-base font-bold text-[#0F172A] m-0">Student Batch Onboarding Link (Auto-Mapping Active)</h2>
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#0F172A] break-all">
              https://disheera.site/register?college=GHRCEM2026
            </div>
            <AnimatedButton className="w-full" onClick={() => { navigator.clipboard?.writeText('https://disheera.site/register?college=GHRCEM2026').catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Invite Link Copied' : 'Copy Campus Invite URL'}
            </AnimatedButton>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
            <h2 className="font-heading text-base font-bold text-[#0F172A] m-0">Module 3: Corporate Recruitment Drives &amp; Radar</h2>
            <div className="space-y-2 text-xs">
              {[
                ['Razorpay · Campus SDE Drive', '118 Eligible (CMS >= 780)'],
                ['Persistent Systems · Full-Stack', '184 Eligible (React + SQL)'],
                ['TCS Digital · Cloud SRE', '142 Eligible (Docker Sprint)'],
              ].map(([co, cnt]) => (
                <div key={co} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A]">{co}</span>
                  <span className="font-mono text-[#059669] font-bold">{cnt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ModalSheet open={Boolean(dossierStudent)} onClose={() => setDossierStudent(null)} kicker="STUDENT DOSSIER POPUP" title={dossierStudent ? `${dossierStudent.name} · #${dossierStudent.id}` : 'Dossier'}>
        {dossierStudent && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">Technical Depth: <strong>9.6 / 10</strong></div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">Code Authenticity: <strong>10.0 / 10</strong></div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">Problem Solving: <strong>9.4 / 10</strong></div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">CMS Total: <strong className="font-mono text-[#2563EB]">{dossierStudent.cms} / 1000</strong></div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={naacModalOpen}
        onClose={() => setNaacModalOpen(false)}
        kicker="IQAC ACCREDITATION · AISHE C-41234"
        title="IQAC NAAC Metric 5.2.1 & 5.1.4 Audit Package"
        footer={<AnimatedButton onClick={triggerCsvDownload}><Download className="w-4 h-4" /> Download Verified NAAC CSV</AnimatedButton>}
      >
        <div className="space-y-3 text-xs text-[#334155]">
          <p className="m-0">Ready to download standardized NAAC Criterion 5 workbook with masked student IDs and verified CMS benchmarks.</p>
          <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-[#065F46]">
            NAAC_GHRCEM_C41234_2026.csv · {state.cohort.length} Sampled Masked Rows {csvDownloaded ? '· Downloaded ✓' : ''}
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};

export default TpoDashboardPage;
