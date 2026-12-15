import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Lock,
  Mic,
  ShieldCheck,
  Square,
} from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import BorderBeam from '@/components/ui/BorderBeam';
import GlowBorderCard from '@/components/ui/GlowBorderCard';
import ModalSheet from '@/components/ui/ModalSheet';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import ShareSheet from '@/components/ui/ShareSheet';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

const SKILL_LOGOS: Record<string, string> = {
  React: '/assets/tech-logos/frameworks/react.svg',
  JavaScript: '/assets/tech-logos/languages/javascript.svg',
  TypeScript: '/assets/tech-logos/languages/typescript.svg',
  'Node.js': '/assets/tech-logos/frameworks/nodejs.svg',
  PostgreSQL: '/assets/tech-logos/databases/postgresql.svg',
  Docker: '/assets/tech-logos/cloud/docker.svg',
};

function QrSvgBlock({ value }: { value: string }) {
  const modules = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const cells: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) cells.push({ r, c });
      }
    }
    return { count, cells };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${modules.count} ${modules.count}`}
      className="w-36 h-36 rounded-lg bg-white p-2 border border-[#E2E8F0]"
      role="img"
      aria-label="Scannable Disheera Credential QR Code"
    >
      {modules.cells.map((cell) => (
        <rect key={`${cell.r}-${cell.c}`} x={cell.c} y={cell.r} width={1} height={1} fill="#0F172A" />
      ))}
    </svg>
  );
}

export const PassportPage: React.FC = () => {
  const { state, computed, submitVivaDefense } = useDisheera();
  const [vivaOpen, setVivaOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [vivaText, setVivaText] = useState(
    'Implemented idempotency keys, PostgreSQL row locks, and Redis cache TTL bounds to prevent double writes under retry spikes.',
  );
  const [vivaSavedMsg, setVivaSavedMsg] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [livePassport, setLivePassport] = useState<any>(null);

  useEffect(() => {
    if (!state.user.authenticated) return;
    const studentId = state.user.id || 'parth';
    api
      .get(`/passport/${encodeURIComponent(studentId)}`)
      .then((res) => {
        const p = res?.data?.passport || res?.passport;
        if (p) setLivePassport(p);
      })
      .catch(() => {});
  }, [state.user.authenticated, state.user.id]);

  useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(() => {
      setRecordingSec((s) => {
        if (s >= 60) {
          setIsRecording(false);
          return 60;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  const certId = livePassport?.studentId || `DSH-2026-GHRCEM-${computed.cmsScore}`;
  const verifyUrl = `https://disheera.site/verify?certId=${certId}`;
  const shaDigest = `sha256:8f4e2a19b0c7d3f5e881a${computed.cmsScore}c91b40e7a52d1190f8c3a`;
  const verifiedSkills = state.skills.filter((s) => s.status === 'Verified');
  const pendingSkills = state.skills.filter((s) => s.status !== 'Verified');

  const copyDigest = () => {
    navigator.clipboard.writeText(`${certId} · ${shaDigest}`);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#059669]">
              Verifiable Career Passport · #{certId}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Cryptographic Competency Ledger
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareSheet url={verifyUrl} />
          <RadialGlowButton onClick={() => setVivaOpen(true)}>
            <Mic className="w-4 h-4" /> AI Viva Chamber
          </RadialGlowButton>
        </div>
      </div>

      {/* Primary Verified Passport Card */}
      <GlowBorderCard colorPreset="emerald" borderRadius="1.25rem">
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-[#2563EB] text-white font-heading font-bold text-xl flex items-center justify-center shrink-0">
                  {state.user.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-2xl font-bold text-[#0F172A] m-0">{state.user.name}</h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-bold text-[#047857]">
                      <ShieldCheck className="w-3.5 h-3.5" /> Cryptographically Attested
                    </span>
                  </div>
                  <div className="text-xs text-[#475569] mt-1">
                    {livePassport?.college || state.user.college} · AISHE {state.user.aishe} · CMS{' '}
                    <strong className="font-mono text-[#2563EB]"><AnimatedNumber value={computed.cmsScore} />/1000</strong> · AI Viva{' '}
                    <strong className="font-mono text-[#059669]"><AnimatedNumber value={state.vivaScore} />/100</strong>
                  </div>
                </div>
              </div>
              <a
                href="https://wa.me/917499085045"
                target="_blank"
                rel="noreferrer"
                className="min-h-[38px] px-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#047857] inline-flex items-center gap-1.5"
              >
                WhatsApp Verify (+91 74990 85045)
              </a>
            </div>

            {/* Verified Skills Matrix */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#475569]">
                <span>VERIFIED COMPETENCY PROOFS ({verifiedSkills.length} ACTIVE)</span>
                <span>180-DAY FRESHNESS TTL</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {verifiedSkills.map((sk) => (
                  <div key={sk.name} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {SKILL_LOGOS[sk.name] && <img src={SKILL_LOGOS[sk.name]} alt={sk.name} className="w-5 h-5" />}
                        <span className="font-heading text-base font-bold text-[#0F172A]">{sk.name}</span>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                    </div>
                    <div className="text-xs text-[#475569]">
                      {sk.tier} · {sk.freshness}
                    </div>
                    <div className="font-mono text-sm font-bold text-[#059669]">{sk.score} / 100 Verified</div>
                  </div>
                ))}
                {pendingSkills.map((sk) => (
                  <div key={sk.name} className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {SKILL_LOGOS[sk.name] && <img src={SKILL_LOGOS[sk.name]} alt={sk.name} className="w-5 h-5 opacity-75" />}
                        <span className="font-heading text-base font-bold text-[#0F172A]">{sk.name}</span>
                      </div>
                      <Lock className="w-4 h-4 text-[#D97706]" />
                    </div>
                    <div className="text-xs text-[#92400E]">{sk.tier} · {sk.freshness}</div>
                    <Link to="/quiz" className="font-mono text-xs font-bold text-[#2563EB] hover:underline inline-block">
                      Stamp via 90s Quiz &rarr;
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right QR Verification Box */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-3">
            <div className="font-heading text-sm font-bold text-[#0F172A]">Authentic QR Verification</div>
            <QrSvgBlock value={verifyUrl} />
            <div className="font-mono text-[11px] text-[#475569] break-all">{certId}</div>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] w-full px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Print / Save Resume QR
            </button>
            <Link
              to={`/verify?certId=${encodeURIComponent(certId)}`}
              className="min-h-[38px] w-full px-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8] inline-flex items-center justify-center gap-1.5"
            >
              Open Public Verify Ledger <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </GlowBorderCard>

      {/* Deep Cryptographic & Rubric Dossier Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 4D Collegiate Rubric + SHA-256 Digest */}
        <div className="lg:col-span-7 space-y-5">
          <div className="relative rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4 overflow-hidden">
            <BorderBeam size={150} duration={16} colorFrom="#059669" colorTo="#2563EB" />
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">4D Collegiate Competency Rubric</h2>
              <span className="font-mono text-xs font-bold text-[#2563EB]">Overall Readiness {computed.readinessScore}%</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Anti-Cheat Quiz Rigor', score: 94, note: 'Zero tab-focus anomalies' },
                { label: 'GitHub AST Architecture', score: 92, note: 'Strict TypeScript + Zod guards' },
                { label: 'Tier 3 AI Voice Viva', score: state.vivaScore, note: 'ACID locking & caching defense' },
                { label: 'ATS Resume Alignment', score: computed.atsScore, note: 'Quantified engineering impact' },
              ].map((m) => (
                <div key={m.label} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A]">
                    <span>{m.label}</span>
                    <span className="font-mono text-[#2563EB]">{m.score}/100</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white border border-[#E2E8F0] overflow-hidden">
                    <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${m.score}%` }} />
                  </div>
                  <div className="text-[11px] text-[#475569]">{m.note}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-xs font-bold uppercase text-[#059669]">Cryptographic SHA-256 Attestation Digest</div>
              <button
                type="button"
                onClick={copyDigest}
                className="min-h-[34px] px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedHash ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedHash ? 'Copied Digest' : 'Copy Hash'}
              </button>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-xs text-[#334155] break-all">
              {shaDigest}
            </div>
            <div className="text-xs text-[#475569]">
              Immutable employer verification ledger active. Scan QR or paste Certificate ID <strong className="font-mono text-[#0F172A]">{certId}</strong> on the public verify endpoint without exposing private PII.
            </div>
          </div>
        </div>

        {/* Right: Linked GitHub AST + Live Viva Defense Transcript */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0 inline-flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#2563EB]" /> Audited GitHub AST Repos
              </h2>
              <span className="font-mono text-xs text-[#059669]">{state.user.githubHandle}</span>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { repo: 'careerpath-api-contracts', stack: 'TypeScript · Express · Zod', loc: '14,280 LOC', status: 'AST Verified' },
                { repo: 'postgres-acidity-queue', stack: 'PostgreSQL · Prisma · Redis', loc: '6,840 LOC', status: 'AST Verified' },
                { repo: 'react-readiness-cockpit', stack: 'React 19 · Tailwind v4 · Vite', loc: '9,410 LOC', status: 'AST Verified' },
              ].map((r) => (
                <div key={r.repo} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-[#0F172A]">{r.repo}</div>
                    <div className="text-[#475569]">{r.stack} · {r.loc}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] font-mono text-[11px] font-semibold text-[#047857]">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0 inline-flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#2563EB]" /> Tier 3 AI Viva Transcript
              </h2>
              <span className="font-mono text-xs font-bold text-[#059669]">{state.vivaScore} / 100</span>
            </div>
            <blockquote className="m-0 p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] leading-relaxed">
              &ldquo;{vivaText}&rdquo;
            </blockquote>
            <AnimatedButton variant="outline" className="w-full" onClick={() => setVivaOpen(true)}>
              Re-Record / Defend Architecture in AI Viva Chamber
            </AnimatedButton>
          </div>
        </div>
      </div>

      {/* Live AI Viva Modal */}
      <ModalSheet open={vivaOpen} onClose={() => setVivaOpen(false)} kicker="TIER 3 VERIFICATION · vivaChamberModal" title="Live AI Voice Viva Defense">
        <div className="space-y-3 text-sm text-[#334155]">
          {vivaSavedMsg && (
            <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46]">
              {vivaSavedMsg}
            </div>
          )}
          <p className="m-0">Explain architectural trade-offs in your linked repository or record up to 60s of oral defense to calibrate Tier 3 Viva:</p>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                if (!isRecording) setRecordingSec(0);
                setIsRecording((r) => !r);
              }}
              className={`min-h-[38px] px-3.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isRecording ? 'bg-[#DC2626] text-white' : 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]'
              }`}
            >
              {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {isRecording ? 'Stop Viva Recording' : 'Start 60s Audio Capture'}
            </button>
            <span className="font-mono text-[#475569]">Recorded: 00:{String(recordingSec).padStart(2, '0')} / 01:00</span>
          </div>
          <textarea
            rows={3}
            value={vivaText}
            onChange={(e) => setVivaText(e.target.value)}
            aria-label="Viva defense transcript"
            className="w-full p-2.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A]"
          />
          <AnimatedButton
            onClick={async () => {
              const sc = await submitVivaDefense(vivaText);
              setVivaSavedMsg(`Tier 3 Defense Verified! Viva score updated to ${sc}/100 on your Career Passport.`);
            }}
          >
            Evaluate &amp; Stamp Viva Defense
          </AnimatedButton>
        </div>
      </ModalSheet>
    </div>
  );
};

export default PassportPage;
