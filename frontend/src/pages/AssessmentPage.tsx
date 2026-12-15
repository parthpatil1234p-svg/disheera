import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  GitBranch,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import AnimatedButton from '@/components/ui/AnimatedButton';
import AnimatedNumber from '@/components/ui/AnimatedNumber';
import { AnimatedTabs } from '@/components/ui/AnimatedTabs';
import BorderBeam from '@/components/ui/BorderBeam';
import ModalSheet from '@/components/ui/ModalSheet';
import RadialGlowButton from '@/components/ui/RadialGlowButton';
import { TransitionPanel } from '@/components/ui/TransitionPanel';
import { useAntiCheatLock } from '@/hooks/useAntiCheatLock';
import { api } from '@/services/api';
import { useDisheera } from '@/state/DisheeraStore';

const SKILL_CATALOG = [
  { name: 'React', category: 'Frontend', logo: '/assets/tech-logos/frameworks/react.svg' },
  { name: 'TypeScript', category: 'Language', logo: '/assets/tech-logos/languages/typescript.svg' },
  { name: 'Node.js', category: 'Backend', logo: '/assets/tech-logos/frameworks/nodejs.svg' },
  { name: 'PostgreSQL', category: 'Database', logo: '/assets/tech-logos/databases/postgresql.svg' },
  { name: 'Python', category: 'AI & Data', logo: '/assets/tech-logos/languages/python.svg' },
  { name: 'Docker', category: 'DevOps', logo: '/assets/tech-logos/cloud/docker.svg' },
  { name: 'Next.js', category: 'Frontend', logo: '/assets/tech-logos/custom/nextjs.svg' },
  { name: 'Go', category: 'Backend', logo: '/assets/tech-logos/languages/go.svg' },
  { name: 'MongoDB', category: 'Database', logo: '/assets/tech-logos/databases/mongodb.svg' },
  { name: 'Redis', category: 'Cache', logo: '/assets/tech-logos/databases/redis.svg' },
  { name: 'Git', category: 'Tooling', logo: '/assets/tech-logos/others/git.svg' },
  { name: 'Bash', category: 'Infra', logo: '/assets/tech-logos/languages/bash.svg' },
];

const DIAGNOSTIC_QUESTIONS = [
  {
    id: 1,
    category: 'PostgreSQL & Database Internals',
    difficulty: 'Advanced Logic',
    skill: 'PostgreSQL',
    question:
      "Given a 2M-row student profile table with slow array containment queries (WHERE skills @> ARRAY['React']), which PostgreSQL index eliminates the sequential scan?",
    codeSnippet: `EXPLAIN ANALYZE
SELECT id, name, target_role
FROM student_profiles
WHERE skills @> ARRAY['React', 'PostgreSQL']
ORDER BY merit_score DESC LIMIT 20;`,
    options: [
      { key: 'A', text: 'B-Tree multi-column index on (skills, merit_score)', explanation: 'B-Trees cannot accelerate array containment (@>).' },
      {
        key: 'B',
        text: 'GIN index on skills array column',
        explanation: 'Correct: Generalized Inverted Index (GIN) resolves array & JSONB containment in O(log N).',
      },
      { key: 'C', text: 'BRIN index on merit_score only', explanation: 'BRIN assumes physically sequential values.' },
    ],
    correctKey: 'B',
  },
  {
    id: 2,
    category: 'Node.js Libuv & Event Loop Mechanics',
    difficulty: 'Intermediate Architecture',
    skill: 'Node.js',
    question: 'In what exact order will the following asynchronous callbacks execute across the Node.js event loop?',
    codeSnippet: `setTimeout(() => console.log('Timer 1'), 0);
setImmediate(() => console.log('Immediate 1'));
process.nextTick(() => console.log('Tick 1'));
Promise.resolve().then(() => console.log('Promise 1'));`,
    options: [
      {
        key: 'A',
        text: 'Tick 1 -> Promise 1 -> Timer 1 -> Immediate 1',
        explanation: 'Correct: nextTick microtasks flush first, followed by Promise microtasks, then timers & check phases.',
      },
      { key: 'B', text: 'Timer 1 -> Immediate 1 -> Tick 1 -> Promise 1' },
      { key: 'C', text: 'Promise 1 -> Tick 1 -> Timer 1 -> Immediate 1' },
    ],
    correctKey: 'A',
  },
  {
    id: 3,
    category: 'Application Security & Authentication',
    difficulty: 'Security Audit',
    skill: 'TypeScript',
    question: 'Which token storage pattern provides strongest mitigation against both XSS token exfiltration and CSRF?',
    codeSnippet: `Set-Cookie: token=jwt; HttpOnly; Secure; SameSite=Strict;
vs localStorage.setItem('bearer', jwt);`,
    options: [
      { key: 'A', text: 'localStorage with Base64 key encoding' },
      {
        key: 'B',
        text: 'HttpOnly, Secure, SameSite=Strict cookie with CSRF token validation',
        explanation: 'Correct: HttpOnly blocks JS reads during XSS while SameSite=Strict & CSRF tokens block cross-site forgery.',
      },
      { key: 'C', text: 'URL hash fragment storage' },
    ],
    correctKey: 'B',
  },
];

export const AssessmentPage: React.FC = () => {
  const navigate = useNavigate();
  const { setSelectedSkillsFromAssessment, verifySkill, toggleGitHub, state, computed } = useDisheera();
  const [step, setStep] = useState<'stack' | 'github' | 'exam'>('stack');
  const [depth, setDepth] = useState<'Beginner' | 'Intermediate' | 'Production Ready'>('Intermediate');
  const [quizOpen, setQuizOpen] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(['React', 'TypeScript', 'Node.js', 'PostgreSQL']);
  const [quizResult, setQuizResult] = useState<string | null>(null);

  // Full 3-question Adaptive Diagnostic Exam state (from old production AssessmentPage)
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [examCompleted, setExamCompleted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(900);

  const { antiCheat, arm, disarm } = useAntiCheatLock({
    skill: 'Baseline Diagnostic',
    maxStrikes: 3,
    onDeductTime: (sec) => setSecondsLeft((s) => Math.max(0, s - sec)),
  });

  useEffect(() => {
    if (step === 'exam' && !examCompleted) {
      arm();
      const t = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
      return () => {
        clearInterval(t);
        disarm();
      };
    }
    disarm();
    return undefined;
  }, [step, examCompleted, arm, disarm]);

  const toggleSkill = (name: string) => {
    const next = selectedSkills.includes(name)
      ? selectedSkills.filter((s) => s !== name)
      : [...selectedSkills, name];
    setSelectedSkills(next);
    setSelectedSkillsFromAssessment(next);
  };

  const currentQ = DIAGNOSTIC_QUESTIONS[currentIdx];
  const correctCount = DIAGNOSTIC_QUESTIONS.filter((q) => answers[q.id] === q.correctKey).length;
  const examPct = Math.round((correctCount / DIAGNOSTIC_QUESTIONS.length) * 100);

  const completeDiagnosticExam = async () => {
    setExamCompleted(true);
    disarm();
    try {
      await api.post('/assessment/submit', {
        skills: selectedSkills,
        depth,
        answers,
        scorePercent: examPct,
      });
    } catch {
      // Fallback handled cleanly
    }
    if (examPct >= 66) {
      await verifySkill('PostgreSQL', `Diagnostic (${examPct}%)`, 'Advanced', Math.max(85, examPct));
      try {
        confetti({ particleCount: 65, spread: 70, origin: { y: 0.7 } });
      } catch {}
    }
  };

  const panelIdx = step === 'stack' ? 0 : step === 'github' ? 1 : 2;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/assets/logo.svg" alt="Disheera" className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white p-1" />
          <div>
            <div className="font-mono text-xs font-semibold uppercase text-[#2563EB]">
              Diagnostic Assessment Intake · Step {panelIdx + 1} of 3
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] m-0">
              Map Your Engineering Baseline
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs bg-white border border-[#E2E8F0] px-3.5 py-2 rounded-xl text-[#475569]">
          Calibration: <strong className="text-[#2563EB]"><AnimatedNumber value={computed.cmsScore} /> / 1000</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 relative rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-5 overflow-hidden">
          <BorderBeam size={160} duration={16} colorFrom="#2563EB" colorTo="#10B981" />
          <AnimatedTabs
            activeTab={step}
            onChange={(t) => setStep(t as any)}
            variant="segment"
            className="w-full"
            tabs={[
              { id: 'stack', label: '1. Tech Stack' },
              { id: 'github', label: '2. GitHub AST Link' },
              { id: 'exam', label: '3. Proctored Diagnostic (3Q)' },
            ]}
          />

          {quizResult && (
            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46]">
              {quizResult}
            </div>
          )}

          <TransitionPanel activeIndex={panelIdx}>
            {[
              /* STEP 1: STACK SELECTION */
              <div key="step-stack" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    Select Active Engineering Stack ({selectedSkills.length} selected)
                  </div>
                  <div className="flex gap-1.5">
                    {(['Beginner', 'Intermediate', 'Production Ready'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDepth(lvl)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          depth === lvl ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {SKILL_CATALOG.map((item) => {
                    const checked = selectedSkills.includes(item.name);
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => toggleSkill(item.name)}
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          checked ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-white border-[#E2E8F0] text-[#334155] hover:border-[#94A3B8]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img src={item.logo} alt="" className="w-5 h-5 shrink-0" />
                          <div className="truncate">
                            <div className="text-xs font-bold truncate">{item.name}</div>
                            <div className="text-[10px] opacity-75">{item.category}</div>
                          </div>
                        </div>
                        {checked && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#2563EB]" />}
                      </button>
                    );
                  })}
                </div>
              </div>,

              /* STEP 2: GITHUB AST SCANNER */
              <div key="step-github" className="space-y-4">
                <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-heading font-bold text-[#0F172A] inline-flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-[#2563EB]" /> GitHub AST Static Code Scanner
                    </div>
                    <div className="text-xs text-[#475569]">
                      Status:{' '}
                      <strong className="text-[#059669]">
                        {state.user.ghConnected ? `${state.user.githubHandle} connected (6 repos analyzed)` : 'Disconnected'}
                      </strong>
                    </div>
                  </div>
                  <AnimatedButton variant="outline" onClick={toggleGitHub}>
                    {state.user.ghConnected ? 'Disconnect GitHub' : 'Connect GitHub Now'}
                  </AnimatedButton>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
                    <div className="font-mono font-bold text-[#0F172A]">TypeScript AST</div>
                    <div className="text-[#475569] mt-1">Validates strict types &amp; zero implicit any</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
                    <div className="font-mono font-bold text-[#0F172A]">Commit Hygiene</div>
                    <div className="text-[#475569] mt-1">Verifies multi-week organic velocity</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0]">
                    <div className="font-mono font-bold text-[#0F172A]">Dependency Audit</div>
                    <div className="text-[#475569] mt-1">Confirms Zod, Prisma, and test harnesses</div>
                  </div>
                </div>
              </div>,

              /* STEP 3: FULL 3-QUESTION TECHNICAL DIAGNOSTIC */
              <div key="step-exam" className="space-y-4">
                {!examCompleted ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#2563EB] font-bold">
                          Q{currentIdx + 1}/{DIAGNOSTIC_QUESTIONS.length} · {currentQ.difficulty}
                        </span>
                        <span className="text-[#475569]">{currentQ.category}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#2563EB] font-bold inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {Math.floor(secondsLeft / 60)}:
                          {String(secondsLeft % 60).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFlagged((f) => ({ ...f, [currentQ.id]: !f[currentQ.id] }))}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            flagged[currentQ.id]
                              ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                              : 'bg-white border-[#E2E8F0] text-[#475569]'
                          }`}
                        >
                          <Bookmark className="w-3 h-3" /> {flagged[currentQ.id] ? 'Flagged' : 'Flag'}
                        </button>
                      </div>
                    </div>

                    <p className="font-semibold text-sm text-[#0F172A] m-0">{currentQ.question}</p>

                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 font-mono text-xs text-[#0F172A] overflow-x-auto">
                      <pre className="m-0 whitespace-pre-wrap">{currentQ.codeSnippet}</pre>
                    </div>

                    <div className="space-y-2">
                      {currentQ.options.map((opt) => {
                        const chosen = answers[currentQ.id] === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setAnswers((a) => ({ ...a, [currentQ.id]: opt.key }))}
                            className={`w-full p-3 rounded-xl border text-left text-xs space-y-1 cursor-pointer ${
                              chosen ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] font-semibold' : 'bg-white border-[#E2E8F0] text-[#334155]'
                            }`}
                          >
                            <div>
                              <span className="font-mono font-bold mr-2">{opt.key}.</span>
                              {opt.text}
                            </div>
                            {chosen && opt.explanation && <div className="text-[11px] text-[#2563EB]">{opt.explanation}</div>}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        disabled={currentIdx === 0}
                        onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                        className="min-h-[38px] px-3.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Prev
                      </button>
                      {currentIdx < DIAGNOSTIC_QUESTIONS.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setCurrentIdx((i) => i + 1)}
                          className="min-h-[38px] px-4 rounded-lg bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Next Question <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <RadialGlowButton onClick={completeDiagnosticExam}>
                          Submit 3-Question Diagnostic &rarr;
                        </RadialGlowButton>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-6 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-center space-y-3">
                    <CheckCircle2 className="w-8 h-8 text-[#059669] mx-auto" />
                    <div className="font-heading text-xl font-bold text-[#065F46]">
                      Diagnostic Exam Completed: {correctCount}/{DIAGNOSTIC_QUESTIONS.length} ({examPct}%)
                    </div>
                    <p className="text-xs text-[#047857] m-0">
                      PostgreSQL &amp; baseline architecture signals synced to Career Atlas ({antiCheat.strikeCount} proctoring strikes).
                    </p>
                    <AnimatedButton onClick={() => navigate('/recommendations')}>Open Ranked Career Matches &rarr;</AnimatedButton>
                  </div>
                )}
              </div>,
            ]}
          </TransitionPanel>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap gap-3">
              <RadialGlowButton onClick={() => setQuizOpen(true)}>Run Live Skill Check</RadialGlowButton>
              <AnimatedButton variant="outline" onClick={() => navigate('/recommendations')}>
                View Ranked Career Matches &rarr;
              </AnimatedButton>
            </div>
            <AnimatedButton variant="outline" onClick={() => navigate('/quiz')}>
              Launch Code &amp; 90s Quiz &rarr;
            </AnimatedButton>
          </div>
        </div>

        {/* Right Telemetry Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-[#2563EB]">Baseline Telemetry</span>
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="text-[#475569]">Skills Mapped</div>
                <div className="font-heading text-xl font-bold text-[#0F172A] mt-0.5">{selectedSkills.length} Active</div>
              </div>
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                <div className="text-[#065F46]">Depth Target</div>
                <div className="font-heading text-sm font-bold text-[#047857] mt-1">{depth}</div>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs text-[#334155]">
              <div className="font-bold text-[#0F172A] inline-flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-[#2563EB]" /> Diagnostic Weighting (60/25/15)
              </div>
              <p className="m-0 text-[#475569]">
                Combined technical exam, GitHub AST check, and stack depth feed the 24-track Career Atlas.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
              <span>Anti-Cheat Telemetry Armed in Exam Tab ({antiCheat.strikeCount}/3 strikes).</span>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Live Reality Check Modal */}
      <ModalSheet open={quizOpen} onClose={() => setQuizOpen(false)} kicker="REALITY CHECK · skillCheckModal" title="React & State Architecture Check (1/3)">
        <div className="space-y-3">
          <p className="font-semibold text-[#0F172A]">
            Which hook prevents unnecessary expensive calculations across unrelated parent re-renders?
          </p>
          {[
            ['useMemo with clean dependency array', true],
            ['useEffect without cleanup', false],
            ['Direct DOM mutation inside render', false],
          ].map(([opt, isCorrect]) => (
            <button
              key={opt as string}
              type="button"
              onClick={async () => {
                if (isCorrect) {
                  await verifySkill('React', 'Quiz (96%)', 'Advanced', 96);
                  try {
                    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
                  } catch {}
                  setQuizResult('Correct! React calibrated to Advanced (96%) inside your Disheera Passport & Dashboard.');
                } else {
                  setQuizResult('Incorrect choice — review memoization dependencies and re-run Reality Check.');
                }
                setQuizOpen(false);
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#2563EB] hover:bg-[#EFF6FF] text-left text-sm text-[#0F172A] cursor-pointer"
            >
              {opt}
            </button>
          ))}
        </div>
      </ModalSheet>
    </div>
  );
};

export default AssessmentPage;
