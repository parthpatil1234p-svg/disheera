import React from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Lock, Server, ShieldAlert, ShieldCheck } from 'lucide-react';
import BorderBeam from '@/components/ui/BorderBeam';

export const SecurityPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[#059669]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#059669]">
              Zero-Trust Credential Infrastructure · ISO &amp; SOC-Ready
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Security &amp; Tamper Resistance
            </h1>
          </div>
        </div>
        <Link to="/verify" className="min-h-[38px] px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center">
          Verify Public Hash Ledger &rarr;
        </Link>
      </div>

      {/* Security Spec Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: KeyRound, label: 'Ledger Hashing', val: 'SHA-256 Digest', sub: 'Immutable credential attestations' },
          { icon: ShieldAlert, label: 'Anti-Cheat Engine', val: 'Fisher-Yates', sub: 'Focus-loss & copy guards' },
          { icon: Lock, label: 'Credential Auth', val: 'bcrypt + JWT', sub: 'Short-lived rotated tokens' },
          { icon: Server, label: 'Portal Isolation', val: 'Strict Separation', sub: 'Dedicated admin origin guard' },
        ].map((item) => (
          <div key={item.label} className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
            <item.icon className="w-4 h-4 text-[#2563EB]" />
            <div className="font-mono text-[11px] uppercase text-[#475569]">{item.label}</div>
            <div className="font-heading text-lg font-bold text-[#0F172A]">{item.val}</div>
            <div className="text-xs text-[#475569]">{item.sub}</div>
          </div>
        ))}
      </div>

      {/* Detailed Controls */}
      <div className="relative rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 overflow-hidden">
        <BorderBeam size={160} duration={18} colorFrom="#059669" colorTo="#2563EB" />
        <section className="space-y-2 pb-5 border-b border-[#F1F5F9]">
          <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">1. Cryptographic Hashes &amp; Tamper Evidence</h2>
          <p className="text-sm text-[#334155] leading-relaxed m-0">
            Every Career Passport and certificate issued by Disheera embeds a unique SHA-256 digital signature bound to the candidate&rsquo;s quiz results, GitHub AST signature, and AI Viva transcript. Any alteration to score claims invalidates public verification immediately.
          </p>
        </section>

        <section className="space-y-2 pb-5 border-b border-[#F1F5F9]">
          <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">2. Assessment Anti-Cheating &amp; Proctoring Telemetry</h2>
          <p className="text-sm text-[#334155] leading-relaxed m-0">
            Skill quizzes employ server-side question randomization, 90-second timer constraints, clipboard-copy lockouts, and browser visibility-change anomaly logging recorded transparently on the candidate&rsquo;s audit trail.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">3. Encryption in Transit, Rate Limiting &amp; Portal Isolation</h2>
          <p className="text-sm text-[#334155] leading-relaxed m-0">
            All API traffic executes over TLS 1.3 with Helmet security headers, endpoint-specific rate limiting on auth &amp; AI endpoints, Zod strict request schema validation, and complete isolation between the public Student Portal and Admin Operations Console.
          </p>
        </section>

        <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-xs font-semibold text-[#2563EB] hover:underline">
            &larr; Back to Disheera Home
          </Link>
          <a href="mailto:security@disheera.site" className="text-xs font-mono font-semibold text-[#059669] hover:underline">
            Report Responsible Disclosure: security@disheera.site
          </a>
        </div>
      </div>
    </div>
  );
};

export default SecurityPage;
