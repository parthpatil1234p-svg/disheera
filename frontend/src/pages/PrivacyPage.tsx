import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react';
import BorderBeam from '@/components/ui/BorderBeam';

const SECTIONS = [
  {
    id: 'collect',
    title: '1. Information We Collect & Purpose Limitation',
    body: 'We collect only essential academic verification data: student name, institutional email/AISHE code, graduation cohort, skill reality-check quiz telemetry, linked GitHub repository AST analysis, and AI Viva defense transcripts. No sensitive biometric or financial card numbers are ever stored on Disheera servers.',
  },
  {
    id: 'usage',
    title: '2. Career Atlas & Merit Score Processing',
    body: 'Your telemetry powers the 60/25/15 career matching engine, computes your transparent Cumulative Merit Score (CMS), and issues your cryptographic Career Passport. Disheera never sells, brokers, or discloses personal student contact emails or phone numbers to external advertising networks.',
  },
  {
    id: 'ledger',
    title: '3. Cryptographic SHA-256 Verification Ledger',
    body: 'Each verified credential carries an immutable SHA-256 attestation digest. Public employers verify skill authenticity at disheera.site/verify using the Certificate ID alone — personal phone numbers and cohort peer details remain strictly hidden under DPDP Act 2023 safeguards.',
  },
  {
    id: 'rights',
    title: '4. Data Principal Rights (DPDP Act 2023 Compliance)',
    body: 'Students and institutional coordinators hold full rights to access, export structured JSON/PDF academic dossiers, withdraw WhatsApp notification consent, or request permanent account erasure within 72 hours via the Data Protection & Grievance Officer.',
  },
  {
    id: 'retention',
    title: '5. Retention & Sub-Processor Safeguards',
    body: 'Skill proofs retain a 180-day active freshness window before renewal checks. Database backups operate on encrypted Supabase PostgreSQL instances with strict TLS 1.3 transport encryption and role-gated access control.',
  },
];

export const PrivacyPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#2563EB]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Digital Personal Data Protection Act 2023 · Governance
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">Privacy Policy</h1>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-xs font-semibold text-[#059669] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> Last Updated: November 2026
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation & Grievance Officer */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3">
            <div className="font-mono text-xs font-bold uppercase text-[#475569]">Table of Contents</div>
            <ul className="m-0 p-0 list-none space-y-2 text-xs font-semibold">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-[#334155] hover:text-[#2563EB] block py-1">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-2.5 text-xs text-[#334155]">
            <div className="font-heading font-bold text-sm text-[#0F172A] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#059669]" /> Grievance &amp; DPO Desk
            </div>
            <p className="m-0 text-[#475569]">Response SLA: Within 48 hours for data export or erasure requests.</p>
            <a href="mailto:support@disheera.site" className="font-mono font-semibold text-[#2563EB] inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> support@disheera.site
            </a>
          </div>
        </aside>

        {/* Main Editorial Document */}
        <article className="lg:col-span-8 relative rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 overflow-hidden">
          <BorderBeam size={160} duration={18} colorFrom="#2563EB" colorTo="#10B981" />
          {SECTIONS.map((s) => (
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
              <Link to="/terms" className="text-[#475569] hover:text-[#0F172A]">Terms of Service</Link>
              <Link to="/security" className="text-[#475569] hover:text-[#0F172A]">Security Architecture</Link>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

export default PrivacyPage;
