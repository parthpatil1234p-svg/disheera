import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  GraduationCap,
  ShieldCheck,
  Terminal,
  UserCheck,
} from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedRays from '@/components/ui/AnimatedRays';
import CreepyButton from '@/components/ui/CreepyButton';
import ExpandableBentoGrid, { type BentoItem } from '@/components/ui/ExpandableBentoGrid';
import FaqAccordion from '@/components/ui/FaqAccordion';
import FlipFadeText from '@/components/ui/FlipFadeText';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import HighlightGrid from '@/components/ui/HighlightGrid';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import StatsCounter from '@/components/ui/StatsCounter';
import TestimonialsCard, { type TestimonialItem } from '@/components/ui/TestimonialsCard';
import { useDisheera } from '@/state/DisheeraStore';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { state, computed } = useDisheera();
  const [heroPanelTab, setHeroPanelTab] = useState<'workflow' | 'readiness'>('workflow');

  const bentoItems: BentoItem[] = [
    {
      id: 'fullstack',
      title: 'Full Stack Web Engineering',
      subtitle: 'Build scalable web apps with modern APIs, relational data layers, and production testing.',
      description: '8-week verified sprint track covering React, TypeScript, Node.js, PostgreSQL, and GitHub AST code reviews.',
      tag: 'Track · 8 Weeks',
      icon: <Code2 className="w-5 h-5" />,
      route: '/roadmap?track=fullstack',
      span: 'wide',
      content: (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {['React + Vite', 'TypeScript', 'Node / Express', 'PostgreSQL'].map((s) => (
              <span key={s} className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] font-mono text-[11px] font-semibold">
                {s}
              </span>
            ))}
          </div>
          <p className="text-xs text-[#475569] m-0">Includes 90s Reality Check Quizzes, Focus Video Chamber, WhatsApp PDF Notes &amp; Capstone Viva.</p>
        </div>
      ),
    },
    {
      id: 'aidata',
      title: 'AI & Data Engineering',
      subtitle: 'Model pipelines, LLM evaluation workflows, and reliable production SQL/Vector stores.',
      description: 'Highlighted industry track pairing Python/FastAPI, RAG pipelines, SQL modeling, and live repo verification.',
      tag: 'Career Track · Featured',
      icon: <Cpu className="w-5 h-5" />,
      route: '/roadmap?track=ai_data',
      span: 'standard',
      content: (
        <div className="font-mono text-xs text-[#0F172A]">
          Demand: High · Verified Capstone: RAG Support Pipeline + FastAPI Benchmarks.
        </div>
      ),
    },
    {
      id: 'devops',
      title: 'Cloud DevOps & SRE',
      subtitle: 'Automate CI/CD, Linux container runtimes, Kubernetes clusters, and cloud observability.',
      description: 'Hands-on Docker, GitHub Actions, Linux shell, and Terraform infrastructure sprints mapped to recruiter Radar tags.',
      tag: 'Track · 8 Weeks',
      icon: <Terminal className="w-5 h-5" />,
      route: '/roadmap?track=devops',
      span: 'standard',
      content: (
        <div className="text-xs text-[#334155]">Includes Docker + Nginx multi-stage lab &amp; TPO Readiness Metric calibration.</div>
      ),
    },
    {
      id: 'secops',
      title: 'Cybersecurity & SecOps',
      subtitle: 'OWASP verification, API threat modeling, zero-trust auth hygiene, and incident auditing.',
      description: 'Learn practical offensive/defensive triage, JWT/session auditing, and generate SHA-256 verifiable credentials.',
      tag: 'Track · 8 Weeks',
      icon: <ShieldCheck className="w-5 h-5" />,
      route: '/roadmap?track=cybersecurity',
      span: 'wide',
      content: (
        <div className="text-xs text-[#334155]">Covers OWASP API Top 10, cryptographic signing verification, and security triage projects.</div>
      ),
    },
  ];

  const skillMatrixRows = [
    [
      { label: 'React', sublabel: 'UI Architecture', logoSrc: '/assets/tech-logos/frameworks/react.svg', color: '#2563EB', onClick: () => navigate('/roadmap?track=fullstack') },
      { label: 'TypeScript', sublabel: 'Type Safety', logoSrc: '/assets/tech-logos/languages/typescript.svg', color: '#1D4ED8', onClick: () => navigate('/assessment') },
      { label: 'Node.js', sublabel: 'REST & Auth', logoSrc: '/assets/tech-logos/frameworks/nodejs.svg', color: '#059669', onClick: () => navigate('/roadmap') },
      { label: 'PostgreSQL', sublabel: 'Relational SQL', logoSrc: '/assets/tech-logos/databases/postgresql.svg', color: '#0284C7', onClick: () => navigate('/passport') },
    ],
    [
      { label: 'Python', sublabel: 'AI & Pipelines', logoSrc: '/assets/tech-logos/languages/python.svg', color: '#4F46E5', onClick: () => navigate('/roadmap?track=ai_data') },
      { label: 'Docker', sublabel: 'Containers', logoSrc: '/assets/tech-logos/cloud/docker.svg', color: '#0EA5E9', onClick: () => navigate('/roadmap?track=devops') },
      { label: 'Next.js', sublabel: 'SSR Apps', logoSrc: '/assets/tech-logos/custom/nextjs.svg', color: '#334155', onClick: () => navigate('/dashboard') },
      { label: 'GitHub AST', sublabel: 'Repo Audit', logoSrc: '/assets/tech-logos/cloud/github.svg', color: '#2563EB', onClick: () => navigate('/verify') },
    ],
  ];

  const testimonials: TestimonialItem[] = [
    {
      id: 't1',
      title: 'Aarav Kulkarni',
      role: 'Final-Year B.Tech CSE · GHRCEM',
      institution: 'AISHE C-41234 · Placed 11.5 LPA',
      description: 'Instead of guessing my readiness, the 90-second Reality Checks and GitHub AST scan showed recruiters real proof of my TypeScript and PostgreSQL projects.',
      metricBadge: 'CMS 885/1000 · Tier 3 Viva',
      avatarInitials: 'AK',
      accentBg: 'bg-[#2563EB]',
      logoSrc: '/assets/tech-logos/frameworks/react.svg',
    },
    {
      id: 't2',
      title: 'Dr. S. Deshmukh',
      role: 'Training & Placement Officer',
      institution: 'G.H. Raisoni College · NAAC A+',
      description: 'Module 1 Deficit Heatmaps caught a -43% Docker gap across our CSE cohort six weeks before placement drives, letting us calibrate roadmaps with 1-click IQAC export.',
      metricBadge: '74.2% NAAC 5.2.1 Verified',
      avatarInitials: 'SD',
      accentBg: 'bg-[#059669]',
      logoSrc: '/assets/tech-logos/cloud/docker.svg',
    },
    {
      id: 't3',
      title: 'Meera Nair',
      role: 'Engineering Hiring Lead',
      institution: 'Razorpay / SaaS Partner Radar',
      description: 'Recruiter Radar cut technical phone-screen waste dramatically because every shortlisted student carries signed quiz scores, code authenticity, and AI Viva transcripts.',
      metricBadge: '3.2x Faster Shortlisting',
      avatarInitials: 'MN',
      accentBg: 'bg-[#4F46E5]',
      logoSrc: '/assets/tech-logos/languages/typescript.svg',
    },
  ];

  const faqs = [
    {
      question: 'How does Disheera verify skills without trusting self-ratings?',
      answer:
        'Proficiency starts locked until a learner clears a 90-second anti-cheat Reality Check Quiz, links verified GitHub repositories scanned via AST, or completes an AI Voice Viva.',
    },
    {
      question: 'How do Campus TPOs use Disheera for NAAC / NIRF Criterion 5?',
      answer:
        'Verified institutions track real-time cohort Skill Deficit Heatmaps, manage privacy-masked student tables with campus invite codes, and export pre-formatted IQAC NAAC Metric 5.2.1 & 5.1.4 reports.',
    },
    {
      question: 'Are Career Passports verifiable by hiring teams?',
      answer:
        'Yes. Every graduate credential carries a cryptographic SHA-256 verification URL and scannable QR code on /verify with 180-day skill freshness tracking.',
    },
  ];

  return (
    <div className="space-y-12">
      {/* Section 1: VengeanceUI AnimatedRays Light-Theme Hero */}
      <AnimatedRays className="rounded-3xl border border-[#E2E8F0] p-6 sm:p-10 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#DBEAFE] bg-white/90 px-3.5 py-1.5 text-xs font-medium text-[#1D4ED8]">
              <img src="/assets/logo.svg" alt="Disheera" className="w-4 h-4 object-contain" />
              <span className="font-mono font-semibold uppercase tracking-wider">Career Infrastructure</span>
              <span className="text-[#94A3B8]">|</span>
              <span className="text-[#475569]">For students · For colleges · For recruiters</span>
            </div>

            <div className="space-y-2">
              <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0F172A] leading-[1.1] tracking-tight">
                Build skills. Plan your next career move.
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-lg sm:text-2xl font-bold text-[#334155]">
                <span>Powered by</span>
                <FlipFadeText textClassName="text-lg sm:text-2xl font-extrabold text-[#2563EB]" />
              </div>
            </div>

            <p className="text-base sm:text-lg text-[#334155] max-w-2xl leading-relaxed">
              Disheera connects verified skill assessments, step-by-step 8-week learning roadmaps, GitHub code validation, and verifiable Career Passports into one cohesive platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <RadialGlowButton onClick={() => navigate('/assessment')}>
                Start Free Skill Assessment <ArrowRight className="w-4 h-4" />
              </RadialGlowButton>
              <CreepyButton onClick={() => navigate('/verify')}>
                Explore Verifiable Credentials
              </CreepyButton>
              <AnimatedButton variant="outline" onClick={() => navigate('/tpo-dashboard')}>
                Campus TPO Portal
              </AnimatedButton>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E2E8F0] max-w-xl">
              <div>
                <div className="text-2xl font-bold text-[#0F172A]">
                  <StatsCounter value={1840} />
                </div>
                <div className="text-xs text-[#475569]">Verified Learners</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#2563EB]">
                  <StatsCounter value={98.6} decimals={1} suffix="%" />
                </div>
                <div className="text-xs text-[#475569]">Audit Score Integrity</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-[#059669]">
                  <StatsCounter value={4} suffix="D" />
                </div>
                <div className="text-xs text-[#475569]">Collegiate Rubric</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <GlowBorderCard colorPreset="ocean" animationDuration={7} borderRadius="1.5rem">
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
                      Live Snapshot
                    </div>
                    <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">
                      {heroPanelTab === 'workflow' ? 'Your career workflow' : '4-Criteria Job Readiness'}
                    </h2>
                  </div>
                  <div className="flex rounded-lg bg-[#F1F5F9] p-1 border border-[#E2E8F0] text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setHeroPanelTab('workflow')}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        heroPanelTab === 'workflow' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                      }`}
                    >
                      Workflow
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroPanelTab('readiness')}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        heroPanelTab === 'readiness' ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                      }`}
                    >
                      Readiness
                    </button>
                  </div>
                </div>

                {heroPanelTab === 'workflow' ? (
                  <div className="space-y-3">
                    {[
                      ['01', 'Verify Your Baseline Skills', 'Connect GitHub AST code analysis & clear a 90s Reality Check quiz.', 'Verified'],
                      ['02', 'Follow Structured Weekly Sprints', 'Watch curated Focus Video Chamber lessons & unlock Week 1–8 tests.', 'Week 3/8'],
                      ['03', 'Match Roles with Career Passport', 'Generate ATS LaTeX resumes & SHA-256 credentials recruiters trust.', `${computed.readinessScore}% Ready`],
                    ].map(([step, title, sub, badge]) => (
                      <div key={step} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="font-mono text-xs font-bold px-2 py-1 rounded-md bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE]">
                            {step}
                          </span>
                          <div>
                            <div className="text-sm font-semibold text-[#0F172A]">{title}</div>
                            <div className="text-xs text-[#475569] leading-snug mt-0.5">{sub}</div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#059669] whitespace-nowrap">{badge}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[
                      ['1. Technical Skill Calibration', `${computed.verifiedSkillCount} / ${state.skills.length} Verified`, `${Math.round((computed.verifiedSkillCount / Math.max(1, state.skills.length)) * 100)}%`],
                      ['2. 8-Week Sprint Progress', `${computed.completedWeeksCount} / ${computed.totalWeeksCount} Weeks Done`, `${Math.round((computed.completedWeeksCount / Math.max(1, computed.totalWeeksCount)) * 100)}%`],
                      ['3. GitHub Code Authenticity', state.user.ghConnected ? `${state.user.githubHandle} Synced` : 'Not Connected', state.user.ghConnected ? '96%' : '0%'],
                      ['4. AI Viva & ATS Resume', `CMS ${computed.cmsScore}/1000 · ATS ${computed.atsScore}%`, `${computed.readinessScore}%`],
                    ].map(([title, sub, val]) => (
                      <div key={title} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-[#0F172A]">{title}</div>
                          <div className="text-xs text-[#475569]">{sub}</div>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#059669]">{val}</span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="min-h-[44px] w-full rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-sm font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                >
                  Open Student Readiness Cockpit &rarr;
                </button>
              </div>
            </GlowBorderCard>
          </div>
        </div>
      </AnimatedRays>

      {/* Section 2: Interactive Tech Logo Skill Highlight Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Disheera Tech Stack
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Interactive Verified Skill Matrix
            </h2>
          </div>
          <span className="text-xs text-[#475569]">Hover any technology to preview highlight &amp; click to launch track</span>
        </div>
        <HighlightGrid rows={skillMatrixRows} />
      </section>

      {/* Section 3: Asymmetric Bento Grid of 4 Core Career Tracks */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Structured Career Tracks
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Focused paths engineered for industry placement
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/recommendations')}
            className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            Explore All Career Tracks &rarr;
          </button>
        </div>
        <ExpandableBentoGrid items={bentoItems} onNavigate={(r) => navigate(r)} />
      </section>

      {/* Section 4: Bilateral Trust Infrastructure */}
      <section className="space-y-5">
        <div className="text-center max-w-2xl mx-auto">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            One platform for different goals
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
            Learn, verify, and connect
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold">
              <GraduationCap className="w-4 h-4" />
              For Students &amp; Career Switchers
            </div>
            <h3 className="font-heading text-xl font-bold text-[#0F172A] m-0">
              Go from uncertain tutorials to recruiter-verified proof
            </h3>
            <ul className="space-y-2 text-sm text-[#334155] list-none p-0 m-0">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                4-Criteria Job Readiness Index &amp; What-If career simulation
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                Focus Video Chamber + 90s anti-cheat quizzes + AI Viva practice
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                ATS LaTeX Resume Studio &amp; direct Market Radar applications
              </li>
            </ul>
            <AnimatedButton variant="outline" onClick={() => navigate('/dashboard')}>
              Open Student Cockpit &rarr;
            </AnimatedButton>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] text-[#047857] text-xs font-semibold">
              <UserCheck className="w-4 h-4" />
              For Recruiters &amp; University TPOs
            </div>
            <h3 className="font-heading text-xl font-bold text-[#0F172A] m-0">
              Hire or audit cohorts using cryptographic skill telemetry
            </h3>
            <ul className="space-y-2 text-sm text-[#334155] list-none p-0 m-0">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                GHRCEM / NAAC 5.2.1 &amp; 5.1.4 1-Click IQAC Audit Exports
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                Batch Skill Deficit Heatmap (Docker, FastAPI, System Design)
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                Candidate Dossier drawer with GitHub AST &amp; AI Viva recordings
              </li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <AnimatedButton variant="outline" onClick={() => navigate('/tpo-dashboard')}>
                Open Campus TPO Cockpit
              </AnimatedButton>
              <AnimatedButton variant="outline" onClick={() => navigate('/recruiter-dashboard')}>
                Recruiter Portal
              </AnimatedButton>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Testimonials */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Institutional Proof
            </div>
            <h2 className="font-heading text-2xl font-bold text-[#0F172A] m-0">
              Trusted by Students, Campus TPOs &amp; Engineering Teams
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/verify')}
            className="min-h-[40px] px-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
          >
            How skill verification works &rarr;
          </button>
        </div>
        <TestimonialsCard items={testimonials} />
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-2xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
        <FaqAccordion items={faqs} />
      </section>
    </div>
  );
};

export default LandingPage;
