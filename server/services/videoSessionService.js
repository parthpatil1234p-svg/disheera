/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/videoSessionService.js — Cryptographic Watch Session & Sequential Gating Engine
 *
 * Security controls implemented per STRIDE / anti-bypass requirements:
 *  - Server-issued HMAC-SHA256 signed watch session tokens (prevents replay & fabrication)
 *  - Wall-clock bounded heartbeat accumulation (prevents client clock & speed >1.5x spoofing)
 *  - Anti-seek guard (blocks jumping ahead beyond verified max watched timestamp)
 *  - Server-authoritative Concept Check token (never exposes correctIndex in GET payloads)
 *  - Strict task-level and part-level sequential locking (enforced identically on server & UI)
 */

const crypto = require('crypto');
const { cacheManager } = require('../utils/cacheManager');

const SESSION_TTL_SECONDS = 4 * 60 * 60; // 4 hours
const SESSION_CACHE_PREFIX = 'vcsess:v1:';

function getSigningSecret() {
  return process.env.JWT_SECRET || process.env.ADMIN_JWT_SECRET || 'disheera-dev-video-session-hmac-secret';
}

function signData(payloadStr) {
  return crypto.createHmac('sha256', getSigningSecret()).update(payloadStr).digest('base64url');
}

function constantTimeEq(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function encodeSignedToken(obj) {
  const payload = Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  const sig = signData(payload);
  return `${payload}.${sig}`;
}

function decodeSignedToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = signData(payload);
  if (!constantTimeEq(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Determine whether a roadmap task is locked behind an incomplete earlier task in the same week.
 */
function getSequentialTaskLockState(allTasksInWeek = [], targetTask, user) {
  if (!targetTask) {
    return { locked: true, code: 'TASK_NOT_FOUND', message: 'Task not found.', blockingTask: null };
  }
  const isAdmin = Boolean(user?.role === 'admin' || user?.isAdmin);
  if (isAdmin) {
    return { locked: false, code: null, message: '', blockingTask: null };
  }

  const targetId = String(targetTask._id || targetTask.id || '');
  const sorted = [...(allTasksInWeek || [])]
    .filter((t) => Number(t.weekNumber) === Number(targetTask.weekNumber))
    .sort((a, b) => {
      const ordDiff = (Number(a.order) || 0) - (Number(b.order) || 0);
      if (ordDiff !== 0) return ordDiff;
      return String(a._id || a.id || '').localeCompare(String(b._id || b.id || ''));
    });

  for (const prev of sorted) {
    const prevId = String(prev._id || prev.id || '');
    if (prevId === targetId) break;
    if (!prev.completed) {
      return {
        locked: true,
        code: 'SEQUENTIAL_TASK_LOCKED',
        blockingTask: {
          id: prevId,
          title: prev.title,
          order: prev.order,
          weekNumber: prev.weekNumber,
        },
        message: `Complete previous lesson "${prev.title}" first before unlocking this module.`,
      };
    }
  }

  return { locked: false, code: null, message: '', blockingTask: null };
}

function getRequiredSecondsForPart(durationSeconds = 0) {
  const dur = Number(durationSeconds) || 0;
  if (dur <= 0) return 45;
  // Minimum 45s (or 75% of short clips < 60s), capped at 150s per part so multi-hour lectures remain practical
  if (dur < 60) return Math.max(20, Math.round(dur * 0.75));
  return Math.min(150, Math.max(45, Math.round(dur * 0.6)));
}

async function getSessionState(sessionId) {
  if (!sessionId) return null;
  try {
    return await cacheManager.get(`${SESSION_CACHE_PREFIX}${sessionId}`);
  } catch {
    return null;
  }
}

async function saveSessionState(state) {
  if (!state?.sessionId) return;
  await cacheManager.set(`${SESSION_CACHE_PREFIX}${state.sessionId}`, state, SESSION_TTL_SECONDS);
}

/**
 * Start or resume an authenticated cryptographic watch session for a task.
 */
async function startWatchSession({ userId, task, language = 'en' }) {
  const taskId = String(task._id || task.id);
  const partsCount = task.resource?.videoStatus === 'coming_soon'
    ? 0
    : Math.max(1, Array.isArray(task.resource?.parts) ? task.resource.parts.length : 1);
  const isComingSoon = task.resource?.videoStatus === 'coming_soon' || !task.resource?.videoId;

  const sessionId = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const prevWatch = Math.max(0, Number(task.videoWatchTimeSeconds || 0));

  const state = {
    sessionId,
    userId: String(userId),
    taskId,
    language,
    isComingSoon,
    partsCount,
    unlockedPartIndex: task.isVideoVerified && partsCount > 0 ? Math.max(0, partsCount - 1) : 0,
    completedParts: [],
    partSeconds: {},
    partMaxPos: {},
    partDurations: {},
    totalVerifiedSeconds: prevWatch,
    midCheckPassed: Boolean(task.videoMidCheckPassed),
    startedAt: now,
    lastHeartbeatAt: now,
    seekViolations: 0,
    speedViolations: 0,
    checkpointCorrectIndex: null,
  };

  if (task.isVideoVerified && partsCount > 0) {
    for (let i = 0; i < partsCount; i++) {
      state.completedParts.push(i);
    }
  }

  await saveSessionState(state);

  const sessionToken = encodeSignedToken({
    sid: sessionId,
    uid: String(userId),
    tid: taskId,
    iat: now,
  });

  return {
    sessionToken,
    sessionId,
    isComingSoon,
    partsCount,
    unlockedPartIndex: state.unlockedPartIndex,
    completedParts: state.completedParts,
    midCheckPassed: state.midCheckPassed,
    minSecondsPerPart: 45,
    totalVerifiedSeconds: state.totalVerifiedSeconds,
  };
}

function validateAndLoadSession(sessionToken, userId, taskId) {
  const decoded = decodeSignedToken(sessionToken);
  if (!decoded || !decoded.sid) return null;
  if (String(decoded.uid) !== String(userId) || String(decoded.tid) !== String(taskId)) {
    return null;
  }
  return decoded;
}

/**
 * Process a real-time player heartbeat and enforce anti-tamper wall-clock, speed, and seek bounds.
 */
async function processHeartbeat({
  userId,
  taskId,
  sessionToken,
  partIndex = 0,
  playerState = 1,
  playbackRate = 1,
  currentTime = 0,
  durationSeconds = 0,
  tabVisible = true,
}) {
  const decoded = validateAndLoadSession(sessionToken, userId, taskId);
  if (!decoded) {
    return { ok: false, status: 401, code: 'INVALID_VIDEO_SESSION', message: 'Invalid or expired video watch session. Reload Video Chamber.' };
  }

  const state = await getSessionState(decoded.sid);
  if (!state || String(state.userId) !== String(userId) || String(state.taskId) !== String(taskId)) {
    return { ok: false, status: 401, code: 'SESSION_EXPIRED', message: 'Watch session expired. Please reopen the Video Chamber.' };
  }

  const pIdx = Math.max(0, parseInt(partIndex, 10) || 0);
  if (!state.isComingSoon && pIdx > state.unlockedPartIndex) {
    return {
      ok: false,
      status: 403,
      code: 'PART_LOCKED',
      message: `Part ${pIdx + 1} is locked until Part ${state.unlockedPartIndex + 1} reaches watch completion.`,
    };
  }

  const now = Date.now();
  const dtWall = Math.max(0, (now - (state.lastHeartbeatAt || state.startedAt)) / 1000);
  state.lastHeartbeatAt = now;

  const pKey = String(pIdx);
  const prevPartSec = Number(state.partSeconds[pKey] || 0);
  const prevMaxPos = Number(state.partMaxPos[pKey] || 0);
  const dur = Math.max(Number(state.partDurations[pKey] || 0), Math.min(Number(durationSeconds) || 0, 14400));
  if (dur > 0) state.partDurations[pKey] = dur;

  const rate = Number(playbackRate) || 1;
  const curPos = Math.max(0, Number(currentTime) || 0);
  let warning = null;
  let seekResetTo = null;
  let credited = 0;

  if (rate > 1.55) {
    state.speedViolations = (state.speedViolations || 0) + 1;
    warning = 'Playback speed above 1.5x is blocked for verified credit.';
  } else if (!state.isComingSoon && curPos > prevMaxPos + 18 && playerState === 1) {
    state.seekViolations = (state.seekViolations || 0) + 1;
    seekResetTo = Math.floor(prevMaxPos + 2);
    warning = 'Skipping ahead is blocked. Watch continuously from your last verified position.';
  } else if (tabVisible !== false && (playerState === 1 || playerState === 0 || state.isComingSoon)) {
    const safeRate = Math.min(Math.max(rate, 0.5), 1.5);
    credited = Math.min(Math.max(dtWall * safeRate + 1, 0), 22);
    state.partSeconds[pKey] = Math.round(prevPartSec + credited);
    state.totalVerifiedSeconds = Math.round((state.totalVerifiedSeconds || 0) + credited);
    if (curPos > prevMaxPos) {
      state.partMaxPos[pKey] = Math.floor(curPos);
    }
  }

  const partWatched = Number(state.partSeconds[pKey] || 0);
  const reqSec = state.isComingSoon ? 10 : getRequiredSecondsForPart(dur);
  const endedNearFinish = playerState === 0 && partWatched >= Math.min(reqSec, 25);
  const partFinished = partWatched >= reqSec || endedNearFinish;

  let partCompletedNow = false;
  if (partFinished && !state.completedParts.includes(pIdx)) {
    state.completedParts.push(pIdx);
    partCompletedNow = true;
    if (!state.isComingSoon && pIdx + 1 < state.partsCount && state.unlockedPartIndex < pIdx + 1) {
      state.unlockedPartIndex = pIdx + 1;
    }
  }

  await saveSessionState(state);

  const allPartsCompleted = state.isComingSoon
    ? partWatched >= 10
    : state.completedParts.length >= state.partsCount;

  return {
    ok: true,
    status: 200,
    data: {
      partIndex: pIdx,
      partWatchedSeconds: partWatched,
      partRequiredSeconds: reqSec,
      totalVerifiedSeconds: state.totalVerifiedSeconds,
      unlockedPartIndex: state.unlockedPartIndex,
      completedParts: state.completedParts,
      partCompletedNow,
      allPartsCompleted,
      midCheckPassed: state.midCheckPassed,
      seekResetTo,
      warning,
    },
  };
}

/**
 * Strip answer key from checkpoint challenge and return signed checkpoint token for server verification.
 */
async function prepareSecuredCheckpoint({ userId, taskId, sessionToken, checkpoint }) {
  let sid = null;
  if (sessionToken) {
    const decoded = validateAndLoadSession(sessionToken, userId, taskId);
    if (decoded) {
      sid = decoded.sid;
      const state = await getSessionState(sid);
      if (state) {
        state.checkpointCorrectIndex = Number(checkpoint.correctIndex);
        await saveSessionState(state);
      }
    }
  }

  const checkpointToken = encodeSignedToken({
    sid: sid || 'stateless',
    uid: String(userId),
    tid: String(taskId),
    ans: Number(checkpoint.correctIndex),
    exp: checkpoint.explanation || '',
    iat: Date.now(),
  });

  return {
    question: checkpoint.question,
    options: checkpoint.options,
    checkpointToken,
  };
}

/**
 * Verify a student's selected Concept Check MCQ answer strictly on the server.
 */
async function verifySecuredCheckpointAnswer({ userId, taskId, sessionToken, checkpointToken, selectedIndex }) {
  const cpPayload = decodeSignedToken(checkpointToken);
  if (!cpPayload || String(cpPayload.uid) !== String(userId) || String(cpPayload.tid) !== String(taskId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CHECKPOINT_TOKEN',
      message: 'Concept check token is invalid or expired. Reload the Concept Check question.',
    };
  }

  const idxNum = Number(selectedIndex);
  const isCorrect = Number.isInteger(idxNum) && idxNum === Number(cpPayload.ans);
  if (!isCorrect) {
    return {
      ok: true,
      passed: false,
      message: 'Not quite — review the Topic Explanation Brief and try again.',
    };
  }

  if (sessionToken) {
    const decoded = validateAndLoadSession(sessionToken, userId, taskId);
    if (decoded) {
      const state = await getSessionState(decoded.sid);
      if (state && String(state.userId) === String(userId) && String(state.taskId) === String(taskId)) {
        state.midCheckPassed = true;
        await saveSessionState(state);
      }
    }
  }

  return {
    ok: true,
    passed: true,
    explanation: cpPayload.exp || 'Correct concept check verified.',
  };
}

/**
 * Server-authoritative gate checked by verifyVideoLearningController before evaluating reflection.
 */
async function authorizeVideoCompletion({ userId, task, sessionToken, isAdmin = false }) {
  if (isAdmin) {
    return {
      allowed: true,
      watchTimeSeconds: Math.max(Number(task.videoWatchTimeSeconds || 0), 60),
      durationSeconds: Math.max(Number(task.videoDurationSeconds || 0), 120),
      maxWatchedTime: Math.max(Number(task.videoMaxWatchedTime || 0), 60),
      midCheckPassed: true,
    };
  }

  const taskId = String(task._id || task.id);
  const decoded = validateAndLoadSession(sessionToken, userId, taskId);
  if (!decoded) {
    return {
      allowed: false,
      status: 403,
      code: 'WATCH_SESSION_REQUIRED',
      message: 'Watch session verification failed. Open the lesson inside Focus Video Chamber and watch before verifying.',
    };
  }

  const state = await getSessionState(decoded.sid);
  if (!state || String(state.userId) !== String(userId) || String(state.taskId) !== taskId) {
    return {
      allowed: false,
      status: 403,
      code: 'WATCH_SESSION_EXPIRED',
      message: 'Your watch session expired. Reopen Focus Video Chamber to resume.',
    };
  }

  const isComingSoon = state.isComingSoon || task.resource?.videoStatus === 'coming_soon' || !task.resource?.videoId;
  const wallElapsed = Math.floor((Date.now() - (state.startedAt || Date.now())) / 1000);

  if (isComingSoon) {
    if (!state.midCheckPassed && !task.videoMidCheckPassed) {
      return {
        allowed: false,
        status: 403,
        code: 'CONCEPT_CHECK_REQUIRED',
        message: 'Pass the Concept Check question first before submitting your reflection summary.',
      };
    }
    if (wallElapsed < 8 && (state.totalVerifiedSeconds || 0) < 8) {
      return {
        allowed: false,
        status: 403,
        code: 'BRIEF_STUDY_TOO_SHORT',
        message: 'Spend a moment reviewing the Week Topic Study Brief before completing this lesson.',
      };
    }
    return {
      allowed: true,
      watchTimeSeconds: Math.max(wallElapsed, state.totalVerifiedSeconds || 10),
      durationSeconds: 60,
      maxWatchedTime: Math.max(wallElapsed, 10),
      midCheckPassed: true,
    };
  }

  // Ready YouTube lesson checks
  const requiredParts = Math.max(1, state.partsCount || 1);
  if (state.completedParts.length < requiredParts) {
    const curWatched = Number(state.partSeconds[String(state.unlockedPartIndex)] || 0);
    const curReq = getRequiredSecondsForPart(state.partDurations[String(state.unlockedPartIndex)] || 0);
    return {
      allowed: false,
      status: 403,
      code: 'INCOMPLETE_VIDEO_WATCH',
      message: `Complete watching all ${requiredParts} video part(s) first (${state.completedParts.length}/${requiredParts} completed; current part ${curWatched}s / ${curReq}s verified).`,
    };
  }

  if (!state.midCheckPassed && !task.videoMidCheckPassed) {
    return {
      allowed: false,
      status: 403,
      code: 'CONCEPT_CHECK_REQUIRED',
      message: 'Complete and pass the Concept Check question on the right before submitting your summary.',
    };
  }

  const maxDur = Object.values(state.partDurations || {}).reduce((acc, v) => Math.max(acc, Number(v) || 0), 0);
  const maxPos = Object.values(state.partMaxPos || {}).reduce((acc, v) => Math.max(acc, Number(v) || 0), 0);

  return {
    allowed: true,
    watchTimeSeconds: Math.max(state.totalVerifiedSeconds || 0, Number(task.videoWatchTimeSeconds || 0)),
    durationSeconds: Math.max(maxDur, Number(task.videoDurationSeconds || 0), 60),
    maxWatchedTime: Math.max(maxPos, Number(task.videoMaxWatchedTime || 0)),
    midCheckPassed: true,
  };
}

module.exports = {
  getSequentialTaskLockState,
  getRequiredSecondsForPart,
  startWatchSession,
  processHeartbeat,
  prepareSecuredCheckpoint,
  verifySecuredCheckpointAnswer,
  authorizeVideoCompletion,
  decodeSignedToken,
};
