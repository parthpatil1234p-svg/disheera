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
const { normalizeVideoLanguage } = require('../services/youtubeService');
const {
  ITCL_PASS_PERCENT,
  ITCL_COOLDOWN_HOURS,
  ITCL_QUIZ_DURATION_MINUTES,
  ITCL_WEEKS,
  ITCL_QUESTION_BANK,
  isItclExemptUser,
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
    itclVerifiedAt: ps.itclVerifiedAt || null,
    itclAttemptId: ps.itclAttemptId || null,
    itclWeakTopics: weakTopics,
    itclRetryAfter: cooldownActive ? retryAfter : null,
    canRetake: !cooldownActive,
    itclCompletedWeeks: completedWeeks,
    allWeeksDone,
    passPercent: ITCL_PASS_PERCENT,
    quizDurationMinutes: ITCL_QUIZ_DURATION_MINUTES,
  };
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
    const state = getItclState(user);

    // Fetch ONLY dedicated `itcl:` YoutubeCache records (never career-track `lesson:` cache)
    const keys = [];
    for (const wk of ITCL_WEEKS) {
      for (const lesson of wk.lessons) {
        keys.push(buildItclCacheKey(lang, wk.weekNumber, lesson.title));
      }
    }

    let cacheMap = new Map();
    try {
      const rows = await YoutubeCache.find({ queryKey: { $in: keys } });
      for (const row of rows || []) {
        if (row && row.queryKey && row.queryKey.startsWith('itcl:') && Array.isArray(row.videos) && row.videos.length > 0) {
          cacheMap.set(row.queryKey, row);
        }
      }
    } catch (_) {
      // Gracefully return Coming Soon if cache lookup fails
    }

    const weeks = ITCL_WEEKS.map((wk) => {
      const hasWeak = wk.topics.some((t) => state.itclWeakTopics.includes(t));
      return {
        weekNumber: wk.weekNumber,
        title: wk.title,
        focus: wk.focus,
        topics: wk.topics,
        completed: state.itclCompletedWeeks.includes(wk.weekNumber),
        needsReview: hasWeak,
        lessons: wk.lessons.map((lesson) => {
          const cacheKey = buildItclCacheKey(lang, wk.weekNumber, lesson.title);
          const hit = cacheMap.get(cacheKey);
          return {
            order: lesson.order,
            topicTag: lesson.topicTag,
            title: lesson.title,
            description: lesson.description,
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

module.exports = {
  getItclStatus,
  selectItclPath,
  completeItclWeek,
  startItclQuiz,
  submitItclQuiz,
  getItclState,
};
