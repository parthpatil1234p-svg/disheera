/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * controllers/itclController.js — ITCL (Introduction to Coding Languages) API
 *
 * Uses existing User.profileStatus JSONB and Attempt table (type = 'itcl_verification')
 * so no Prisma schema migration is required.
 */

const crypto = require('crypto');
const User = require('../models/User');
const Attempt = require('../models/Attempt');
const YoutubeCache = require('../models/YoutubeCache');
const { prisma } = require('../config/prisma');
const { normalizeVideoLanguage, applyResolvedVideoToTask } = require('../services/youtubeService');
const {
  ITCL_PASS_PERCENT,
  ITCL_COOLDOWN_HOURS,
  ITCL_QUIZ_DURATION_MINUTES,
  ITCL_LANGUAGES,
  ITCL_WEEKS,
  ITCL_QUESTION_BANK,
  isItclExemptUser,
  normalizeItclLanguage,
  buildItclWeeksForLanguage,
  buildItclCacheKey,
} = require('../data/itclCurriculum');

function parseProfileStatus(user) {
  if (!user) return {};
  if (typeof user.profileStatus === 'string') {
    try { return JSON.parse(user.profileStatus || '{}'); } catch (_) { return {}; }
  }
  return user.profileStatus && typeof user.profileStatus === 'object' ? { ...user.profileStatus } : {};
}

function getItclState(user) {
  const ps = parseProfileStatus(user);
  const completedWeeks = Array.isArray(ps.itclCompletedWeeks)
    ? [...new Set(ps.itclCompletedWeeks.map(Number).filter((n) => n >= 1 && n <= 4))].sort((a, b) => a - b)
    : [];
  const weakTopics = Array.isArray(ps.itclWeakTopics) ? ps.itclWeakTopics : [];
  const exempt = isItclExemptUser(user);
  const status = exempt ? 'verified' : (ps.codingBasicsStatus || 'unverified');
  const retryAfter = ps.itclRetryAfter || null;
  const retryMs = retryAfter ? new Date(retryAfter).getTime() : 0;
  const allWeeksDone = completedWeeks.length >= ITCL_WEEKS.length;
  const cooldownActive = !exempt && !allWeeksDone && status !== 'verified' && retryMs > Date.now();

  return {
    codingBasicsStatus: status,
    isVerified: status === 'verified' || exempt,
    exempt,
    itclLanguage: ps.itclLanguage || null,
    itclRoadmapId: ps.itclRoadmapId || null,
    itclVerifiedAt: ps.itclVerifiedAt || null,
    itclAttemptId: ps.itclAttemptId || null,
    itclWeakTopics: weakTopics,
    itclRetryAfter: cooldownActive ? retryAfter : null,
    canRetake: !cooldownActive,
    itclCompletedWeeks: completedWeeks,
    allWeeksDone,
    passPercent: ITCL_PASS_PERCENT,
    quizDurationMinutes: ITCL_QUIZ_DURATION_MINUTES,
    languages: ITCL_LANGUAGES,
  };
}

function findBaseItclTitle(weekNumber, lessonOrder, fallbackTitle) {
  const baseWk = ITCL_WEEKS.find((w) => w.weekNumber === Number(weekNumber));
  const baseLesson = baseWk?.lessons?.find((l) => l.order === Number(lessonOrder));
  return baseLesson?.title || fallbackTitle;
}

function getItclCacheCandidates(videoLang, weekNumber, lesson, codingLang) {
  const baseTitle = findBaseItclTitle(weekNumber, lesson.order, lesson.title);
  const candidates = [];
  if (codingLang) {
    candidates.push(buildItclCacheKey(videoLang, weekNumber, lesson.title, codingLang));
  }
  const baseKey = buildItclCacheKey(videoLang, weekNumber, baseTitle, '');
  if (!candidates.includes(baseKey)) {
    candidates.push(baseKey);
  }
  return candidates;
}

/**
 * GET /api/itcl/status
 */
async function getItclStatus(req, res, next) {
  try {
    const user = await User.findById(req.user._id || req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const ps = parseProfileStatus(user);
    const lang = normalizeVideoLanguage(req.query.lang || ps.preferredVideoLanguage || 'en');
    const codingLang = normalizeItclLanguage(req.query.codingLanguage || ps.itclLanguage)?.id || '';
    const state = getItclState(user);
    const activeWeeks = codingLang ? buildItclWeeksForLanguage(codingLang) : ITCL_WEEKS;

    // Fetch ONLY dedicated `itcl:` YoutubeCache records (language-specific with base `itcl:<lang>:w<n>:...` fallback)
    const keys = [];
    for (const wk of activeWeeks) {
      for (const lesson of wk.lessons) {
        keys.push(...getItclCacheCandidates(lang, wk.weekNumber, lesson, codingLang));
      }
    }

    let cacheMap = new Map();
    try {
      const rows = await YoutubeCache.find({ queryKey: { $in: [...new Set(keys)] } });
      for (const row of rows || []) {
        if (row && row.queryKey && row.queryKey.startsWith('itcl:') && Array.isArray(row.videos) && row.videos.length > 0) {
          cacheMap.set(row.queryKey, row);
        }
      }
    } catch (_) {
      // Gracefully return Coming Soon if cache lookup fails
    }

    const weeks = activeWeeks.map((wk) => {
      const hasWeak = wk.topics.some((t) => state.itclWeakTopics.includes(t));
      return {
        weekNumber: wk.weekNumber,
        moduleTag: wk.moduleTag || `Module ${wk.weekNumber}`,
        weekTheme: wk.weekTheme || wk.title,
        title: wk.title,
        focus: wk.focus,
        learningObjective: wk.learningObjective || wk.focus,
        estimatedHours: wk.estimatedHours || 10,
        topics: wk.topics,
        completed: state.itclCompletedWeeks.includes(wk.weekNumber),
        needsReview: hasWeak,
        assignment: wk.assignment || null,
        lessons: wk.lessons.map((lesson) => {
          const candidates = getItclCacheCandidates(lang, wk.weekNumber, lesson, codingLang);
          const hit = candidates.map((k) => cacheMap.get(k)).find(Boolean) || null;
          return {
            order: lesson.order,
            format: lesson.format || 'Lecture',
            estimatedHours: lesson.estimatedHours || 3,
            topicTag: lesson.topicTag,
            title: lesson.title,
            description: lesson.description,
            deliverable: lesson.deliverable || '',
            docRef: lesson.docRef || null,
            needsReview: state.itclWeakTopics.includes(lesson.topicTag),
            language: lang,
            comingSoon: !hit,
            videos: hit ? hit.videos.slice(0, 3) : [],
          };
        }),
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        ...state,
        language: lang,
        weeks,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/itcl/select-path
 */
async function selectItclPath(req, res, next) {
  try {
    const user = await User.findById(req.user._id || req.user.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const ps = parseProfileStatus(user);
    if (ps.codingBasicsStatus !== 'verified') {
      ps.codingBasicsStatus = 'learning_itcl';
      user.profileStatus = ps;
      await user.save();
    }
    return res.status(200).json({ success: true, data: getItclState(user) });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/itcl/complete-week
 * Body: { weekNumber: 1..4 }
 */
async function completeItclWeek(req, res, next) {
  try {
    const weekNumber = Number(req.body?.weekNumber);
    if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > ITCL_WEEKS.length) {
      return res.status(400).json({ success: false, message: 'weekNumber must be an integer between 1 and 4.' });
    }
    const user = await User.findById(req.user._id || req.user.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const ps = parseProfileStatus(user);
    const done = new Set(Array.isArray(ps.itclCompletedWeeks) ? ps.itclCompletedWeeks.map(Number) : []);
    done.add(weekNumber);
    ps.itclCompletedWeeks = [...done].filter((n) => n >= 1 && n <= 4).sort((a, b) => a - b);
    if (ps.codingBasicsStatus !== 'verified') {
      ps.codingBasicsStatus = 'learning_itcl';
    }
    // Completing all 4 weeks unlocks an immediate retake (clears 24h cooldown)
    if (ps.itclCompletedWeeks.length >= ITCL_WEEKS.length) {
      ps.itclRetryAfter = null;
    }
    user.profileStatus = ps;
    await user.save();

    return res.status(200).json({ success: true, data: getItclState(user) });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/itcl/quiz/start
 * Enforces 24h cooldown unless all 4 ITCL weeks are complete or user is exempt.
 */
async function startItclQuiz(req, res, next) {
  try {
    const user = await User.findById(req.user._id || req.user.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const state = getItclState(user);
    if (!state.canRetake) {
      return res.status(429).json({
        success: false,
        code: 'ITCL_COOLDOWN_ACTIVE',
        message: 'Retake locked for 24 hours. Complete the 4-week ITCL track to unlock immediately.',
        data: { retryAfter: state.itclRetryAfter },
      });
    }

    const startTime = new Date();
    const deadline = new Date(startTime.getTime() + ITCL_QUIZ_DURATION_MINUTES * 60 * 1000);
    const attemptId = crypto.randomBytes(12).toString('hex');

    await Attempt.create({
      _id: attemptId,
      user: user._id || user.id,
      type: 'itcl_verification',
      skill: 'itcl-coding-basics',
      score: 0,
      total: ITCL_QUESTION_BANK.length,
      percent: 0,
      passed: false,
      startTime,
      deadline,
      topicTags: ITCL_QUESTION_BANK.map((q) => q.topicTag),
      questionsAsked: ITCL_QUESTION_BANK.map((q) => ({ id: q.id, topicTag: q.topicTag, question: q.question })),
      missedTopics: [],
    });

    const publicQuestions = ITCL_QUESTION_BANK.map((q) => ({
      id: q.id,
      topicTag: q.topicTag,
      question: q.question,
      options: q.options,
    }));

    return res.status(200).json({
      success: true,
      data: {
        attemptId,
        deadline: deadline.toISOString(),
        durationMinutes: ITCL_QUIZ_DURATION_MINUTES,
        passPercent: ITCL_PASS_PERCENT,
        questions: publicQuestions,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/itcl/quiz/submit
 * Body: { attemptId, answers: { [questionId]: selectedOptionIndex }, violations?: number }
 */
async function submitItclQuiz(req, res, next) {
  try {
    const { attemptId, answers = {}, violations = 0 } = req.body || {};
    if (!attemptId || typeof answers !== 'object') {
      return res.status(400).json({ success: false, message: 'attemptId and answers object are required.' });
    }

    const user = await User.findById(req.user._id || req.user.id).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const attempt = await Attempt.findById(attemptId);
    if (!attempt || String(attempt.user) !== String(user._id || user.id) || attempt.type !== 'itcl_verification') {
      return res.status(404).json({ success: false, message: 'ITCL quiz attempt not found.' });
    }
    if (attempt.submitTime) {
      return res.status(409).json({ success: false, message: 'This quiz attempt has already been submitted.' });
    }

    const now = new Date();
    const expired = attempt.deadline && now.getTime() > new Date(attempt.deadline).getTime() + 15000;

    let score = 0;
    const missedTopics = [];
    for (const q of ITCL_QUESTION_BANK) {
      const picked = Number(answers[q.id]);
      if (Number.isInteger(picked) && picked === q.correctIndex) {
        score++;
      } else {
        missedTopics.push(q.topicTag);
      }
    }

    const total = ITCL_QUESTION_BANK.length;
    const percent = Math.round((score / total) * 100);
    const passed = !expired && Number(violations) < 3 && percent >= ITCL_PASS_PERCENT;

    attempt.score = score;
    attempt.total = total;
    attempt.percent = percent;
    attempt.passed = passed;
    attempt.submitTime = now;
    attempt.missedTopics = [...new Set(missedTopics)];
    attempt.integrityMetadata = {
      violations: Number(violations) || 0,
      expired: Boolean(expired),
    };
    await attempt.save();

    const ps = parseProfileStatus(user);
    if (passed) {
      ps.codingBasicsStatus = 'verified';
      ps.itclVerifiedAt = now.toISOString();
      ps.itclAttemptId = String(attempt._id || attempt.id);
      ps.itclWeakTopics = [];
      ps.itclRetryAfter = null;
    } else {
      ps.codingBasicsStatus = 'learning_itcl';
      ps.itclWeakTopics = [...new Set(missedTopics)];
      ps.itclRetryAfter = new Date(now.getTime() + ITCL_COOLDOWN_HOURS * 3600 * 1000).toISOString();
    }
    user.profileStatus = ps;
    await user.save();

    return res.status(200).json({
      success: true,
      data: {
        score,
        total,
        percent,
        passed,
        expired: Boolean(expired),
        passPercent: ITCL_PASS_PERCENT,
        missedTopics: [...new Set(missedTopics)],
        state: getItclState(user),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/itcl/enroll
 * Body: { language: <ITCL_LANGUAGES id>, videoLanguage?: 'en'|'hi' }
 * Creates a real 4-week Active Roadmap tailored to the student's chosen coding language
 * so it appears directly inside roadmap.html ("ITCL · Coding Basics").
 */
async function enrollItclRoadmap(req, res, next) {
  try {
    const langObj = normalizeItclLanguage(req.body?.language);
    if (!langObj) {
      const validList = ITCL_LANGUAGES.map((l) => l.id).join(', ');
      return res.status(400).json({
        success: false,
        message: `Please select a valid coding language (${validList}).`,
      });
    }

    const userId = String(req.user._id || req.user.id);
    const user = await User.findById(userId).select('-password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    const ps = parseProfileStatus(user);
    const videoLang = normalizeVideoLanguage(req.body?.videoLanguage || ps.preferredVideoLanguage || 'en');

    // Ensure hidden canonical ITCL Career row exists (active: false so it never pollutes 60/25/15 matches)
    const itclCareer = await prisma.career.upsert({
      where: { slug: 'itcl-coding-basics' },
      update: {},
      create: {
        id: 'itcl-coding-basics-career',
        slug: 'itcl-coding-basics',
        title: 'ITCL — Coding Language Basics',
        shortDescription: '4-week foundational coding-language track unlocked before coding career roadmaps.',
        longDescription: 'Structured 4-week foundation covering variables, control flow, functions, data structures, debugging, and Git.',
        category: 'foundation',
        icon: 'bi-code-square',
        color: '#2563EB',
        active: false,
        requiredSkills: [],
        interestTags: ['programming', 'fundamentals'],
        educationPreferences: ['any'],
      },
    });

    // Replace any previous active ITCL roadmap cleanly (keeps student's main career roadmap intact)
    const existingActive = await prisma.roadmap.findMany({
      where: { userId, status: 'active', careerId: itclCareer.id },
      select: { id: true },
    });
    if (existingActive.length > 0) {
      await prisma.roadmap.updateMany({
        where: { id: { in: existingActive.map((r) => r.id) } },
        data: { status: 'abandoned', abandonedAt: new Date() },
      });
    }

    const weeks = buildItclWeeksForLanguage(langObj.id);
    const cacheKeys = [];
    for (const wk of weeks) {
      for (const l of wk.lessons) {
        cacheKeys.push(...getItclCacheCandidates(videoLang, wk.weekNumber, l, langObj.id));
      }
    }
    const cacheRows = await prisma.youtubeCache.findMany({
      where: { queryKey: { in: [...new Set(cacheKeys)] } },
      select: { queryKey: true, source: true, videos: true },
    }).catch(() => []);
    const cacheMap = new Map();
    for (const row of cacheRows) {
      if (row.queryKey?.startsWith('itcl:') && Array.isArray(row.videos) && row.videos.length > 0) {
        cacheMap.set(row.queryKey, row);
      }
    }

    const roadmapId = crypto.randomBytes(12).toString('hex');
    const totalTasks = weeks.reduce((sum, w) => sum + w.lessons.length, 0);

    await prisma.roadmap.create({
      data: {
        id: roadmapId,
        userId,
        careerId: itclCareer.id,
        durationWeeks: 4,
        status: 'active',
        totalTasks,
        completedTasks: 0,
        progressPercentage: 0,
        careerSnapshot: {
          slug: `itcl-${langObj.id}`,
          title: `ITCL: ${langObj.name} Fundamentals`,
          category: 'foundation',
          isItcl: true,
          codingLanguage: langObj.id,
          codingLanguageName: langObj.name,
        },
        generatedFrom: {
          source: 'itcl_language_selector',
          codingLanguage: langObj.id,
          videoLanguage: videoLang,
        },
      },
    });

    const taskPayloads = [];
    for (const wk of weeks) {
      for (const lesson of wk.lessons) {
        const candidates = getItclCacheCandidates(videoLang, wk.weekNumber, lesson, langObj.id);
        const hit = candidates.map((k) => cacheMap.get(k)).find(Boolean) || null;
        const taskObj = {
          title: lesson.title,
          skillName: lesson.skillName,
          description: lesson.description,
          isVideoTask: false,
          resource: {},
        };
        if (hit) {
          applyResolvedVideoToTask(taskObj, {
            video: hit.videos[0],
            parts: hit.videos.slice(0, 3),
            alternatives: hit.videos.slice(3),
            language: videoLang,
            comingSoon: false,
            lessonOverview: lesson.description,
            source: hit.source,
          });
        } else {
          applyResolvedVideoToTask(taskObj, {
            comingSoon: true,
            language: videoLang,
            comingSoonReason: 'quota_exceeded',
            lessonOverview: lesson.description,
          });
        }
        taskPayloads.push({
          id: crypto.randomBytes(12).toString('hex'),
          roadmapId,
          weekNumber: wk.weekNumber,
          order: lesson.order,
          title: taskObj.title,
          description: taskObj.description,
          skillName: taskObj.skillName,
          type: lesson.format === 'Lab' ? 'practice' : 'learn',
          priority: 'high',
          estimatedHours: Number(lesson.estimatedHours) || 3,
          isVideoTask: Boolean(taskObj.isVideoTask),
          completed: false,
          resource: {
            ...(taskObj.resource || {}),
            moduleTag: wk.moduleTag || '',
            format: lesson.format || 'Lecture',
            deliverable: lesson.deliverable || '',
            docRef: lesson.docRef || null,
            assignmentCode: wk.assignment?.code || null,
          },
        });
      }
    }

    await prisma.roadmapTask.createMany({ data: taskPayloads });

    ps.itclLanguage = langObj.id;
    ps.itclRoadmapId = roadmapId;
    if (ps.codingBasicsStatus !== 'verified') {
      ps.codingBasicsStatus = 'learning_itcl';
    }
    user.profileStatus = ps;
    await user.save();

    return res.status(201).json({
      success: true,
      message: `${langObj.name} ITCL 4-week roadmap added to your Active Roadmaps!`,
      data: {
        roadmapId,
        codingLanguage: langObj.id,
        codingLanguageName: langObj.name,
        careerTitle: `ITCL: ${langObj.name} Fundamentals`,
        totalTasks,
        state: getItclState(user),
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getItclStatus,
  selectItclPath,
  enrollItclRoadmap,
  completeItclWeek,
  startItclQuiz,
  submitItclQuiz,
  getItclState,
};
