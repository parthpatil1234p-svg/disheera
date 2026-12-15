import React, { useState } from 'react';
import { Check, Code, Copy, Download, FileText, Plus, Sparkles, Trash2 } from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import ModalSheet from '@/components/ui/ModalSheet';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import { TransitionPanel } from '@/components/ui/TransitionPanel';
import { useDisheera } from '@/state/DisheeraStore';

const SKILL_LOGOS: Record<string, string> = {
  React: '/assets/tech-logos/frameworks/react.svg',
  JavaScript: '/assets/tech-logos/languages/javascript.svg',
  TypeScript: '/assets/tech-logos/languages/typescript.svg',
  'Node.js': '/assets/tech-logos/frameworks/nodejs.svg',
  PostgreSQL: '/assets/tech-logos/databases/postgresql.svg',
  Docker: '/assets/tech-logos/cloud/docker.svg',
};

export const ResumeStudioPage: React.FC = () => {
  const { state, computed, setResumeSummary, setResumeBullets, applyAiBulletEnhancement } = useDisheera();
  const [modal, setModal] = useState<'improve' | 'jobmatch' | null>(null);
  const [template, setTemplate] = useState<'ats_simple' | 'modern' | 'latex'>('ats_simple');
  const [editorTab, setEditorTab] = useState<'summary' | 'bullets' | 'education'>('summary');
  const [newBullet, setNewBullet] = useState('');
  const [degreeText, setDegreeText] = useState('Bachelor of Technology in Computer Science & Engineering');
  const [gradYear, setGradYear] = useState('2023 – 2027 (Expected CGPA: 8.9/10)');
  const [projectTitle, setProjectTitle] = useState('Disheera Career GPS — Verification & Assessment Engine');
  const [projectStack, setProjectStack] = useState('TypeScript, React, Node.js, PostgreSQL, Prisma, Docker');
  const [latexCopied, setLatexCopied] = useState(false);
  const [jdText, setJdText] = useState('Looking for Full-Stack Engineer skilled in TypeScript, React, Express, Zod, PostgreSQL, and Docker.');

  const verifiedSkills = state.skills.filter((s) => s.status === 'Verified');
  const jdWords = ['TypeScript', 'React', 'Node.js', 'Express', 'PostgreSQL', 'Docker', 'Python'];
  const resumeBlob = `${state.resumeSummary} ${state.resumeBullets.join(' ')} ${verifiedSkills.map((s) => s.name).join(' ')}`.toLowerCase();
  const matchedKeywords = jdWords.filter((k) => jdText.toLowerCase().includes(k.toLowerCase()) && resumeBlob.includes(k.toLowerCase()));
  const targetKeywords = jdWords.filter((k) => jdText.toLowerCase().includes(k.toLowerCase()));
  const missingKeywords = targetKeywords.filter((k) => !matchedKeywords.includes(k));
  const matchScore = targetKeywords.length > 0 ? Math.min(99, Math.round((matchedKeywords.length / targetKeywords.length) * 100)) : computed.atsScore;

  const handleCopyLatex = () => {
    const tex = `% Disheera Verified LaTeX Resume — ${state.user.name}
\\documentclass[letterpaper,11pt]{article}
\\begin{document}
\\section*{${state.user.name}}
Verified Passport: https://disheera.site/verify?certId=DSH-2026-${computed.cmsScore} \\\\
\\textbf{Summary:} ${state.resumeSummary}
\\section*{Education}
${state.user.college} — ${degreeText} (${gradYear})
\\section*{Technical Skills}
${verifiedSkills.map((s) => s.name).join(', ')}
\\section*{Experience \\& Verified Projects}
\\begin{itemize}
${state.resumeBullets.map((b) => `  \\item ${b}`).join('\n')}
\\end{itemize}
\\end{document}`;
    navigator.clipboard.writeText(tex);
    setLatexCopied(true);
    setTimeout(() => setLatexCopied(false), 2500);
  };

  const addBullet = () => {
    const clean = newBullet.trim();
    if (!clean) return;
    setResumeBullets([...state.resumeBullets, clean]);
    setNewBullet('');
  };

  return (
    <div className="space-y-6">
      {/* Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              ATS LaTeX Studio · Synced With Career Passport ({computed.verifiedSkillCount} Verified Skills)
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              AI Resume Builder &amp; ATS Job Matcher
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AnimatedTabs
            activeTab={template}
            onChange={(id) => setTemplate(id as 'ats_simple' | 'modern' | 'latex')}
            variant="pill"
            tabs={[
              { id: 'ats_simple', label: 'ATS Simple' },
              { id: 'modern', label: 'Modern' },
              { id: 'latex', label: 'LaTeX Clean' },
            ]}
          />
          <AnimatedButton variant="outline" onClick={handleCopyLatex}>
            {latexCopied ? <Check className="w-4 h-4 text-[#059669]" /> : <Code className="w-4 h-4 text-[#475569]" />}
            {latexCopied ? 'Copied .tex' : 'Copy LaTeX'}
          </AnimatedButton>
          <AnimatedButton variant="outline" onClick={() => setModal('improve')}>
            <Sparkles className="w-4 h-4 text-[#2563EB]" /> AI Bullet Enhancer
          </AnimatedButton>
          <RadialGlowButton onClick={() => setModal('jobmatch')}>
            JD Keyword Matcher
          </RadialGlowButton>
        </div>
      </div>

      {/* Split Workspace: Multi-Section Editor (Left 5 cols) + Sticky A4 Document Preview (Right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-5">
          {/* Section Switcher */}
          <AnimatedTabs
            activeTab={editorTab}
            onChange={(id) => setEditorTab(id as any)}
            variant="segment"
            className="w-full"
            tabs={[
              { id: 'summary', label: 'Summary' },
              { id: 'bullets', label: `Bullets (${state.resumeBullets.length})` },
              { id: 'education', label: 'Academic & Lab' },
            ]}
          />

          <TransitionPanel activeIndex={editorTab === 'summary' ? 0 : editorTab === 'bullets' ? 1 : 2}>
            {[
              <div key="tab-summary" className="space-y-3">
                <label className="block text-sm font-semibold text-[#0F172A]">Executive Summary</label>
                <textarea
                  rows={4}
                  value={state.resumeSummary}
                  onChange={(e) => setResumeSummary(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A]"
                />
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">Live ATS Parsing Health</span>
                  <span className="font-mono font-bold text-[#059669]">
                    <AnimatedNumber value={computed.atsScore} />% Ready
                  </span>
                </div>
              </div>,

              <div key="tab-bullets" className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#0F172A]">Experience &amp; Impact Bullets</label>
                  <button
                    type="button"
                    onClick={() => setModal('improve')}
                    className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Auto-Quantify with AI
                  </button>
                </div>
                <div className="space-y-2">
                  {state.resumeBullets.map((b, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2 text-xs text-[#334155]">
                      <span className="flex-1">{b}</span>
                      {state.resumeBullets.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove bullet"
                          onClick={() => setResumeBullets(state.resumeBullets.filter((_, idx) => idx !== i))}
                          className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newBullet}
                    onChange={(e) => setNewBullet(e.target.value)}
                    placeholder="Add quantified impact bullet..."
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                  <button
                    type="button"
                    onClick={addBullet}
                    className="min-h-[40px] px-3 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>,

              <div key="tab-education" className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Degree &amp; Specialization</label>
                  <input value={degreeText} onChange={(e) => setDegreeText(e.target.value)} className="w-full min-h-[40px] px-3 rounded-lg border border-[#CBD5E1]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Graduation Cohort &amp; CGPA</label>
                  <input value={gradYear} onChange={(e) => setGradYear(e.target.value)} className="w-full min-h-[40px] px-3 rounded-lg border border-[#CBD5E1]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Featured Capstone Project</label>
                  <input value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} className="w-full min-h-[40px] px-3 rounded-lg border border-[#CBD5E1]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F172A] mb-1">Verified Stack Line</label>
                  <input value={projectStack} onChange={(e) => setProjectStack(e.target.value)} className="w-full min-h-[40px] px-3 rounded-lg border border-[#CBD5E1]" />
                </div>
              </div>,
            ]}
          </TransitionPanel>

          {/* Auto-Synced Skills Ledger */}
          <div className="pt-2 border-t border-[#E2E8F0]">
            <div className="text-xs font-semibold text-[#0F172A] mb-2">Verified Passport Skills Auto-Synced</div>
            <div className="flex flex-wrap gap-2">
              {verifiedSkills.map((sk) => (
                <span key={sk.name} className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] inline-flex items-center gap-1.5">
                  {SKILL_LOGOS[sk.name] && <img src={SKILL_LOGOS[sk.name]} alt="" className="w-3.5 h-3.5" />}
                  {sk.name} ✓
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="w-full min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#2563EB]" /> Export Print-Ready PDF (A4)
          </button>
        </div>

        {/* Right: Structured A4 Paper Live Sheet */}
        <div
          className={`lg:col-span-7 relative rounded-2xl bg-white border border-[#E2E8F0] p-7 sm:p-9 shadow-[0_12px_30px_rgba(15,23,42,0.06)] space-y-5 overflow-hidden ${
            template === 'latex' ? 'font-serif' : ''
          }`}
        >
          <BorderBeam size={170} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
          {/* Resume Header */}
          <div className={`border-b-2 ${template === 'modern' ? 'border-[#2563EB]' : 'border-[#0F172A]'} pb-4 flex flex-wrap items-start justify-between gap-3`}>
            <div>
              <div className="font-heading text-2xl font-bold text-[#0F172A]">
                {state.user.name}
                <span className="ml-2 text-xs font-mono font-normal text-[#475569]">({template.toUpperCase()})</span>
              </div>
              <div className="font-mono text-xs text-[#475569] mt-1">
                {state.user.email} · github.com/{state.user.githubHandle.replace('@', '')} · Passport DSH-2026-{computed.cmsScore}
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-xs font-bold text-[#059669]">
              {computed.atsScore}% ATS Fit
            </span>
          </div>

          {/* Executive Summary */}
          <div className="space-y-1">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              Professional Summary
            </div>
            <p className="text-xs text-[#334155] leading-relaxed m-0">{state.resumeSummary}</p>
          </div>

          {/* Education */}
          <div className="pt-3 border-t border-[#E2E8F0] space-y-1 text-xs">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              Education
            </div>
            <div className="flex flex-wrap items-center justify-between font-semibold text-[#0F172A]">
              <span>{state.user.college}</span>
              <span className="font-mono text-[#475569]">{gradYear}</span>
            </div>
            <div className="text-[#475569]">{degreeText}</div>
          </div>

          {/* Technical Skills */}
          <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5 text-xs">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              Verified Technical Skills
            </div>
            <div className="text-[#334155]">
              <strong>Core Stack (Passport Attested):</strong> {verifiedSkills.map((s) => `${s.name} (${s.score}%)`).join(' · ')}
            </div>
            <div className="text-[#334155]">
              <strong>Architecture &amp; Cloud:</strong> RESTful API Contracts, ACID PostgreSQL Indexing, Zod Boundary Validation, GitHub CI/CD
            </div>
          </div>

          {/* Experience & Verified Projects */}
          <div className="pt-3 border-t border-[#E2E8F0] space-y-2 text-xs text-[#334155]">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
              Experience &amp; Verified Projects
            </div>
            <div className="flex flex-wrap items-center justify-between">
              <strong className="text-[#0F172A]">{projectTitle}</strong>
              <span className="font-mono text-[11px] text-[#059669]">Viva {state.vivaScore}/100 · GitHub Verified</span>
            </div>
            <div className="italic text-[#475569]">{projectStack}</div>
            <div className="space-y-1.5 pt-1">
              {state.resumeBullets.map((b, i) => (
                <p key={i} className="m-0 leading-relaxed">&bull; {b}</p>
              ))}
            </div>
          </div>

          {/* Footer Verification Stamp */}
          <div className="pt-3 border-t border-dashed border-[#CBD5E1] flex flex-wrap items-center justify-between text-[11px] font-mono text-[#475569]">
            <span className="inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5 text-[#2563EB]" /> Cryptographic Ledger Synced</span>
            <span>Verify at disheera.site/verify?certId=DSH-2026-{computed.cmsScore}</span>
          </div>
        </div>
      </div>

      {/* MODALS */}
      <ModalSheet
        open={modal === 'improve'}
        onClose={() => setModal(null)}
        kicker="AI BULLET REWRITER · aiImproveModal"
        title="Quantify Achievement Bullets"
        footer={
          <AnimatedButton onClick={async () => { await applyAiBulletEnhancement(); setModal(null); }}>
            Apply Quantified Rewrite to A4 Resume
          </AnimatedButton>
        }
      >
        <p className="m-0">Suggested rewrite adds latency &amp; velocity metrics (&ldquo;42% faster audit&rdquo;, &ldquo;3.2x shortlist speed&rdquo;) and boosts your live ATS score automatically.</p>
      </ModalSheet>

      <ModalSheet open={modal === 'jobmatch'} onClose={() => setModal(null)} kicker="ATS KEYWORD AUDIT · jobMatchModal" title={`Job Description Keyword Match (${matchScore}%)`}>
        <div className="space-y-3 text-xs">
          <textarea rows={3} value={jdText} onChange={(e) => setJdText(e.target.value)} aria-label="Paste target job description" className="w-full p-2.5 rounded-lg border border-[#CBD5E1] text-[#0F172A]" />
          <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] font-semibold">
            Matched ({matchedKeywords.length}): {matchedKeywords.join(', ') || 'None'}
          </div>
          <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-semibold">
            Missing ({missingKeywords.length}): {missingKeywords.join(', ') || 'All target JD skills matched!'}
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};

export default ResumeStudioPage;
