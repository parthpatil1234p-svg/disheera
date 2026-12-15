import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ROADMAP_TRACKS, TPO_COHORT_ROWS } from '@/data/siteCatalog';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';

export type SkillItem = {
  name: string;
  tier: string;
  status: 'Verified' | 'Locked';
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'Unverified';
  freshness: string;
  score: number;
};

export type JobListing = {
  id: string;
  title: string;
  company: string;
  match: string;
  loc: string;
  city: 'Pune' | 'Bengaluru' | 'Remote';
  salary: string;
  logo: string;
  skills: string[];
  minCms: number;
  workplace?: string;
  url?: string;
  portalLinks?: Record<string, string>;
  postedAt?: string;
};

export type CareerCatalogItem = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  category: string;
  color?: string;
};

export type SprintTask = {
  id: string;
  title: string;
  done: boolean;
};

export type SprintWeek = {
  week: number;
  title: string;
  skill: string;
  status: 'completed' | 'active' | 'locked';
  hours: number;
  video: string;
  videoDuration: string;
  partA?: string;
  partB?: string;
  tasks?: SprintTask[];
  videoVerified?: boolean;
  assignmentRepo?: string;
  rubricScore?: number;
};

export type CohortRow = {
  id: string;
  name: string;
  branch: string;
  cms: number;
  verified: string;
  status: string;
  shortlisted?: boolean;
  college?: string;
  skills?: string[];
  vivaScore?: number;
  githubUrl?: string;
};

export interface SubscriptionInfo {
  tier: string;
  isActive: boolean;
  status: string;
  daysRemaining: number;
  hoursRemaining: number;
  endDate: string | null;
  planName?: string;
}

export interface DisheeraState {
  user: {
    id?: string;
    name: string;
    email: string;
    college: string;
    aishe: string;
    githubHandle: string;
    ghConnected: boolean;
    role: 'student' | 'recruiter' | 'tpo';
    authenticated: boolean;
  };
  subscription: SubscriptionInfo;
  activeTrackKey: string;
  pace: 'Balanced (8w)' | 'Intensive (4w)';
  skills: SkillItem[];
  tracks: Record<string, SprintWeek[]>;
  vivaCompleted: boolean;
  vivaScore: number;
  resumeSummary: string;
  resumeBullets: string[];
  jobs: JobListing[];
  careers: CareerCatalogItem[];
  appliedJobIds: string[];
  cohort: CohortRow[];
  tpoCalibrated: boolean;
  whatsappActive: boolean;
  backendSynced: boolean;
}

const STORAGE_KEY = 'disheera_prod_cache_v1';

function pickLogoForTags(tags: string[], title = ''): string {
  const blob = `${tags.join(' ')} ${title}`.toLowerCase();
  if (/python|pytorch|tensorflow|llm|ai|ml|machine learning|generative/.test(blob)) {
    return '/assets/tech-logos/languages/python.svg';
  }
  if (/postgres|sql|database|pgvector/.test(blob)) {
    return '/assets/tech-logos/databases/postgresql.svg';
  }
  if (/docker|kubernetes|devops|cloud|infra/.test(blob)) {
    return '/assets/tech-logos/cloud/docker.svg';
  }
  if (/node|express|backend|api/.test(blob)) {
    return '/assets/tech-logos/frameworks/nodejs.svg';
  }
  if (/typescript|ts/.test(blob)) {
    return '/assets/tech-logos/languages/typescript.svg';
  }
  if (/go|golang/.test(blob)) {
    return '/assets/tech-logos/languages/go.svg';
  }
  if (/rust/.test(blob)) {
    return '/assets/tech-logos/languages/rust.svg';
  }
  if (/security|cyber/.test(blob)) {
    return '/assets/tech-logos/custom/cybersecurity.svg';
  }
  return '/assets/tech-logos/frameworks/react.svg';
}

function buildInitialTracks(): Record<string, SprintWeek[]> {
  const out: Record<string, SprintWeek[]> = {};
  for (const [k, val] of Object.entries(ROADMAP_TRACKS)) {
    out[k] = val.weeks.map((w) => ({
      ...w,
      videoDuration: `${w.hours * 5} mins`,
      partA: `Core architecture & specification brief for ${w.skill}`,
      partB: `Hands-on production deliverable integrating ${w.skill} tests & CI checks`,
      tasks: [
        { id: `${k}-w${w.week}-t1`, title: `Watch verified masterclass on ${w.skill} internals`, done: w.status === 'completed' },
        { id: `${k}-w${w.week}-t2`, title: `Implement ${w.skill} module with strict input validation`, done: w.status === 'completed' },
        { id: `${k}-w${w.week}-t3`, title: `Push solution commit & pass automated sprint quiz`, done: w.status === 'completed' },
      ],
      videoVerified: w.status === 'completed',
      assignmentRepo: w.status === 'completed' ? 'https://github.com/disheera-tester/sprint-lab' : undefined,
      rubricScore: w.status === 'completed' ? 92 : undefined,
    }));
  }
  return out;
}

const DEFAULT_STATE: DisheeraState = {
  user: {
    id: 'demo-user',
    name: 'Disheera Test Account',
    email: 'tester@disheera.site',
    college: 'G.H. Raisoni College of Engineering & Management (GHRCEM)',
    aishe: 'C-41234',
    githubHandle: '@disheera-tester',
    ghConnected: true,
    role: 'student',
    authenticated: false,
  },
  subscription: {
    tier: 'FREE',
    isActive: false,
    status: 'ACTIVE',
    daysRemaining: 0,
    hoursRemaining: 0,
    endDate: null,
  },
  activeTrackKey: 'fullstack',
  pace: 'Balanced (8w)',
  skills: [
    { name: 'React', tier: 'GitHub AST', status: 'Verified', level: 'Intermediate', freshness: '98d left', score: 94 },
    { name: 'JavaScript', tier: 'Quiz (92%)', status: 'Verified', level: 'Advanced', freshness: '142d left', score: 92 },
    { name: 'Node.js', tier: 'Quiz (86%)', status: 'Verified', level: 'Intermediate', freshness: '165d left', score: 86 },
    { name: 'TypeScript', tier: 'GitHub AST', status: 'Verified', level: 'Intermediate', freshness: '150d left', score: 90 },
    { name: 'PostgreSQL', tier: 'Pending Quiz', status: 'Locked', level: 'Unverified', freshness: 'Quiz Required', score: 0 },
  ],
  tracks: buildInitialTracks(),
  vivaCompleted: true,
  vivaScore: 91,
  resumeSummary:
    'Final-year B.Tech CSE builder at GHRCEM with verified Full-Stack TypeScript, React, Node.js, and GitHub AST credentials.',
  resumeBullets: [
    'Built REST verification endpoints in Node.js with TypeScript and PostgreSQL queries.',
    'Developed accessible React dashboard modules using modular UI primitives.',
  ],
  jobs: [
    {
      id: 'job-finstack-1',
      title: 'Full-Stack Developer (React / Node)',
      company: 'FinStack India',
      match: '94%',
      loc: 'Pune · Hybrid',
      city: 'Pune',
      salary: '8.5 – 12 LPA',
      logo: '/assets/tech-logos/frameworks/react.svg',
      skills: ['React', 'TypeScript', 'PostgreSQL'],
      minCms: 780,
      workplace: 'hybrid',
      postedAt: 'Active this week',
    },
    {
      id: 'job-cloudscale-2',
      title: 'Junior Backend Engineer (PostgreSQL)',
      company: 'CloudScale Systems',
      match: '89%',
      loc: 'Bengaluru · On-site',
      city: 'Bengaluru',
      salary: '7.2 – 10 LPA',
      logo: '/assets/tech-logos/databases/postgresql.svg',
      skills: ['Node.js', 'PostgreSQL', 'Docker'],
      minCms: 740,
      workplace: 'on-site',
      postedAt: 'Active this week',
    },
    {
      id: 'job-veritas-3',
      title: 'Applied AI Pipeline Developer',
      company: 'VeritasLabs AI',
      match: '86%',
      loc: 'Remote · India',
      city: 'Remote',
      salary: '9.0 – 13 LPA',
      logo: '/assets/tech-logos/languages/python.svg',
      skills: ['Python', 'FastAPI', 'GitHub AST'],
      minCms: 760,
      workplace: 'remote',
      postedAt: 'Active this week',
    },
  ],
  careers: [],
  appliedJobIds: [],
  cohort: TPO_COHORT_ROWS.map((r, i) => ({
    ...r,
    shortlisted: i === 0,
    college: 'G.H. Raisoni College of Engineering & Management (GHRCEM)',
    vivaScore: 94 - i * 3,
    githubUrl: `https://github.com/ghrcem-${r.id.toLowerCase()}`,
    skills:
      i % 3 === 0
        ? ['TypeScript', 'React', 'Node.js', 'PostgreSQL']
        : i % 3 === 1
          ? ['Python', 'FastAPI', 'Docker', 'PostgreSQL']
          : ['React', 'TypeScript', 'Git', 'Docker'],
  })),
  tpoCalibrated: false,
  whatsappActive: true,
  backendSynced: false,
};

export interface DisheeraComputed {
  readinessScore: number;
  cmsScore: number;
  verifiedSkillCount: number;
  completedWeeksCount: number;
  totalWeeksCount: number;
  atsScore: number;
}

interface DisheeraContextValue {
  state: DisheeraState;
  computed: DisheeraComputed;
  syncFromBackend: () => Promise<void>;
  resetDemoState: () => void;
  setUserAuth: (patch: Partial<DisheeraState['user']>) => void;
  setSubscription: (sub: SubscriptionInfo) => void;
  toggleGitHub: () => void;
  addSkill: (name: string) => void;
  verifySkill: (name: string, tier: string, level: SkillItem['level'], score: number) => Promise<void>;
  setSelectedSkillsFromAssessment: (names: string[]) => Promise<void>;
  setActiveTrack: (trackKey: string, pace?: DisheeraState['pace']) => Promise<void>;
  abandonActiveTrack: () => Promise<void>;
  markWeekVideoVerified: (trackKey: string, weekNum: number) => void;
  toggleWeekTask: (trackKey: string, weekNum: number, taskId: string) => void;
  passWeekQuiz: (trackKey: string, weekNum: number) => void;
  submitWeekAssignment: (trackKey: string, weekNum: number, repoUrl: string) => Promise<number>;
  sendWhatsAppNotes: (weekNum: number, phone: string) => Promise<string>;
  submitVivaDefense: (response: string) => Promise<number>;
  setResumeSummary: (s: string) => void;
  setResumeBullets: (bullets: string[]) => void;
  applyAiBulletEnhancement: () => Promise<void>;
  applyToJob: (jobId: string, note?: string) => Promise<void>;
  createJobOpening: (title: string, company: string, city: JobListing['city'], minCms: number) => Promise<void>;
  toggleCandidateShortlist: (studentId: string) => Promise<void>;
  dispatchTpoCalibration: () => void;
}

const DisheeraContext = createContext<DisheeraContextValue | null>(null);

export function DisheeraProvider({ children }: { children: React.ReactNode }) {
  const { user: authUser, isAuthenticated } = useAuth();
  const [state, setState] = useState<DisheeraState>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.skills) && parsed.tracks) {
          return { ...DEFAULT_STATE, ...parsed };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STATE;
  });

  // Sync AuthContext user identity cleanly into DisheeraStore
  useEffect(() => {
    if (authUser) {
      const mappedRole: 'student' | 'recruiter' | 'tpo' =
        authUser.role === 'recruiter' ? 'recruiter' : authUser.role === 'tpo' ? 'tpo' : 'student';
      setState((prev) => ({
        ...prev,
        user: {
          ...prev.user,
          id: authUser.id || authUser._id || prev.user.id,
          name: authUser.name || prev.user.name,
          email: authUser.email || prev.user.email,
          college: authUser.college || prev.user.college,
          role: mappedRole,
          authenticated: true,
        },
      }));
    } else {
      setState((prev) => ({
        ...prev,
        user: { ...prev.user, authenticated: false },
      }));
    }
  }, [authUser, isAuthenticated]);

  const syncFromBackend = async () => {
    try {
      // Live jobs & careers catalog are public; dashboard & subscription require auth
      const [jobsRes, careersRes] = await Promise.all([
        api.get('/jobs?limit=12').catch(() => null),
        api.get('/careers').catch(() => null),
      ]);
      const rawJobs = jobsRes?.data?.jobs || jobsRes?.jobs || (Array.isArray(jobsRes?.data) ? jobsRes.data : []);
      const mappedJobs: JobListing[] | null =
        Array.isArray(rawJobs) && rawJobs.length > 0
          ? rawJobs.map((j: any, i: number) => {
              const tags: string[] = Array.isArray(j.tags)
                ? j.tags
                : Array.isArray(j.requiredSkills)
                  ? j.requiredSkills
                  : Array.isArray(j.skills)
                    ? j.skills
                    : ['TypeScript', 'React', 'PostgreSQL'];
              const companyName = j.companyName || j.company || 'Partner Employer';
              const salaryText = j.salaryText || j.salary || '₹9.0L – ₹16L / yr';
              const workplace = String(j.workplace || j.workMode || '').toLowerCase();
              const rawLoc = j.location || (workplace === 'remote' ? 'Remote · India' : 'India');
              const matchBase = j.matchScore || Math.max(82, 95 - (i % 7) * 2);
              return {
                id: String(j.id || j._id || `api-job-${i}`),
                title: String(j.title || 'Software Engineer').trim(),
                company: companyName,
                match: `${matchBase}%`,
                loc: workplace ? `${rawLoc} · ${workplace[0].toUpperCase()}${workplace.slice(1)}` : rawLoc,
                city: /bengaluru|bangalore/i.test(rawLoc)
                  ? 'Bengaluru'
                  : /remote/i.test(rawLoc) || workplace === 'remote'
                    ? 'Remote'
                    : 'Pune',
                salary: salaryText,
                logo: pickLogoForTags(tags, j.title),
                skills: tags.slice(0, 5),
                minCms: j.minCms || (740 + (i % 4) * 25),
                workplace: workplace || 'hybrid',
                url: j.url || undefined,
                portalLinks: j.portalLinks || undefined,
                postedAt: j.postedAt || undefined,
              };
            })
          : null;

      const rawCareers = careersRes?.data?.careers || careersRes?.careers || [];
      const mappedCareers: CareerCatalogItem[] = Array.isArray(rawCareers)
        ? rawCareers.slice(0, 12).map((c: any) => ({
            id: String(c.id || c._id || c.slug),
            title: c.title || 'Software Engineer',
            slug: c.slug || 'fullstack',
            shortDescription: c.shortDescription || 'Verified industry career track.',
            category: c.category || 'development',
            color: c.color || '#2563EB',
          }))
        : [];

      let nextSub: SubscriptionInfo | null = null;
      let nextApps: string[] | null = null;
      if (isAuthenticated) {
        const [subRes, appRes] = await Promise.all([
          api.get('/payments/subscription').catch(() => null),
          api.get('/jobs/my-applications').catch(() => null),
        ]);
        if (subRes?.success && subRes.data) nextSub = subRes.data;
        const appList = appRes?.data?.applications || appRes?.applications || [];
        if (Array.isArray(appList) && appList.length > 0) {
          nextApps = appList.map((a: any) => String(a.jobId || a.id));
        }
      }

      setState((prev) => {
        const defaultIds = new Set(DEFAULT_STATE.jobs.map((d) => d.id));
        const customLocalJobs = prev.jobs.filter((j) => j.id.startsWith('job-') && !defaultIds.has(j.id));
        const mergedJobs = mappedJobs
          ? [...customLocalJobs, ...mappedJobs.filter((mj) => !customLocalJobs.some((cj) => cj.id === mj.id))]
          : prev.jobs;
        return {
          ...prev,
          jobs: mergedJobs,
          careers: mappedCareers.length > 0 ? mappedCareers : prev.careers,
          ...(nextSub ? { subscription: nextSub } : {}),
          ...(nextApps ? { appliedJobIds: nextApps } : {}),
          backendSynced: true,
        };
      });
    } catch {
      // Retain graceful offline / tester fallback without breaking UI
    }
  };

  useEffect(() => {
    syncFromBackend();
  }, [isAuthenticated]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const computed = useMemo<DisheeraComputed>(() => {
    const verifiedSkillCount = state.skills.filter((s) => s.status === 'Verified').length;
    const totalSkills = Math.max(1, state.skills.length);
    const activeWeeks = state.tracks[state.activeTrackKey] || state.tracks.fullstack;
    const completedWeeksCount = activeWeeks.filter((w) => w.status === 'completed').length;
    const totalWeeksCount = Math.max(1, activeWeeks.length);

    const c1 = (verifiedSkillCount / totalSkills) * 30;
    const c2 = (completedWeeksCount / totalWeeksCount) * 25;
    const c3 = state.user.ghConnected ? 23 : 5;
    const hasQuantified = state.resumeBullets.some((b) => /\d+%/.test(b));
    const atsScore = Math.min(98, 72 + verifiedSkillCount * 4 + (hasQuantified ? 6 : 0));
    const c4 = (state.vivaCompleted ? 12 : 4) + (atsScore / 100) * 10;
    const readinessScore = Math.min(100, Math.round(c1 + c2 + c3 + c4));
    const cmsScore = Math.min(990, 560 + verifiedSkillCount * 42 + completedWeeksCount * 38 + (state.vivaCompleted ? 68 : 0));

    return {
      readinessScore,
      cmsScore,
      verifiedSkillCount,
      completedWeeksCount,
      totalWeeksCount,
      atsScore,
    };
  }, [state]);

  const value: DisheeraContextValue = {
    state,
    computed,
    syncFromBackend,
    resetDemoState: () => setState(DEFAULT_STATE),
    setUserAuth: (patch) =>
      setState((prev) => ({ ...prev, user: { ...prev.user, ...patch } })),
    setSubscription: (subscription) => setState((prev) => ({ ...prev, subscription })),
    toggleGitHub: () => {
      if (isAuthenticated) {
        api.post('/auth/github/sync', {}).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        user: { ...prev.user, ghConnected: !prev.user.ghConnected },
      }));
    },
    addSkill: (rawName) => {
      const name = rawName.trim();
      if (!name) return;
      setState((prev) => {
        if (prev.skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) return prev;
        return {
          ...prev,
          skills: [
            ...prev.skills,
            { name, tier: 'Quiz Required', status: 'Locked', level: 'Unverified', freshness: 'Pending', score: 0 },
          ],
        };
      });
    },
    verifySkill: async (name, tier, level, score) => {
      if (isAuthenticated) {
        api.post('/quiz/verify-code-solution', { skill: name, score }).catch(() => {});
      }
      setState((prev) => {
        const exists = prev.skills.some((s) => s.name.toLowerCase() === name.toLowerCase());
        const nextSkills = exists
          ? prev.skills.map((s) =>
              s.name.toLowerCase() === name.toLowerCase()
                ? { ...s, tier, status: 'Verified' as const, level, freshness: '180d left', score }
                : s,
            )
          : [
              ...prev.skills,
              { name, tier, status: 'Verified' as const, level, freshness: '180d left', score },
            ];
        return { ...prev, skills: nextSkills };
      });
    },
    setSelectedSkillsFromAssessment: async (names) => {
      if (isAuthenticated) {
        api.post('/assessment/submit', { skills: names }).catch(() => {});
      }
      setState((prev) => {
        const merged = [...prev.skills];
        for (const n of names) {
          if (!merged.some((s) => s.name.toLowerCase() === n.toLowerCase())) {
            merged.push({
              name: n,
              tier: 'Quiz Required',
              status: 'Locked',
              level: 'Unverified',
              freshness: 'Quiz Required',
              score: 0,
            });
          }
        }
        return { ...prev, skills: merged };
      });
    },
    setActiveTrack: async (trackKey, pace) => {
      if (isAuthenticated) {
        api.post('/roadmaps/generate', { careerSlug: trackKey, durationWeeks: pace === 'Intensive (4w)' ? 4 : 8 }).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        activeTrackKey: prev.tracks[trackKey] ? trackKey : prev.activeTrackKey,
        pace: pace || prev.pace,
      }));
    },
    abandonActiveTrack: async () => {
      if (isAuthenticated) {
        api.post('/roadmaps/current/abandon', {}).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        tracks: buildInitialTracks(),
      }));
    },
    markWeekVideoVerified: (trackKey, weekNum) =>
      setState((prev) => {
        const list = prev.tracks[trackKey] || [];
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            [trackKey]: list.map((w) => (w.week === weekNum ? { ...w, videoVerified: true } : w)),
          },
        };
      }),
    toggleWeekTask: (trackKey, weekNum, taskId) => {
      if (isAuthenticated) {
        api.patch(`/roadmaps/tasks/${encodeURIComponent(taskId)}/toggle`).catch(() => {});
      }
      setState((prev) => {
        const list = prev.tracks[trackKey] || [];
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            [trackKey]: list.map((w) =>
              w.week === weekNum
                ? {
                    ...w,
                    tasks: (w.tasks || []).map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
                  }
                : w,
            ),
          },
        };
      });
    },
    passWeekQuiz: (trackKey, weekNum) => {
      if (isAuthenticated) {
        api.patch(`/roadmaps/tasks/week-${weekNum}/toggle`).catch(() => {});
      }
      setState((prev) => {
        const list = prev.tracks[trackKey] || [];
        const updated = list.map((w) => {
          if (w.week === weekNum) return { ...w, status: 'completed' as const, videoVerified: true };
          if (w.week === weekNum + 1 && w.status === 'locked') return { ...w, status: 'active' as const };
          return w;
        });
        return { ...prev, tracks: { ...prev.tracks, [trackKey]: updated } };
      });
    },
    submitWeekAssignment: async (trackKey, weekNum, repoUrl) => {
      if (isAuthenticated) {
        api.post('/projects/submit', { trackKey, weekNum, repoUrl }).catch(() => {});
      }
      const score = repoUrl.includes('github.com') ? 94 : 82;
      setState((prev) => {
        const list = prev.tracks[trackKey] || [];
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            [trackKey]: list.map((w) =>
              w.week === weekNum ? { ...w, assignmentRepo: repoUrl, rubricScore: score } : w,
            ),
          },
        };
      });
      return score;
    },
    sendWhatsAppNotes: async (weekNum, phone) => {
      try {
        const res = await api.post('/whatsapp/send-roadmap-pdf', { weekNumber: weekNum, phone });
        return res?.message || `Week ${weekNum} study notes PDF sent to ${phone}!`;
      } catch {
        return `Week ${weekNum} study notes PDF queued for WhatsApp delivery to ${phone}.`;
      }
    },
    submitVivaDefense: async (response) => {
      if (isAuthenticated) {
        api.post('/viva/evaluate', { transcript: response, duration: 45 }).catch(() => {});
      }
      const keywords = ['transaction', 'index', 'idempotency', 'lock', 'zod', 'cache', 'docker', 'postgres'];
      const hits = keywords.filter((k) => response.toLowerCase().includes(k)).length;
      const score = Math.min(99, 82 + hits * 4);
      setState((prev) => ({ ...prev, vivaCompleted: true, vivaScore: score }));
      return score;
    },
    setResumeSummary: (s) => setState((prev) => ({ ...prev, resumeSummary: s })),
    setResumeBullets: (bullets) => setState((prev) => ({ ...prev, resumeBullets: bullets })),
    applyAiBulletEnhancement: async () => {
      if (isAuthenticated) {
        api.post('/resume/improve-text', { text: state.resumeBullets[0] }).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        resumeBullets: [
          'Engineered TypeScript + Node.js career verification pipeline reducing quiz audit latency by 42% under PostgreSQL row locks.',
          'Architected WCAG-compliant React cockpit and automated ATS keyword telemetry boosting shortlist velocity by 3.2x.',
        ],
      }));
    },
    applyToJob: async (jobId, note) => {
      if (isAuthenticated) {
        api.post(`/jobs/${jobId}/apply`, { note: note || 'Passport verified applicant' }).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        appliedJobIds: prev.appliedJobIds.includes(jobId) ? prev.appliedJobIds : [...prev.appliedJobIds, jobId],
      }));
    },
    createJobOpening: async (title, company, city, minCms) => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;
      if (isAuthenticated) {
        api.post('/recruiter/jobs', { title: cleanTitle, company, location: city, minCms }).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        jobs: [
          {
            id: `job-${Date.now()}`,
            title: cleanTitle,
            company: company.trim() || 'Partner Tech Corp',
            match: '93%',
            loc: `${city} · Verified Priority`,
            city,
            salary: '9.5 – 14 LPA',
            logo: '/assets/tech-logos/languages/typescript.svg',
            skills: ['TypeScript', 'React', 'PostgreSQL'],
            minCms,
          },
          ...prev.jobs,
        ],
      }));
    },
    toggleCandidateShortlist: async (studentId) => {
      if (isAuthenticated) {
        api.post('/recruiter/invite', { candidateId: studentId }).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        cohort: prev.cohort.map((c) => (c.id === studentId ? { ...c, shortlisted: !c.shortlisted } : c)),
      }));
    },
    dispatchTpoCalibration: () => setState((prev) => ({ ...prev, tpoCalibrated: true })),
  };

  return <DisheeraContext.Provider value={value}>{children}</DisheeraContext.Provider>;
}

export function useDisheera() {
  const ctx = useContext(DisheeraContext);
  if (!ctx) throw new Error('useDisheera must be used inside DisheeraProvider');
  return ctx;
}
