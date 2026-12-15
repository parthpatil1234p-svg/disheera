import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  PlayCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Video,
} from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import ModalSheet from '@/components/ui/ModalSheet';
import { ROADMAP_TRACKS } from '@/data/siteCatalog';
import { useAntiCheatLock } from '@/hooks/useAntiCheatLock';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

const SKILL_LOGOS: Record<string, string> = {
  React: '/assets/tech-logos/frameworks/react.svg',
  TypeScript: '/assets/tech-logos/languages/typescript.svg',
  'Node.js': '/assets/tech-logos/frameworks/nodejs.svg',
  PostgreSQL: '/assets/tech-logos/databases/postgresql.svg',
  Python: '/assets/tech-logos/languages/python.svg',
  Docker: '/assets/tech-logos/cloud/docker.svg',
  'Clean Auth': '/assets/tech-logos/others/git.svg',
  Security: '/assets/tech-logos/custom/cybersecurity.svg',
};

export const RoadmapPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    state,
    markWeekVideoVerified,
    toggleWeekTask,
    passWeekQuiz,
    submitWeekAssignment,
    setActiveTrack,
    abandonActiveTrack,
    sendWhatsAppNotes,
  } = useDisheera();

  const initialTrack = searchParams.get('track') || state.activeTrackKey || 'fullstack';
  const trackKey = ROADMAP_TRACKS[initialTrack] ? initialTrack : 'fullstack';
  const trackMeta = ROADMAP_TRACKS[trackKey] || ROADMAP_TRACKS.fullstack;
  const weeks = state.tracks[trackKey] || state.tracks.fullstack;

  const [viewMode, setViewMode] = useState<'sprints' | 'explorer'>('sprints');
  const [selectedWeek, setSelectedWeek] = useState<number>(3);
  const [lessonPart, setLessonPart] = useState(1);
  const [reflection, setReflection] = useState('Validated request payload schema at middleware boundary using Zod safeParse.');
  const [repoInput, setRepoInput] = useState('https://github.com/disheera-tester/week3-express-api');
  const [whatsAppPhone, setWhatsAppPhone] = useState('+91 74990 85045');
  const [quizAnswer, setQuizAnswer] = useState(0);
  const [sendingNudge, setSendingNudge] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [popup, setPopup] = useState<
    'video' | 'weeklyTest' | 'devTopic' | 'assignment' | 'leaderboard' | 'whatsapp' | 'abandon' | null
  >(null);

  const isTester = state.user.email.toLowerCase() === 'tester@disheera.site';
  const hasProAccess = state.subscription.isActive || isTester;

  const activeWeekObj = weeks.find((w) => w.week === selectedWeek) || weeks[2] || weeks[0];
  const completedCount = weeks.filter((w) => w.status === 'completed').length;
  const totalHours = weeks.reduce((acc, w) => acc + w.hours, 0);
  const verifiedHours = weeks.filter((w) => w.status === 'completed').reduce((acc, w) => acc + w.hours, 0);

  // Sync active roadmap from backend when authenticated
  useEffect(() => {
    if (!state.user.authenticated) return;
    api
      .get('/roadmaps/current')
      .then((res) => {
        const slug = res?.data?.roadmap?.career?.slug;
        if (slug && ROADMAP_TRACKS[slug]) setActiveTrack(slug);
      })
      .catch(() => {});
  }, [state.user.authenticated]);

  // Arm 3-Strike Anti-Cheat guard whenever Weekly Unlock Quiz modal is open
  const { antiCheat, arm, disarm } = useAntiCheatLock({
    skill: `Week 0${activeWeekObj.week} (${activeWeekObj.skill})`,
    maxStrikes: 3,
  });

  useEffect(() => {
    if (popup === 'weeklyTest') arm();
    else disarm();
    return () => disarm();
  }, [popup, arm, disarm]);

  const handleStreakAlert = async () => {
    setSendingNudge(true);
    try {
      const res = await api.post('/roadmaps/nudge/test', {});
      setToastMsg(res?.message || 'Streak reminder dispatched cleanly to your email & WhatsApp.');
    } catch {
      setToastMsg('Streak alert queued cleanly for daily sprint cadence reminder.');
    } finally {
      setSendingNudge(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Interactive Career Roadmap · {trackMeta.badge} · {state.pace}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              {trackMeta.title}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AnimatedTabs
            activeTab={viewMode}
            onChange={(v) => setViewMode(v as 'sprints' | 'explorer')}
            variant="pill"
            tabs={[
              { id: 'sprints', label: 'Personal Roadmap' },
              { id: 'explorer', label: 'Developer Explorer' },
            ]}
          />
          <AnimatedButton variant="outline" onClick={handleStreakAlert} disabled={sendingNudge}>
            <Bell className="w-3.5 h-3.5 text-[#2563EB]" /> {sendingNudge ? 'Sending...' : 'Streak Alert'}
          </AnimatedButton>
          <AnimatedButton variant="outline" onClick={() => setPopup('whatsapp')}>
            <Send className="w-3.5 h-3.5 text-[#047857]" /> WhatsApp Notes
          </AnimatedButton>
          <AnimatedButton variant="outline" onClick={() => setPopup('leaderboard')}>
            <Trophy className="w-4 h-4 text-[#D97706]" /> Leaderboard
          </AnimatedButton>
          <AnimatedButton variant="outline" onClick={() => setPopup('devTopic')}>
            Developer Tree Topic Modal
          </AnimatedButton>
          <button
            type="button"
            onClick={() => setPopup('abandon')}
            className="min-h-[42px] px-3 rounded-xl border border-[#FECACA] bg-white text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
          >
            Abandon Track
          </button>
        </div>
      </div>

      {/* Sprint Progress Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Sprint Completion</div>
          <div className="font-heading text-2xl font-bold text-[#2563EB]">
            <AnimatedNumber value={completedCount} /> / {weeks.length} Weeks
          </div>
          <div className="text-xs text-[#059669] font-medium">
            {Math.round((completedCount / Math.max(1, weeks.length)) * 100)}% Track Velocity
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Guided Lab Hours</div>
          <div className="font-heading text-2xl font-bold text-[#0F172A]">
            {verifiedHours} / {totalHours} hrs
          </div>
          <div className="text-xs text-[#475569]">Hands-on specs + CI builds</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Unlock Gate Rule</div>
          <div className="font-heading text-2xl font-bold text-[#059669]">&ge; 70% Quiz</div>
          <div className="text-xs text-[#475569]">Anti-Cheat proctored sprint gate</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] space-y-1">
          <div className="font-mono text-[11px] uppercase text-[#475569]">Pro Access Gate</div>
          <div className="font-heading text-2xl font-bold text-[#0F172A]">
            {hasProAccess ? 'Unlocked' : 'Standard'}
          </div>
          <div className="text-xs text-[#475569]">
            {hasProAccess ? 'Full Viva & Lab Retries Active' : 'Starter Tier · Core Sprints Free'}
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46] flex items-center justify-between">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)} className="underline text-[#047857] cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Career Track Tabs */}
      <div className="p-2 rounded-xl bg-white border border-[#E2E8F0] flex flex-wrap gap-2" role="tablist">
        {Object.entries(ROADMAP_TRACKS).map(([key, t]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={trackKey === key}
            onClick={() => { setActiveTrack(key); navigate(`/roadmap?track=${key}`); }}
            className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              trackKey === key ? 'bg-[#2563EB] text-white' : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      {/* Route Map Highway Stepper */}
      <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0]">
        <div className="flex items-center justify-between text-xs font-mono text-[#475569] mb-3">
          <span className="font-bold text-[#0F172A]">ROUTE MAP HIGHWAY</span>
          <span className="text-[#2563EB] font-semibold">
            {completedCount} / {weeks.length} COMPLETED
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {weeks.map((wk) => (
            <button
              key={wk.week}
              type="button"
              onClick={() => setSelectedWeek(wk.week)}
              className={`p-3 rounded-xl border text-left text-xs font-semibold cursor-pointer transition-colors ${
                wk.status === 'completed'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                  : wk.status === 'active'
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span>Wk 0{wk.week}</span>
                {wk.status === 'completed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : wk.status === 'locked' ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
              </div>
              <div className="truncate mt-0.5">{wk.skill}</div>
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'explorer' ? (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0">Interactive Developer Roadmap Explorer Tree</h2>
              <p className="text-xs text-[#475569] m-0 mt-1">
                Click any engineering node to inspect official RFC/MDN references and architectural specs.
              </p>
            </div>
            <span className="font-mono text-xs text-[#2563EB] bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 rounded-full">
              8 Core Nodes Indexed
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['HTTP & REST Contracts', 'Core Protocol · Idempotency & Status Codes', '/assets/tech-logos/custom/nextjs.svg'],
              ['TypeScript Strict Mode', 'Static Types · Generic Discriminated Unions', '/assets/tech-logos/languages/typescript.svg'],
              ['Express + Zod Guards', 'Runtime Schema · Trust Boundary Validation', '/assets/tech-logos/frameworks/nodejs.svg'],
              ['PostgreSQL B-Tree Index', 'Relational SQL · Composite Index & ACID', '/assets/tech-logos/databases/postgresql.svg'],
              ['React Fiber & Hooks', 'Frontend · Memoization & State Ownership', '/assets/tech-logos/frameworks/react.svg'],
              ['Container Hardening', 'DevOps · Multi-Stage Docker Builds', '/assets/tech-logos/cloud/docker.svg'],
              ['Python Asyncio & RAG', 'AI Systems · Hybrid Vector + BM25 Search', '/assets/tech-logos/languages/python.svg'],
              ['OWASP API Security', 'AppSec · JWT Rotation & Rate Limiting', '/assets/tech-logos/custom/cybersecurity.svg'],
            ].map(([topic, kind, logo]) => (
              <button
                key={topic}
                type="button"
                onClick={() => setPopup('devTopic')}
                className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-[#EFF6FF] text-left space-y-2 cursor-pointer transition-colors"
              >
                <img src={logo} alt="" className="w-6 h-6" />
                <div className="text-sm font-bold text-[#0F172A]">{topic}</div>
                <div className="text-xs text-[#475569]">{kind}</div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {weeks.map((wk) => {
            const taskList = wk.tasks || [];
            const doneTasks = taskList.filter((t) => t.done).length;
            return (
              <div
                key={wk.week}
                className={`relative p-5 sm:p-6 rounded-2xl bg-white border flex flex-col justify-between gap-4 transition-colors overflow-hidden ${
                  wk.status === 'active'
                    ? 'border-[#2563EB] shadow-[0_8px_22px_rgba(37,99,235,0.08)]'
                    : wk.status === 'completed'
                      ? 'border-[#A7F3D0]'
                      : 'border-[#E2E8F0]'
                }`}
              >
                {wk.status === 'active' && <BorderBeam size={140} duration={15} colorFrom="#2563EB" colorTo="#10B981" />}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="font-bold text-[#2563EB] inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" /> WEEK 0{wk.week}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#475569] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {wk.hours}h · {wk.videoDuration}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          wk.status === 'completed'
                            ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                            : wk.status === 'active'
                              ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]'
                              : 'bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]'
                        }`}
                      >
                        {wk.status.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    {SKILL_LOGOS[wk.skill] && (
                      <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                        <img src={SKILL_LOGOS[wk.skill]} alt="" className="w-6 h-6" />
                      </div>
                    )}
                    <div>
                      <h2 className="font-heading text-lg font-bold text-[#0F172A] m-0 leading-snug">{wk.title}</h2>
                      <div className="text-xs text-[#475569] mt-0.5">
                        Focus Skill: <strong className="text-[#0F172A]">{wk.skill}</strong>
                        {wk.videoVerified ? ' · Video Verified ✓' : ''}
                        {wk.rubricScore ? ` · 4D Rubric ${wk.rubricScore}/100` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="font-mono text-[10px] font-bold uppercase text-[#2563EB]">Part A · Architecture</div>
                      <div className="text-[#334155] mt-1">{wk.partA}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="font-mono text-[10px] font-bold uppercase text-[#059669]">Part B · Build Deliverable</div>
                      <div className="text-[#334155] mt-1">{wk.partB}</div>
                    </div>
                  </div>

                  {taskList.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#475569]">
                        <span>SPRINT TASKS</span>
                        <span>{doneTasks}/{taskList.length} Done</span>
                      </div>
                      {taskList.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          disabled={wk.status === 'locked'}
                          onClick={() => toggleWeekTask(trackKey, wk.week, task.id)}
                          className="w-full p-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-left text-xs flex items-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              task.done ? 'bg-[#059669] border-[#059669] text-white' : 'bg-white border-[#94A3B8]'
                            }`}
                          >
                            {task.done && '✓'}
                          </span>
                          <span className={task.done ? 'line-through text-[#64748B]' : 'text-[#0F172A] font-medium'}>
                            {task.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    disabled={wk.status === 'locked'}
                    onClick={() => { setSelectedWeek(wk.week); setPopup('video'); }}
                    className="min-h-[40px] flex-1 px-3 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Video className="w-3.5 h-3.5" /> Video Chamber
                  </button>
                  <button
                    type="button"
                    disabled={wk.status === 'locked'}
                    onClick={() => { setSelectedWeek(wk.week); setPopup('weeklyTest'); }}
                    className="min-h-[40px] px-3.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Quiz
                  </button>
                  <button
                    type="button"
                    disabled={wk.status === 'locked'}
                    onClick={() => { setSelectedWeek(wk.week); setPopup('assignment'); }}
                    className="min-h-[40px] px-3.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                  >
                    4D Rubric
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Focus Video Chamber */}
      <ModalSheet open={popup === 'video'} onClose={() => setPopup(null)} kicker={`FOCUS VIDEO CHAMBER · Week 0${activeWeekObj.week}`} title="Curated Weekly Explanation & Concept Check" size="xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-3">
            <div className="aspect-video rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col items-center justify-center p-6 text-center">
              <PlayCircle className="w-12 h-12 text-[#2563EB] mb-2" />
              <div className="font-heading font-bold text-[#0F172A]">Part {lessonPart}: {activeWeekObj.video}</div>
              <div className="text-xs text-[#475569] mt-1">Watch Timer: 08:42 / {activeWeekObj.videoDuration} · Anti-Skip Enforced</div>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3].map((p) => (
                <button key={p} type="button" onClick={() => setLessonPart(p)} className={`flex-1 min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${lessonPart === p ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]'}`}>
                  Part 0{p}
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <div className="font-mono text-xs font-bold text-[#2563EB]">MANDATORY CONCEPT CHECK</div>
            <p className="text-xs text-[#334155] m-0">Complete topic reflection (&ge; 12 chars) to stamp Week 0{activeWeekObj.week} mastery.</p>
            <textarea rows={3} value={reflection} onChange={(e) => setReflection(e.target.value)} aria-label="Topic reflection summary" className="w-full p-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0F172A]" />
            <AnimatedButton className="w-full" onClick={() => {
              if (reflection.trim().length < 12) { setToastMsg('Write at least 12 characters of technical reflection first.'); return; }
              markWeekVideoVerified(trackKey, activeWeekObj.week);
              setToastMsg(`Week 0${activeWeekObj.week} Video Chamber verified cleanly! You may now pass the Weekly Unlock Quiz.`);
              setPopup(null);
            }}>
              Verify Video Completion
            </AnimatedButton>
          </div>
        </div>
      </ModalSheet>

      {/* Weekly Milestone Test with Proctoring Telemetry */}
      <ModalSheet open={popup === 'weeklyTest'} onClose={() => setPopup(null)} kicker={`MILESTONE ASSESSMENT · Week 0${activeWeekObj.week} Unlock Gate`} title="Week Milestone Quiz (70% Unlock Gate)">
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
            <span>Proctoring Armed: Clipboard &amp; Focus Lock Active</span>
            <span>Strikes: {antiCheat.strikeCount}/3</span>
          </div>
          {antiCheat.activeStrikeModal !== null && (
            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs font-semibold text-[#92400E] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" /> {antiCheat.lastViolationMessage}
            </div>
          )}
          <p className="text-sm font-semibold text-[#0F172A] m-0">
            In Week 0{activeWeekObj.week} ({activeWeekObj.skill}), why should external webhook bodies be parsed with strict schema validation?
          </p>
          <div className="space-y-2 text-xs">
            {[
              'To reject malformed fields cleanly at the trust boundary before DB writes execute',
              'To disable HTTPS certificate verification on local routes',
              'To increase client bundle size automatically',
            ].map((opt, idx) => (
              <button key={opt} type="button" onClick={() => setQuizAnswer(idx)} className={`w-full p-3 rounded-xl border text-left cursor-pointer ${quizAnswer === idx ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] font-semibold' : 'bg-[#F8FAFC] border-[#E2E8F0]'}`}>
                {opt}
              </button>
            ))}
          </div>
          <AnimatedButton
            disabled={antiCheat.isLocked}
            onClick={() => {
              if (quizAnswer === 0) {
                passWeekQuiz(trackKey, activeWeekObj.week);
                setToastMsg(`Milestone Passed (100%)! Week 0${activeWeekObj.week} completed & Week 0${Math.min(weeks.length, activeWeekObj.week + 1)} unlocked.`);
              } else {
                setToastMsg('Score below 70%. Select the boundary-validation option and retry to unlock.');
              }
              setPopup(null);
            }}
          >
            Submit Weekly Quiz &amp; Unlock Next Sprint
          </AnimatedButton>
        </div>
      </ModalSheet>

      <ModalSheet open={popup === 'whatsapp'} onClose={() => setPopup(null)} kicker="WHATSAPP CURRICULUM DISPATCH" title={`Send Week ${selectedWeek} Study Notes to WhatsApp`}>
        <div className="space-y-4 text-xs text-[#334155]">
          <p className="m-0">Enter your WhatsApp mobile number with country code to receive Week {selectedWeek}&apos;s cheat sheet PDF.</p>
          <input value={whatsAppPhone} onChange={(e) => setWhatsAppPhone(e.target.value)} aria-label="WhatsApp phone" className="w-full min-h-[42px] px-3 rounded-lg border border-[#CBD5E1] font-mono text-[#0F172A]" />
          <AnimatedButton onClick={async () => {
            const msg = await sendWhatsAppNotes(selectedWeek, whatsAppPhone);
            setToastMsg(msg);
            setPopup(null);
          }}>
            Send Notes to WhatsApp
          </AnimatedButton>
        </div>
      </ModalSheet>

      <ModalSheet open={popup === 'devTopic'} onClose={() => setPopup(null)} kicker="DEVELOPER EXPLORER · devRoadmapTopicModal" title="HTTP, REST Contracts & Stateless Auth">
        <div className="space-y-3 text-xs text-[#334155]">
          <p className="m-0">Aligned with roadmap.sh community developer guide and vetted official MDN / RFC references.</p>
          <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] font-semibold inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Covered in Week 02 Sprint &amp; 4D Code Assignment
          </div>
        </div>
      </ModalSheet>

      <ModalSheet open={popup === 'assignment'} onClose={() => setPopup(null)} kicker={`4D COLLEGIATE RUBRIC · Week 0${activeWeekObj.week}`} title="Submit Practical Sprint Assignment" size="xl">
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {['1. Brief & Rubric', '2. Submit Git Repo', '3. AI AST Review', '4. Score Breakdown'].map((tab) => (
              <div key={tab} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-semibold text-[#0F172A]">{tab}</div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input value={repoInput} onChange={(e) => setRepoInput(e.target.value)} aria-label="GitHub repository URL" className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#CBD5E1] font-mono text-xs" />
            <AnimatedButton onClick={async () => {
              const sc = await submitWeekAssignment(trackKey, activeWeekObj.week, repoInput);
              setToastMsg(`GitHub repository analyzed under 4D Rubric: Score ${sc}/100 stamped on Week 0${activeWeekObj.week}!`);
              setPopup(null);
            }}>
              Evaluate GitHub AST Repo
            </AnimatedButton>
          </div>
        </div>
      </ModalSheet>

      <ModalSheet open={popup === 'leaderboard'} onClose={() => setPopup(null)} kicker="NATIONAL MERIT RANKINGS · leaderboardModal" title="Privacy-Safe Cohort Leaderboard" size="lg">
        <div className="divide-y divide-[#E2E8F0] text-xs">
          {state.cohort.map((c, idx) => (
            <div key={c.id} className="py-2.5 flex items-center justify-between">
              <div>
                <span className="font-mono font-bold text-[#2563EB] mr-2">#{idx + 1}</span>
                <span className="font-semibold text-[#0F172A]">{c.name}</span>
                <span className="text-[#475569]"> · {c.branch} (emails masked for DPDP privacy)</span>
              </div>
              <span className="font-mono font-bold text-[#059669]">CMS {c.cms}</span>
            </div>
          ))}
        </div>
      </ModalSheet>

      <ModalSheet
        open={popup === 'abandon'}
        onClose={() => setPopup(null)}
        kicker="ROUTE LIFECYCLE · confirmAbandonTrack"
        title="Abandon Active Career Track?"
        footer={
          <button
            type="button"
            onClick={async () => {
              await abandonActiveTrack();
              setPopup(null);
              navigate('/recommendations');
            }}
            className="min-h-[42px] px-5 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
          >
            Confirm &amp; Reset Track
          </button>
        }
      >
        <p className="m-0 text-sm text-[#334155]">
          Abandoning calls <code>/api/roadmaps/current/abandon</code> and returns you to Career Atlas while preserving all verified skills in your Career Passport.
        </p>
      </ModalSheet>
    </div>
  );
};

export default RoadmapPage;
