import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Scale, ShieldCheck } from 'lucide-react';
import BorderBeam from '@/components/ui/BorderBeam';

const TERMS_SECTIONS = [
  {
    id: 'acceptance',
    title: '1. Acceptance of Institutional & Student Terms',
    body: 'By creating an account, completing skill diagnostic quizzes, submitting repository assignments, or recruiting candidates through Disheera Technologies Inc., you agree to abide by these Terms of Service and academic verification policies.',
  },
  {
    id: 'integrity',
    title: '2. Academic & Anti-Cheat Integrity Rules',
    body: 'All Disheera Skill Proofs require authentic engineering effort. Automated answer scraping, AI proxy impersonation during oral Viva checks, tab-focus bypass attempts, or plagiarized repository submissions trigger immediate audit flags and Career Passport revocation.',
  },
  {
    id: 'recruiter',
    title: '3. Recruiter & Campus TPO Access Scope',
    body: 'Verified employers and campus Training & Placement Officers may query student dossiers solely for legitimate hiring, internship shortlisting, and NAAC/NIRF institutional placement analytics.',
  },
  {
    id: 'ip',
    title: '4. Intellectual Property Ownership',
    body: 'Students retain 100% copyright and license ownership over their personal GitHub codebases and open-source sprint repositories. Disheera retains proprietary rights over its 60/25/15 calibration engine, quiz question bank, and SHA-256 verification ledger.',
  },
  {
    id: 'billing',
    title: '5. Free Student Mandate & Institutional Billing',
    body: 'Student profiles, skill assessments, and verifiable Career Passports are free for learners. Recruiter Radar plans and Campus TPO annual licenses operate transparently via Razorpay with 18% GST invoicing.',
  },
];

export const TermsPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#2563EB]">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Disheera Technologies Inc. · Legal Framework
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">Terms of Service</h1>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] font-mono text-xs font-semibold text-[#1D4ED8] inline-flex items-center gap-1.5">
          <Scale className="w-3.5 h-3.5" /> Effective: November 2026
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
            <div className="font-mono text-xs font-bold uppercase text-[#475569]">Agreement Clauses</div>
            <ul className="m-0 p-0 list-none space-y-2 text-xs font-semibold">
              {TERMS_SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-[#334155] hover:text-[#2563EB] block py-1">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 space-y-1.5 text-xs text-[#065F46]">
            <div className="font-heading font-bold text-sm inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#059669]" /> Student Free Guarantee
            </div>
            <p className="m-0">Core Career Passports &amp; Public Verification remain permanently free for individual students.</p>
          </div>
        </aside>

        <article className="lg:col-span-8 relative rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 overflow-hidden">
          <BorderBeam size={160} duration={18} colorFrom="#2563EB" colorTo="#10B981" />
          {TERMS_SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="space-y-2 pb-5 border-b border-[#F1F5F9] last:border-b-0 last:pb-0">
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">{s.title}</h2>
              <p className="text-sm text-[#334155] leading-relaxed m-0">{s.body}</p>
            </section>
          ))}

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <Link to="/" className="text-xs font-semibold text-[#2563EB] hover:underline">
              &larr; Back to Disheera Home
            </Link>
            <div className="flex gap-4 text-xs font-semibold">
              <Link to="/privacy" className="text-[#475569] hover:text-[#0F172A]">Privacy Policy</Link>
              <Link to="/support" className="text-[#475569] hover:text-[#0F172A]">Support Desk</Link>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

export default TermsPage;
