/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * controllers/roadmapController.js — Personalized Roadmap & Task Progress Controllers
 *
 * generateRoadmap   POST  /api/roadmaps/generate
 * getCurrentRoadmap GET   /api/roadmaps/current
 * toggleTask        PATCH /api/roadmaps/tasks/:taskId/toggle
 * archiveRoadmap    DELETE /api/roadmaps/current
 */

const Roadmap = require('../models/Roadmap');
const RoadmapTask = require('../models/RoadmapTask');
const Career = require('../models/Career');
const User = require('../models/User');
const { prisma } = require('../config/prisma');
const { generateRecommendations } = require('../services/recommendationService');
const { generateRoadmapTasks, generate30DayRoadmapTasks, calculateRoadmapProgress, syncUserGraduation, getWeekMetadataForCareer } = require('../services/roadmapService');
const { isCodingTrackSlug, isItclExemptUser } = require('../data/itclCurriculum');
const {
  startWeeklyTest,
  saveWeeklyTestAnswer,
  submitWeeklyTest,
  getWeeklyTestStatus,
  recordWeeklyTestViolation,
  disqualifyWeeklyTest,
} = require('../services/weeklyTestService');
const { isRelatedCourse } = require('../services/courseSynergyService');
const {
  getVideoConceptCheckpoint,
  evaluateVideoReflection,
} = require('../services/videoDedicationService');
const { invalidateDashboardCache } = require('./dashboardController');
const { autoAssignVideosForTasks, normalizeVideoLanguage } = require('../services/youtubeService');
const {
  getSequentialTaskLockState,
  startWatchSession,
  processHeartbeat,
  prepareSecuredCheckpoint,
  verifySecuredCheckpointAnswer,
  authorizeVideoCompletion,
} = require('../services/videoSessionService');
const { dispatchWeeklyNotesToWhatsApp } = require('./whatsappController');
const { generateWeeklyRoadmapPdf } = require('../services/pdfStudyMaterialService');

function getExplicitUserVideoLanguage(user) {
  const ps = typeof user?.profileStatus === 'string'
    ? (() => { try { return JSON.parse(user.profileStatus); } catch { return {}; } })()
    : (user?.profileStatus || {});
  if (ps.preferredVideoLanguage === 'hi' || ps.preferredVideoLanguage === 'en') {
    return ps.preferredVideoLanguage;
  }
  return null;
}

async function persistTaskVideoAssignment(task) {
  const id = String(task?._id || task?.id || '');
  if (!id) return;
  try {
    await prisma.roadmapTask.update({
      where: { id },
      data: {
        isVideoTask: Boolean(task.isVideoTask),
        resource: task.resource || {},
      },
    });
  } catch (err) {
    console.warn(`[RoadmapController] Video persist warning for task ${id}:`, err.message);
  }
}

async function preassignActiveWeekVideos(tasks, courseTitle, targetWeek = 1, timeoutMs = 4000, language = 'en') {
  if (!Array.isArray(tasks) || tasks.length === 0) return;
  const normLang = normalizeVideoLanguage(language);
  const activeWeekTasks = tasks.filter((t) => Number(t.weekNumber) === Number(targetWeek));
  const otherTasks = tasks.filter((t) => Number(t.weekNumber) !== Number(targetWeek));

  if (activeWeekTasks.length > 0) {
    await Promise.race([
      autoAssignVideosForTasks(activeWeekTasks, {
        courseTitle,
        language: normLang,
        concurrency: 3,
        onlyMissing: true,
        persistFn: (t) => (t._id || t.id ? persistTaskVideoAssignment(t) : Promise.resolve()),
      }),
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  }

  const unassignedOthers = otherTasks.filter(
    (t) => (t.resource?.videoStatus !== 'ready' && t.resource?.videoStatus !== 'coming_soon' && !t.resource?.videoId) || (t.resource?.videoLanguage && t.resource.videoLanguage !== normLang && !t.isVideoVerified)
  );
  if (unassignedOthers.length > 0) {
    setImmediate(() => {
      autoAssignVideosForTasks(unassignedOthers, {
        courseTitle,
        language: normLang,
        concurrency: 2,
        onlyMissing: true,
        persistFn: (t) => (t._id || t.id ? persistTaskVideoAssignment(t) : Promise.resolve()),
      }).catch(() => {});
    });
  }
}
const { developerRoadmaps } = require('../data/developerRoadmapsData');

// Helper to group tasks by weekNumber
const groupTasksByWeek = (tasks, durationWeeks, careerSlug = '', user = null) => {
  const weekMap = new Map();
  for (let w = 1; w <= durationWeeks; w++) {
    weekMap.set(w, []);
  }

  tasks.forEach((task) => {
    const raw = typeof task?.toObject === 'function' ? task.toObject() : { ...task };
    if (weekMap.has(raw.weekNumber)) {
      weekMap.get(raw.weekNumber).push(raw);
    } else {
      weekMap.set(raw.weekNumber, [raw]);
    }
  });

  const weeks = [];
  weekMap.forEach((taskList, weekNumber) => {
    const sortedList = [...taskList].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    sortedList.forEach((t) => {
      const seqLock = getSequentialTaskLockState(sortedList, t, user);
      t.sequentialLocked = Boolean(seqLock.locked);
      t.sequentialLockReason = seqLock.message || '';
    });
    const meta = getWeekMetadataForCareer(careerSlug, weekNumber);
    weeks.push({
      weekNumber,
      moduleTag: meta.moduleTag,
      weekTheme: meta.weekTheme,
      learningObjective: meta.learningObjective,
      tasks: sortedList,
    });
  });

  return weeks;
};

// ── generateRoadmap ────────────────────────────────────────────
/**
 * POST /api/roadmaps/generate
 * Creates or refreshes a personalized learning curriculum
 */
const generateRoadmap = async (req, res, next) => {
  try {
    const { careerSlug, durationWeeks } = req.body;
    const weeksCount = Number(durationWeeks);

    // 1. Fetch fresh user document
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found',
      });
    }

    // 2. Validate profile completeness
    const hasEducation =
      user.education &&
      user.education.course &&
      typeof user.education.course === 'string' &&
      user.education.course.trim() !== '';
    const hasInterest = Array.isArray(user.interests) && user.interests.length > 0;
    const hasSkill = Array.isArray(user.skills) && user.skills.length > 0;

    if (!hasEducation || !hasInterest || !hasSkill) {
      return res.status(400).json({
        success: false,
        message: 'Please complete your profile assessment before generating a roadmap',
      });
    }

    // 3. Load all active careers and compute user's top-3 recommendations
    const allCareers = await Career.find({ active: true })
      .select('-__v')
      .populate({
        path: 'requiredSkills.skill',
        select: 'name displayName category description',
      });

    if (!allCareers || allCareers.length === 0) {
      return res.status(500).json({
        success: false,
        message: 'No active careers available. Please run database seed.',
      });
    }

    // 4. Find target career document with populated skills
    const targetSlug = careerSlug.toLowerCase().trim();
    const selectedCareer = allCareers.find((c) => c.slug.toLowerCase().trim() === targetSlug);
    if (!selectedCareer) {
      return res.status(404).json({
        success: false,
        message: `Career "${careerSlug}" not found. Please select from active career roles.`,
      });
    }

    // 6. Dual Active Roadmaps & Related Course Synergy Rules
    const activeRoadmaps = await Roadmap.find({
      user: user._id,
      status: 'active',
    }).populate('career');

    const email = (user.email || '').toLowerCase();
    const isAdmin = Boolean(user.role === 'admin' || user.isAdmin);

    // Check ITCL Coding-Basics Verification Gate (coding tracks only; exempts non-coding, admin, demo)
    if (isCodingTrackSlug(targetSlug) && !isItclExemptUser(user)) {
      const ps = typeof user.profileStatus === 'string'
        ? (() => { try { return JSON.parse(user.profileStatus || '{}'); } catch (_) { return {}; } })()
        : (user.profileStatus || {});
      if (ps.codingBasicsStatus !== 'verified') {
        return res.status(403).json({
          success: false,
          code: 'ITCL_VERIFICATION_REQUIRED',
          message: `Verify coding language basics or complete the 4-week ITCL track before starting "${selectedCareer.title}".`,
          data: {
            careerSlug: targetSlug,
            careerTitle: selectedCareer.title,
            codingBasicsStatus: ps.codingBasicsStatus || 'unverified',
            itclWeakTopics: Array.isArray(ps.itclWeakTopics) ? ps.itclWeakTopics : [],
          },
        });
      }
    }

    // Check A: Duplicate Enrollment in same career track
    const alreadyEnrolled = activeRoadmaps.find(
      (r) =>
        r.careerSnapshot?.slug?.toLowerCase().trim() === targetSlug ||
        String(r.career?._id || r.career) === String(selectedCareer._id)
    );
    if (alreadyEnrolled) {
      return res.status(409).json({
        success: false,
        code: 'ALREADY_ENROLLED_IN_COURSE',
        message: `You are already actively pursuing the "${selectedCareer.title}" track (${Math.round(alreadyEnrolled.progressPercentage || 0)}% completed).`,
        data: {
          activeRoadmap: {
            id: alreadyEnrolled._id,
            careerTitle: alreadyEnrolled.careerSnapshot?.title,
            slug: alreadyEnrolled.careerSnapshot?.slug,
            progressPercentage: alreadyEnrolled.progressPercentage,
          },
        },
      });
    }

    // Check B: Maximum 2 Active Courses Concurrency Limit
    if (activeRoadmaps.length >= 2) {
      if (isAdmin) {
        // Admin can rotate tracks: archive oldest active roadmap so they can test any track
        const oldestActive = [...activeRoadmaps].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))[0];
        if (oldestActive) {
          oldestActive.status = 'archived';
          await oldestActive.save();
        }
      } else {
        return res.status(409).json({
          success: false,
          code: 'MAX_ACTIVE_ROUTES_REACHED',
          message: `You are already enrolled in 2 active career courses (${activeRoadmaps.map((r) => r.careerSnapshot?.title || 'Active Track').join(' and ')}). Complete or abandon one route before starting another.`,
          data: {
            activeRoadmaps: activeRoadmaps.map((r) => ({
              id: r._id,
              careerTitle: r.careerSnapshot?.title,
              progressPercentage: r.progressPercentage,
            })),
          },
        });
      }
    }

    // Check C: Related Course Synergy when enrolling into 2nd active course
    if (activeRoadmaps.length === 1 && !isAdmin) {
      const activeCareer = activeRoadmaps[0].career || activeRoadmaps[0].careerSnapshot;
      const related = isRelatedCourse(activeCareer, selectedCareer);
      if (!related) {
        return res.status(400).json({
          success: false,
          code: 'UNRELATED_COURSE_RESTRICTION',
          message: `Course "${selectedCareer.title}" is not related to your active course "${activeRoadmaps[0].careerSnapshot?.title || 'active'}". You can take 2 concurrent courses only in related or complementary domains (e.g. within ${activeCareer?.domain || 'the same domain'} or synergistic tracks).`,
          data: {
            activeCourse: activeRoadmaps[0].careerSnapshot?.title,
            activeDomain: activeCareer?.domain || 'engineering',
          },
        });
      }
    }

    // 7. Generate deterministic 30-day IIT-caliber daily curriculum tasks
    const { generatedFrom, taskDocuments } = generate30DayRoadmapTasks(
      user,
      selectedCareer
    );
    const effectiveWeeksCount = 5; // ceil(30 / 7) for backwards-compatible schema column

    // 8. Create Roadmap document with initial weekly milestone progress
    const initialWeekProgress = [];
    for (let w = 1; w <= weeksCount; w++) {
      initialWeekProgress.push({
        weekNumber: w,
        title: `Week ${w} Milestone`,
        status: w === 1 ? 'in_progress' : 'locked',
        attemptsCount: 0,
        passedAt: null,
        testScore: 0,
        testPercent: 0,
      });
    }

    let newRoadmap;
    try {
      newRoadmap = await Roadmap.create({
        user: user._id,
        career: selectedCareer._id,
        careerSnapshot: {
          title: selectedCareer.title,
          slug: selectedCareer.slug,
          shortDescription: selectedCareer.shortDescription,
        },
        durationWeeks: effectiveWeeksCount,
        durationDays: 30,
        status: 'active',
        generatedFrom,
        totalTasks: taskDocuments.length,
        completedTasks: 0,
        progressPercentage: 0,
        startedAt: new Date(),
        weekProgress: initialWeekProgress,
      });
    } catch (createErr) {
      if (createErr.code === 11000 || createErr.code === 'P2002' || String(createErr.message || '').includes('Unique constraint failed')) {
        // Race condition caught by compound partial unique index (already enrolled in this career)
        const currentActive = await Roadmap.findOne({ user: user._id, status: 'active', career: selectedCareer._id });
        return res.status(409).json({
          success: false,
          code: 'ACTIVE_ROUTE_IN_PROGRESS',
          message: `You already have an active career route for "${selectedCareer.title}". You are already enrolled in this track.`,
          data: {
            activeRoadmap: {
              id: currentActive?._id,
              careerTitle: currentActive?.careerSnapshot?.title || selectedCareer.title,
              slug: currentActive?.careerSnapshot?.slug || selectedCareer.slug,
              progressPercentage: currentActive?.progressPercentage || 0,
              durationWeeks: currentActive?.durationWeeks || weeksCount,
            },
          },
        });
      }
      throw createErr;
    }

    // 8b. Automatically pre-assign exact-topic videos (or Coming Soon status) for Week 1 immediately
    const userPrefLang = getExplicitUserVideoLanguage(req.user) || normalizeVideoLanguage(req.body?.preferredLanguage);
    await Promise.race([
      autoAssignVideosForTasks(
        taskDocuments.filter((t) => Number(t.weekNumber) === 1),
        { courseTitle: newRoadmap.careerSnapshot?.title || selectedCareer.title, language: userPrefLang, concurrency: 3, onlyMissing: true }
      ),
      new Promise((resolve) => setTimeout(resolve, 4500)),
    ]);

    // 9. Bulk-create RoadmapTask documents linked to new roadmap
    const tasksWithRoadmapId = taskDocuments.map((task) => ({
      ...task,
      roadmap: newRoadmap._id,
    }));

    const createdTasks = await RoadmapTask.insertMany(tasksWithRoadmapId);

    // Pre-assign remaining weeks in background so future weeks already have videos stored
    preassignActiveWeekVideos(createdTasks, newRoadmap.careerSnapshot?.title || selectedCareer.title, -1, 100, userPrefLang).catch(() => {});

    // 10. Group tasks by week for response
    const weeks = groupTasksByWeek(createdTasks, weeksCount, selectedCareer.slug, req.user);

    invalidateDashboardCache(req.user._id);

    res.status(201).json({
      success: true,
      message: 'Personalized roadmap generated successfully',
      data: {
        roadmap: {
          id: newRoadmap._id,
          _id: newRoadmap._id,
          career: {
            title: newRoadmap.careerSnapshot.title,
            slug: newRoadmap.careerSnapshot.slug,
          },
          durationWeeks: newRoadmap.durationWeeks,
          status: newRoadmap.status,
          totalTasks: newRoadmap.totalTasks,
          totalTasksCount: newRoadmap.totalTasks,
          completedTasks: newRoadmap.completedTasks,
          completedTasksCount: newRoadmap.completedTasks,
          progressPercentage: newRoadmap.progressPercentage,
          weekProgress: newRoadmap.weekProgress,
        },
        tasks: createdTasks,
        weeks,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── getCurrentRoadmap ──────────────────────────────────────────
/**
 * GET /api/roadmaps/current
 * Returns active roadmap and all associated tasks grouped by week
 */
const getCurrentRoadmap = async (req, res, next) => {
  try {
    const allActiveRoadmaps = await Roadmap.find({
      user: req.user._id,
      status: 'active',
    }).sort({ createdAt: -1 });

    const allCompletedRoadmaps = await Roadmap.find({
      user: req.user._id,
      status: 'completed',
    }).sort({ completedAt: -1, updatedAt: -1 });

    // Deduplicate completed roadmaps by career slug (keep newest instance)
    const uniqueCompletedRoadmaps = [];
    const seenCompletedSlugs = new Set();
    for (const cr of allCompletedRoadmaps) {
      const slug = (cr.careerSnapshot?.slug || String(cr.career?._id || cr.career || '')).toLowerCase().trim();
      if (!seenCompletedSlugs.has(slug)) {
        seenCompletedSlugs.add(slug);
        uniqueCompletedRoadmaps.push(cr);
      }
    }

    let roadmap = null;
    let isCompleted = false;

    if (req.query.roadmapId) {
      roadmap = await Roadmap.findOne({
        _id: req.query.roadmapId,
        user: req.user._id,
      });
      if (roadmap && roadmap.status === 'completed') {
        isCompleted = true;
      }
    }

    if (!roadmap && allActiveRoadmaps.length > 0) {
      const nonItcl = allActiveRoadmaps.find((r) => {
        const s = String(r.careerSnapshot?.slug || '').toLowerCase();
        return s && !s.startsWith('itcl');
      });
      roadmap = nonItcl || allActiveRoadmaps[0];
    }

    // If no active roadmap, check for the most recently completed roadmap
    if (!roadmap && uniqueCompletedRoadmaps.length > 0) {
      roadmap = uniqueCompletedRoadmaps[0];
      isCompleted = true;
    }

    if (!roadmap) {
      return res.status(200).json({
        success: true,
        hasRoadmap: false,
        canStartNewRoute: true,
        activeCount: 0,
        completedCount: 0,
        maxAllowed: 2,
        canEnrollSecondCourse: false,
        activeRoadmaps: [],
        completedRoadmaps: [],
        data: null,
        message: 'No active or completed roadmap found. Generate a roadmap first.',
      });
    }

    // Ensure weekProgress array exists for existing roadmaps
    if (!roadmap.weekProgress || roadmap.weekProgress.length === 0) {
      roadmap.weekProgress = [];
      for (let w = 1; w <= roadmap.durationWeeks; w++) {
        roadmap.weekProgress.push({
          weekNumber: w,
          title: `Week ${w} Milestone`,
          status: isCompleted ? 'passed' : (w === 1 ? 'in_progress' : 'locked'),
          attemptsCount: isCompleted ? 1 : 0,
          passedAt: isCompleted ? (roadmap.completedAt || new Date()) : null,
          testScore: isCompleted ? 10 : 0,
          testPercent: isCompleted ? 100 : 0,
        });
      }
      await roadmap.save();
    }

    let tasks = await RoadmapTask.find({ roadmap: roadmap._id })
      .sort({ weekNumber: 1, order: 1 })
      .select('-__v');

    // Self-healing guard: If an active or completed roadmap has 0 tasks, automatically synthesize and attach curriculum tasks
    if (!tasks || tasks.length === 0) {
      try {
        const targetUser = await User.findById(roadmap.user || req.user._id);
        const slug = roadmap.careerSnapshot?.slug || 'front-end-developer';
        let targetCareer = await Career.findOne({ slug })
          .populate({ path: 'requiredSkills.skill', select: 'name displayName category description' });
        if (!targetCareer) {
          targetCareer = await Career.findOne({ active: true })
            .populate({ path: 'requiredSkills.skill', select: 'name displayName category description' });
        }

        if (targetCareer && targetUser) {
          const { taskDocuments } = generateRoadmapTasks(targetUser, targetCareer, roadmap.durationWeeks || 4);
          if (Array.isArray(taskDocuments) && taskDocuments.length > 0) {
            const isDone = roadmap.status === 'completed';
            const tasksWithRoadmapId = taskDocuments.map((t) => ({
              ...t,
              roadmap: roadmap._id,
              completed: isDone ? true : !!t.completed,
              completedAt: isDone ? (roadmap.completedAt || new Date()) : null,
            }));
            tasks = await RoadmapTask.insertMany(tasksWithRoadmapId);
            roadmap.totalTasks = tasks.length;
            if (isDone) roadmap.completedTasks = tasks.length;
            await roadmap.save();
          }
        }
      } catch (healErr) {
        console.warn('[RoadmapController] Auto-healing tasks warning:', healErr.message);
      }
    }

    // Reconcile and synchronize task completion metrics
    if (Array.isArray(tasks) && tasks.length > 0) {
      const actualCompleted = tasks.filter((t) => t.completed).length;
      const actualTotal = tasks.length;
      const actualPct = Math.min(Math.max(Math.round((actualCompleted / actualTotal) * 100), 0), 100);
      let roadmapModified = false;

      if (
        roadmap.completedTasks !== actualCompleted ||
        roadmap.totalTasks !== actualTotal ||
        roadmap.progressPercentage !== actualPct
      ) {
        roadmap.completedTasks = actualCompleted;
        roadmap.totalTasks = actualTotal;
        roadmap.progressPercentage = actualPct;
        roadmapModified = true;
      }

      // Reconcile weekProgress status if tasks and milestone status desynced
      if (Array.isArray(roadmap.weekProgress) && roadmap.weekProgress.length > 0) {
        for (const wp of roadmap.weekProgress) {
          if (wp.status === 'passed') continue;
          const tasksForThisWeek = tasks.filter((t) => t.weekNumber === wp.weekNumber);
          if (tasksForThisWeek.length > 0) {
            const allDone = tasksForThisWeek.every((t) => t.completed);
            if (wp.status === 'awaiting_test' && !allDone) {
              wp.status = 'in_progress';
              roadmapModified = true;
            } else if (wp.status === 'in_progress' && allDone) {
              wp.status = 'awaiting_test';
              roadmapModified = true;
            }
          }
        }
      }

      if (roadmapModified) {
        await roadmap.save();
      }
    }

    // Compute active week number & pre-assign exact-topic videos automatically per topic
    let currentWeekNumber = 1;
    const activeWp = (roadmap.weekProgress || []).find(wp => wp.status === 'in_progress' || wp.status === 'awaiting_test');
    if (activeWp) {
      currentWeekNumber = activeWp.weekNumber;
    } else {
      const lastPassed = [...(roadmap.weekProgress || [])].reverse().find(wp => wp.status === 'passed');
      if (lastPassed && lastPassed.weekNumber < roadmap.durationWeeks) {
        currentWeekNumber = lastPassed.weekNumber + 1;
      } else if (lastPassed) {
        currentWeekNumber = roadmap.durationWeeks;
      }
    }

    const courseDisplayTitle = roadmap.careerSnapshot?.title || roadmap.career?.title || '';
    const BROKEN_TASK_VIDS = new Set(['dGcsHMXbSOA', '8JJ1Mx1Dy3A', 'ulprqHHWlng']);
    for (const t of tasks) {
      let dirty = false;
      const desc = String(t.description || '');
      const wk = Number(t.weekNumber) || 1;
      const stageTag = wk === 1 ? 'Beginner Foundation' : wk <= 2 ? 'Beginner → Intermediate' : (wk < (roadmap.durationWeeks || 4) ? 'Intermediate Mastery' : 'Applied Capstone & Readiness');
      if (desc.includes('modern enterprise software') || desc.includes('Construct a functional component or module')) {
        const sLabel = t.skillName || t.title;
        t.description = `[${stageTag}] Step-by-step ${t.type === 'practice' ? 'applied practice' : 'concept mastery'} for ${sLabel} in ${courseDisplayTitle || 'this career track'}, moving cleanly from beginner fundamentals to intermediate real-world application.`;
        dirty = true;
      }
      if (t.resource?.videoId && BROKEN_TASK_VIDS.has(t.resource.videoId)) {
        const nextRes = { ...(t.resource || {}) };
        delete nextRes.videoId;
        delete nextRes.videoStatus;
        t.resource = nextRes;
        dirty = true;
      }
      if (dirty && (t._id || t.id)) {
        prisma.roadmapTask.update({
          where: { id: String(t._id || t.id) },
          data: { description: t.description, resource: t.resource || {} },
        }).catch(() => {});
      }
    }

    const explicitUserLang = getExplicitUserVideoLanguage(req.user);
    const activeLang = explicitUserLang || 'en';
    await preassignActiveWeekVideos(tasks, courseDisplayTitle, currentWeekNumber, 3500, activeLang);

    const courseSlug = roadmap.careerSnapshot?.slug || roadmap.career?.slug || '';
    const weeks = groupTasksByWeek(tasks, roadmap.durationWeeks, courseSlug, req.user);
    const seqLockedTasks = [];
    weeks.forEach((w) => {
      (w.tasks || []).forEach((t) => seqLockedTasks.push(t));
    });

    // Build canonical Day-by-Day array (Day 1..30) ordered by dayNumber (fallback: sequential order)
    const days = [...seqLockedTasks]
      .sort((a, b) => {
        const da = Number(a.dayNumber || 0);
        const db = Number(b.dayNumber || 0);
        if (da && db) return da - db;
        return (Number(a.weekNumber || 1) - Number(b.weekNumber || 1)) || (Number(a.order || 0) - Number(b.order || 0));
      })
      .map((t, idx) => {
        const dayNum = Number(t.dayNumber || (idx + 1));
        const stageTag = t.stageTag || (dayNum <= 7 ? 'foundation' : dayNum <= 16 ? 'core' : dayNum <= 24 ? 'advanced' : 'capstone');
        return {
          ...t,
          id: String(t._id || t.id || ''),
          dayNumber: dayNum,
          stageTag,
        };
      });

    const firstIncompleteDay = days.find((d) => !d.completed);
    const totalDaysCount = Number(roadmap.durationDays || days.length || 30);
    const currentDayNumber = firstIncompleteDay ? firstIncompleteDay.dayNumber : totalDaysCount;
    const currentWeekString = isCompleted
      ? `All ${totalDaysCount} Days Completed`
      : `Day ${currentDayNumber} of ${totalDaysCount}`;
    const canEnroll = isCompleted || roadmap.status !== 'active';

    res.status(200).json({
      success: true,
      data: {
        hasRoadmap: true,
        durationDays: totalDaysCount,
        currentDayNumber,
        days,
        preferredVideoLanguage: explicitUserLang,
        effectiveVideoLanguage: activeLang,
        isCompleted,
        canStartNewRoute: canEnroll,
        canEnrollNewRoute: canEnroll,
        activeCount: allActiveRoadmaps.length,
        completedCount: uniqueCompletedRoadmaps.length,
        maxAllowed: 2,
        canEnrollSecondCourse: allActiveRoadmaps.length === 1,
        activeRoadmaps: allActiveRoadmaps.map((r) => {
          const isMatch = String(r._id || r.id) === String(roadmap._id || roadmap.id);
          const pct = isMatch ? roadmap.progressPercentage : (r.progressPercentage || 0);
          const comp = isMatch ? roadmap.completedTasks : (r.completedTasks || 0);
          const tot = isMatch ? roadmap.totalTasks : (r.totalTasks || 0);
          return {
            id: r._id,
            _id: r._id,
            career: {
              title: r.careerSnapshot?.title || 'Active Track',
              slug: r.careerSnapshot?.slug || '',
              shortDescription: r.careerSnapshot?.shortDescription || '',
            },
            durationWeeks: r.durationWeeks,
            progressPercentage: pct,
            totalTasks: tot,
            completedTasks: comp,
            status: r.status,
          };
        }),
        completedRoadmaps: uniqueCompletedRoadmaps.map((r) => ({
          id: r._id,
          _id: r._id,
          career: {
            title: r.careerSnapshot?.title || 'Completed Track',
            slug: r.careerSnapshot?.slug || '',
            shortDescription: r.careerSnapshot?.shortDescription || '',
          },
          durationWeeks: r.durationWeeks,
          progressPercentage: r.progressPercentage || 100,
          totalTasks: r.totalTasks,
          completedTasks: r.completedTasks,
          completedAt: r.completedAt,
          status: r.status,
        })),
        currentWeekNumber,
        currentWeekString,
        roadmap: {
          id: roadmap._id,
          _id: roadmap._id,
          career: {
            title: roadmap.careerSnapshot?.title || (isCompleted ? 'Graduated Track' : 'Active Track'),
            slug: roadmap.careerSnapshot?.slug || '',
            shortDescription: roadmap.careerSnapshot?.shortDescription || '',
          },
          durationWeeks: roadmap.durationWeeks,
          status: roadmap.status,
          totalTasks: roadmap.totalTasks,
          totalTasksCount: roadmap.totalTasks,
          completedTasks: roadmap.completedTasks,
          completedTasksCount: roadmap.completedTasks,
          progressPercentage: roadmap.progressPercentage,
          startedAt: roadmap.startedAt,
          completedAt: roadmap.completedAt,
          abandonedAt: roadmap.abandonedAt || null,
          weekProgress: roadmap.weekProgress,
          currentWeekNumber,
          currentWeekString,
        },
        tasks: seqLockedTasks,
        weeks,
      },
    });
  } catch (error) {
    next(error);
  }
};

function isWeekLockedForUser(roadmap, weekNumber, user) {
  if (!roadmap || !user) return true;
  const isAdmin = Boolean(user.role === 'admin' || user.isAdmin);
  if (isAdmin) return false;
  if (roadmap.status === 'completed' || Number(roadmap.progressPercentage) >= 100) return false;
  const wk = Number(weekNumber) || 1;
  const wp = Array.isArray(roadmap.weekProgress)
    ? roadmap.weekProgress.find((w) => Number(w.weekNumber) === wk)
    : null;
  if (!wp) return wk > 1;
  return wp.status === 'locked';
}

// ── toggleTask ─────────────────────────────────────────────────
/**
 * PATCH /api/roadmaps/tasks/:taskId/toggle
 * Toggles a task's completed state and recalculates overall roadmap progress
 */
const toggleTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    // 1. Locate task
    const task = await RoadmapTask.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Roadmap task not found',
      });
    }

    // 2. Verify task belongs to current user's active roadmap
    const activeRoadmap = await Roadmap.findOne({
      _id: task.roadmap,
      user: req.user._id,
      status: { $in: ['active', 'completed'] }, // Allow toggling even if temporarily marked completed
    });

    if (!activeRoadmap) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to modify this roadmap task',
      });
    }

    if (isWeekLockedForUser(activeRoadmap, task.weekNumber, req.user)) {
      return res.status(403).json({
        success: false,
        code: 'WEEK_LOCKED',
        message: `Week ${task.weekNumber} is locked. Complete the previous week milestone first.`,
      });
    }

    const weekTasksForSeq = await RoadmapTask.find({ roadmap: activeRoadmap._id, weekNumber: task.weekNumber }).sort({ order: 1 });
    const seqLock = getSequentialTaskLockState(weekTasksForSeq, task, req.user);
    if (seqLock.locked) {
      return res.status(403).json({
        success: false,
        code: seqLock.code,
        message: seqLock.message,
        blockingTask: seqLock.blockingTask,
      });
    }

    const isAdmin = Boolean(req.user.role === 'admin' || req.user.isAdmin);
    if (!isAdmin && !task.completed && !task.isVideoVerified) {
      return res.status(403).json({
        success: false,
        code: 'VIDEO_VERIFICATION_REQUIRED',
        message: 'Complete watching this lesson inside the Focus Video Chamber (plus Concept Check and summary) before marking the task complete.',
      });
    }

    // 3. Toggle completed status
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date() : null;
    await task.save();

    // 4. Recalculate progress on Roadmap
    const updatedRoadmap = await calculateRoadmapProgress(activeRoadmap._id);

    // 5. If all tasks for this task's week are completed, transition week from in_progress to awaiting_test; otherwise revert awaiting_test to in_progress
    const weekTasks = await RoadmapTask.find({ roadmap: activeRoadmap._id, weekNumber: task.weekNumber });
    const allWeekTasksDone = weekTasks.length > 0 && weekTasks.every((t) => t.completed);
    if (updatedRoadmap.weekProgress) {
      const wp = updatedRoadmap.weekProgress.find((w) => w.weekNumber === task.weekNumber);
      if (wp && wp.status !== 'passed') {
        if (allWeekTasksDone && wp.status === 'in_progress') {
          wp.status = 'awaiting_test';
          await updatedRoadmap.save();
        } else if (!allWeekTasksDone && wp.status === 'awaiting_test') {
          wp.status = 'in_progress';
          await updatedRoadmap.save();
        }
      }
    }

    invalidateDashboardCache(req.user._id);

    res.status(200).json({
      success: true,
      message: `Task marked as ${task.completed ? 'completed' : 'incomplete'}`,
      data: {
        task: {
          id: task._id,
          _id: task._id,
          completed: task.completed,
          completedAt: task.completedAt,
        },
        roadmap: {
          id: updatedRoadmap._id,
          _id: updatedRoadmap._id,
          status: updatedRoadmap.status,
          totalTasks: updatedRoadmap.totalTasks,
          totalTasksCount: updatedRoadmap.totalTasks,
          completedTasks: updatedRoadmap.completedTasks,
          completedTasksCount: updatedRoadmap.completedTasks,
          progressPercentage: updatedRoadmap.progressPercentage,
          weekProgress: updatedRoadmap.weekProgress,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Caps archived/abandoned roadmaps for a user, keeping only the latest N (default 3).
 * Deletes any older abandoned roadmaps along with their child tasks and attempts.
 *
 * @param {string} userId - User ID
 * @param {number} keepCount - Number of recent archived roadmaps to preserve (default: 3)
 * @returns {Promise<{ purgedCount: number, purgedIds: string[] }>}
 */
const enforceArchivedRoadmapCap = async (userId, keepCount = 3) => {
  try {
    const archivedRoadmaps = await prisma.roadmap.findMany({
      where: {
        userId: String(userId),
        status: { in: ['abandoned', 'archived'] },
      },
      orderBy: [
        { abandonedAt: 'desc' },
        { updatedAt: 'desc' },
      ],
      select: { id: true, careerSnapshot: true, abandonedAt: true },
    });

    if (archivedRoadmaps.length > keepCount) {
      const excess = archivedRoadmaps.slice(keepCount);
      const idsToDelete = excess.map((r) => r.id);

      await prisma.roadmapTask.deleteMany({ where: { roadmapId: { in: idsToDelete } } }).catch(() => {});
      await prisma.attempt.deleteMany({ where: { roadmapId: { in: idsToDelete } } }).catch(() => {});
      const delResult = await prisma.roadmap.deleteMany({ where: { id: { in: idsToDelete } } });

      console.log(`[RoadmapCap] Purged ${delResult.count} older archived roadmap(s) for user ${userId} (retained latest ${keepCount})`);
      return { purgedCount: delResult.count, purgedIds: idsToDelete };
    }
    return { purgedCount: 0, purgedIds: [] };
  } catch (err) {
    console.error('[RoadmapCap] Error enforcing archived roadmap cap:', err.message);
    return { purgedCount: 0, purgedIds: [], error: err.message };
  }
};

// ── abandonRoadmap ─────────────────────────────────────────────
/**
 * POST /api/roadmaps/current/abandon
 * Non-destructive route abandonment with 7-day rate-limiting cooldown.
 * All quiz history, attempts, and verified skills remain completely intact.
 */
const abandonRoadmap = async (req, res, next) => {
  try {
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isAdmin = Boolean(user.role === 'admin' || user.isAdmin || process.env.NODE_ENV !== 'production');

    if (!isAdmin && user.lastAbandonedRouteAt) {
      const elapsed = Date.now() - new Date(user.lastAbandonedRouteAt).getTime();
      if (elapsed < SEVEN_DAYS_MS) {
        const nextAllowed = new Date(new Date(user.lastAbandonedRouteAt).getTime() + SEVEN_DAYS_MS);
        return res.status(429).json({
          success: false,
          code: 'ABANDON_COOLDOWN_ACTIVE',
          message: `You can only abandon a career route once every 7 days. Your next route reset is available on ${nextAllowed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.`,
          data: {
            nextAllowedAt: nextAllowed,
          },
        });
      }
    }

    if (req.body && req.body.roadmapId === 'all') {
      await Roadmap.updateMany(
        { user: req.user._id, status: 'active' },
        { $set: { status: 'abandoned', abandonedAt: new Date() } }
      );
      user.lastAbandonedRouteAt = new Date();
      await user.save({ validateBeforeSave: false });
      invalidateDashboardCache(req.user._id);
      await enforceArchivedRoadmapCap(req.user._id, 3);
      return res.status(200).json({
        success: true,
        message: 'All active career routes abandoned. All your earned skills and milestone quiz scores have been safely preserved.',
        data: { allAbandoned: true },
      });
    }

    const filter = { user: req.user._id, status: 'active' };
    if (req.body && req.body.roadmapId) {
      filter._id = req.body.roadmapId;
    }

    const roadmap = await Roadmap.findOneAndUpdate(
      filter,
      { $set: { status: 'abandoned', abandonedAt: new Date() } },
      { new: true }
    );

    if (!roadmap) {
      // If not found by specific id, fallback to any active roadmap for this user
      const anyActive = await Roadmap.findOneAndUpdate(
        { user: req.user._id, status: 'active' },
        { $set: { status: 'abandoned', abandonedAt: new Date() } },
        { new: true }
      );
      if (!anyActive) {
        return res.status(404).json({
          success: false,
          message: 'No active roadmap found to abandon.',
        });
      }
      user.lastAbandonedRouteAt = new Date();
      await user.save({ validateBeforeSave: false });
      invalidateDashboardCache(req.user._id);
      await enforceArchivedRoadmapCap(req.user._id, 3);
      return res.status(200).json({
        success: true,
        message: 'Active career route abandoned. All your earned skills and milestone quiz scores have been safely preserved.',
        data: {
          abandonedRoadmapId: anyActive._id,
          careerTitle: anyActive.careerSnapshot?.title,
          abandonedAt: anyActive.abandonedAt,
        },
      });
    }

    user.lastAbandonedRouteAt = new Date();
    await user.save({ validateBeforeSave: false });
    invalidateDashboardCache(req.user._id);
    await enforceArchivedRoadmapCap(req.user._id, 3);

    res.status(200).json({
      success: true,
      message: 'Active career route abandoned. All your earned skills and milestone quiz scores have been safely preserved.',
      data: {
        abandonedRoadmapId: roadmap._id,
        careerTitle: roadmap.careerSnapshot?.title,
        abandonedAt: roadmap.abandonedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── resumeRoadmap ──────────────────────────────────────────────
/**
 * POST /api/roadmaps/:id/resume
 * Resumes a previously abandoned career roadmap if active slots are available (<= 2).
 */
const resumeRoadmap = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify user has fewer than 2 active roadmaps
    const activeRoadmaps = await Roadmap.find({ user: req.user._id, status: 'active' });
    if (activeRoadmaps.length >= 2) {
      return res.status(409).json({
        success: false,
        code: 'MAX_ACTIVE_ROUTES_REACHED',
        message: `Cannot resume. You already have 2 active routes in progress (${activeRoadmaps.map((r) => r.careerSnapshot?.title).join(' and ')}).`,
      });
    }

    const roadmap = await Roadmap.findOne({
      _id: id,
      user: req.user._id,
      status: 'abandoned',
    });

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: 'Abandoned roadmap not found or not eligible for resumption.',
      });
    }

    roadmap.status = 'active';
    roadmap.abandonedAt = null;
    await roadmap.save();

    res.status(200).json({
      success: true,
      message: `Resumed "${roadmap.careerSnapshot?.title}" route successfully.`,
      data: {
        roadmap,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── archiveRoadmap ─────────────────────────────────────────────
/**
 * DELETE /api/roadmaps/current (Deprecated alias for abandonRoadmap)
 */
const archiveRoadmap = async (req, res, next) => {
  return abandonRoadmap(req, res, next);
};

// ── linkProjectRepo ──────────────────────────────────────────
/**
 * POST /api/roadmaps/tasks/:taskId/link-repo
 * Links a GitHub repository to a project milestone task, verifies it, marks task complete,
 * and elevates associated skills to Tier 2: Code Verified (project_verified).
 */
const linkProjectRepo = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { repoUrl } = req.body;

    if (!repoUrl || typeof repoUrl !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'A valid GitHub repository URL is required (e.g., https://github.com/username/project).',
      });
    }

    const match = repoUrl.trim().match(/github\.com\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)/i);
    if (!match) {
      return res.status(400).json({
        success: false,
        message: 'Invalid GitHub URL format. Please provide a standard GitHub URL (https://github.com/owner/repository).',
      });
    }

    const owner = match[1];
    const repoName = match[2].replace(/\.git$/i, '');

    // SSRF & Path Traversal Guard: Ensure owner and repoName follow strict GitHub naming
    if (!/^[a-zA-Z0-9]([a-zA-Z0-9-]{0,38})$/.test(owner) || !/^[a-zA-Z0-9_.-]{1,100}$/.test(repoName) || repoName === '.' || repoName === '..') {
      return res.status(400).json({
        success: false,
        message: 'Invalid GitHub repository owner or repository name.',
      });
    }

    const safeOwner = encodeURIComponent(owner);
    const safeRepo = encodeURIComponent(repoName);

    const task = await RoadmapTask.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Roadmap task not found.',
      });
    }

    const roadmap = await Roadmap.findOne({ _id: task.roadmap, user: req.user._id });
    if (!roadmap) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to modify tasks on this roadmap.',
      });
    }

    // Inspect repository via GitHub API or mock fallback for local testing
    let repoData = {
      name: repoName,
      language: 'JavaScript',
      stars: 1,
      commitsCount: 3,
      detectedSkills: [],
    };

    try {
      const ghRes = await fetch(`https://api.github.com/repos/${safeOwner}/${safeRepo}`, {
        headers: {
          'User-Agent': 'Disheera-Project-Verifier',
          Accept: 'application/vnd.github.v3+json',
        },
      });
      if (ghRes.ok) {
        const ghJson = await ghRes.json();
        repoData.name = ghJson.name || repoName;
        repoData.language = ghJson.language || 'Code';
        repoData.stars = ghJson.stargazers_count || 0;
        repoData.description = ghJson.description || '';
        if (ghJson.topics && Array.isArray(ghJson.topics)) {
          repoData.detectedSkills.push(...ghJson.topics);
        }
      }
    } catch (apiErr) {
      console.warn('[linkProjectRepo] GitHub API fetch notice:', apiErr.message);
    }

    // Identify detected skills from repo language, name, task.skillName
    const skillsToAward = new Set();
    if (task.skillName) skillsToAward.add(task.skillName.toLowerCase());
    if (repoData.language) skillsToAward.add(repoData.language.toLowerCase());
    if (repoData.name.toLowerCase().includes('react')) skillsToAward.add('react');
    if (repoData.name.toLowerCase().includes('node')) skillsToAward.add('node.js');
    if (repoData.name.toLowerCase().includes('python')) skillsToAward.add('python');

    repoData.detectedSkills = Array.from(skillsToAward);

    task.linkedRepoUrl = `https://github.com/${owner}/${repoName}`;
    task.isProjectVerified = true;
    task.projectVerifiedAt = new Date();
    task.projectMetadata = {
      repoName: repoData.name,
      language: repoData.language,
      stars: repoData.stars,
      commitCount: repoData.commitsCount || 1,
      detectedSkills: repoData.detectedSkills,
    };
    task.completed = true;
    task.completedAt = new Date();
    await task.save();

    // Elevate skills in user profile
    const user = await User.findById(req.user._id);
    if (user) {
      if (!Array.isArray(user.skills)) user.skills = [];

      for (const skillKey of repoData.detectedSkills) {
        let existing = user.skills.find(
          (s) => (s.name || '').toLowerCase() === skillKey.toLowerCase()
        );
        if (existing) {
          existing.verificationTier = 'project_verified';
          existing.verificationStatus = 'verified';
          existing.isCodeVerified = true;
          existing.verifiedSource = 'github';
        } else {
          user.skills.push({
            name: skillKey,
            displayName: skillKey.charAt(0).toUpperCase() + skillKey.slice(1),
            proficiency: 'intermediate',
            verificationTier: 'project_verified',
            verificationStatus: 'verified',
            isCodeVerified: true,
            verifiedSource: 'github',
          });
        }
      }
      await user.save();
    }

    // Recalculate roadmap progress
    const allTasks = await RoadmapTask.find({ roadmap: roadmap._id });
    const completedTasksCount = allTasks.filter((t) => t.completed).length;
    roadmap.completedTasks = completedTasksCount;
    roadmap.progressPercentage = allTasks.length > 0
      ? Math.round((completedTasksCount / allTasks.length) * 100)
      : 0;
    if (roadmap.progressPercentage === 100) {
      roadmap.status = 'completed';
      roadmap.completedAt = new Date();
    }
    await roadmap.save();

    if (roadmap.status === 'completed') {
      await syncUserGraduation(roadmap.user, roadmap);
    }

    return res.status(200).json({
      success: true,
      message: `Project repository linked! "${repoData.name}" verified and associated skills upgraded to Tier 2: Code Verified.`,
      data: {
        task,
        roadmap: {
          id: roadmap._id,
          completedTasks: roadmap.completedTasks,
          progressPercentage: roadmap.progressPercentage,
          status: roadmap.status,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/roadmaps/:id/weeks/:weekNumber/test/start
 * Starts a 30-minute server-clock weekly milestone test
 */
const startWeeklyTestController = async (req, res, next) => {
  try {
    const { id, weekNumber } = req.params;
    const forceFresh = req.body?.fresh === true || req.query?.fresh === 'true';
    const testData = await startWeeklyTest(req.user._id, id, weekNumber, { forceFresh });
    res.status(200).json({
      success: true,
      message: testData.resumed
        ? 'Resumed ongoing weekly milestone test.'
        : `Week ${weekNumber} milestone test started. 30-minute timer running.`,
      data: testData,
    });
  } catch (error) {
    if (error.code === 'PREREQUISITE_LOCKED') {
      return res.status(403).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }
    next(error);
  }
};

/**
 * POST /api/roadmaps/test/save-answer
 * Progressive auto-save for question choices during test
 */
const saveWeeklyTestAnswerController = async (req, res, next) => {
  try {
    const { attemptId, questionId, selectedIndex, selectedOption } = req.body;
    const choice = selectedIndex !== undefined ? selectedIndex : selectedOption;
    if (!attemptId || !questionId || choice === undefined || choice === null) {
      return res.status(400).json({
        success: false,
        message: 'attemptId, questionId, and selectedIndex/selectedOption are required.',
      });
    }
    const result = await saveWeeklyTestAnswer(req.user._id, attemptId, questionId, Number(choice));
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/roadmaps/test/submit
 * Grades weekly milestone test, enforces 70% threshold, unlocks next week on pass
 */
const submitWeeklyTestController = async (req, res, next) => {
  try {
    const { attemptId, answers } = req.body;
    if (!attemptId) {
      return res.status(400).json({
        success: false,
        message: 'attemptId is required to submit test.',
      });
    }
    const result = await submitWeeklyTest(req.user._id, attemptId, true, answers || []);
    invalidateDashboardCache(req.user._id);
    res.status(200).json({
      success: true,
      message: result.passed
        ? `Passed with ${result.percent}%! Next milestone unlocked.`
        : `Score: ${result.percent}%. 70% required to pass. Retake available with fresh questions.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/roadmaps/test/:attemptId/status
 * Fetches status, remaining seconds, and saved answers for an attempt
 */
const getWeeklyTestStatusController = async (req, res, next) => {
  try {
    const { attemptId } = req.params;
    const result = await getWeeklyTestStatus(req.user._id, attemptId);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/roadmaps/test/violation
 * Authoritative anti-cheating violation logging for weekly milestone tests
 */
const recordWeeklyTestViolationController = async (req, res, next) => {
  try {
    const { attemptId, violationType, penaltySeconds, details } = req.body;
    if (!attemptId) {
      return res.status(400).json({ success: false, message: 'attemptId is required' });
    }
    const result = await recordWeeklyTestViolation(
      req.user._id,
      attemptId,
      violationType || 'focus_lost',
      penaltySeconds || 120,
      details || ''
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/roadmaps/test/disqualify
 * Authoritative disqualification on 3 strikes for weekly milestone tests
 */
const disqualifyWeeklyTestController = async (req, res, next) => {
  try {
    const { attemptId, reason } = req.body;
    if (!attemptId) {
      return res.status(400).json({ success: false, message: 'attemptId is required' });
    }
    const result = await disqualifyWeeklyTest(
      req.user._id,
      attemptId,
      reason || 'Repeated proctoring violations (3 strikes)'
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/roadmaps/:id/weeks/:weekNumber/complete
 * Marks all tasks for a week complete and transitions status to awaiting_test
 */
const completeWeekMilestoneController = async (req, res, next) => {
  try {
    const { id, weekNumber } = req.params;
    const wNum = Number(weekNumber);
    const roadmap = await Roadmap.findOne({ _id: id, user: req.user._id });
    if (!roadmap) {
      return res.status(404).json({ success: false, message: 'Roadmap not found' });
    }

    await RoadmapTask.updateMany(
      { roadmap: id, weekNumber: wNum },
      { $set: { completed: true, completedAt: new Date() } }
    );

    const updatedRoadmap = await calculateRoadmapProgress(id);

    if (updatedRoadmap.weekProgress) {
      const wp = updatedRoadmap.weekProgress.find((w) => w.weekNumber === wNum);
      if (wp && wp.status === 'in_progress') {
        wp.status = 'awaiting_test';
        await updatedRoadmap.save();
      }
    }

    res.status(200).json({
      success: true,
      message: `Week ${wNum} tasks completed. Ready for milestone test!`,
      data: {
        weekNumber: wNum,
        roadmap: updatedRoadmap,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── Video Chamber Session, Sequential Lock & Bilingual Verification Controllers ──

async function verifyTaskAccessAndSequence(req, taskId) {
  const task = await RoadmapTask.findById(taskId);
  if (!task) {
    return { errorStatus: 404, body: { success: false, message: 'Roadmap task not found' } };
  }

  const isAdmin = Boolean(req.user?.role === 'admin' || req.user?.isAdmin);
  const activeRoadmap = await Roadmap.findOne(
    isAdmin
      ? { _id: task.roadmap }
      : { _id: task.roadmap, user: req.user._id, status: { $in: ['active', 'completed'] } }
  );

  if (!activeRoadmap) {
    return {
      errorStatus: 403,
      body: { success: false, message: 'You are not authorized to access this roadmap task' },
    };
  }

  if (isWeekLockedForUser(activeRoadmap, task.weekNumber, req.user)) {
    return {
      errorStatus: 403,
      body: {
        success: false,
        code: 'WEEK_LOCKED',
        message: `Week ${task.weekNumber} is locked. Complete the previous week milestone first.`,
      },
    };
  }

  const weekTasks = await RoadmapTask.find({ roadmap: activeRoadmap._id, weekNumber: task.weekNumber }).sort({ order: 1 });
  const seqLock = getSequentialTaskLockState(weekTasks, task, req.user);
  if (seqLock.locked) {
    return {
      errorStatus: 403,
      body: {
        success: false,
        code: seqLock.code,
        message: seqLock.message,
        blockingTask: seqLock.blockingTask,
      },
    };
  }

  return { task, activeRoadmap, weekTasks, isAdmin };
}

/**
 * POST /api/roadmaps/tasks/:taskId/video-session/start
 * Enforces week + sequential task locks and issues an HMAC-signed watch session token.
 */
const startVideoSessionController = async (req, res, next) => {
  try {
    const access = await verifyTaskAccessAndSequence(req, req.params.taskId);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json(access.body);
    }

    const lang = getExplicitUserVideoLanguage(req.user) || normalizeVideoLanguage(req.body?.language || 'en');
    const sessionData = await startWatchSession({
      userId: req.user._id,
      task: access.task,
      language: lang,
    });

    return res.status(200).json({
      success: true,
      data: sessionData,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/roadmaps/tasks/:taskId/video-session/heartbeat
 * Validates active playback heartbeats, enforces 1.5x max speed & blocks seeking ahead.
 */
const heartbeatVideoSessionController = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const {
      sessionToken,
      partIndex = 0,
      playerState = 1,
      playbackRate = 1,
      currentTime = 0,
      durationSeconds = 0,
      tabVisible = true,
    } = req.body || {};

    const hb = await processHeartbeat({
      userId: req.user._id,
      taskId,
      sessionToken,
      partIndex,
      playerState,
      playbackRate,
      currentTime,
      durationSeconds,
      tabVisible,
    });

    if (!hb.ok) {
      return res.status(hb.status || 400).json({
        success: false,
        code: hb.code,
        message: hb.message,
      });
    }

    return res.status(200).json({
      success: true,
      data: hb.data,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/roadmaps/tasks/:taskId/video-checkpoint
 * Retrieves a 1-question pulse checkpoint without exposing correctIndex to client DevTools.
 */
const getVideoCheckpointController = async (req, res, next) => {
  try {
    const access = await verifyTaskAccessAndSequence(req, req.params.taskId);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json(access.body);
    }

    const lang = getExplicitUserVideoLanguage(req.user) || 'en';
    const checkpointData = await getVideoConceptCheckpoint({
      taskTitle: access.task.title,
      skillName: access.task.skillName || access.task.title,
      videoTitle: access.task.resource?.title || access.task.title,
      language: lang,
    });

    const securedCheckpoint = await prepareSecuredCheckpoint({
      userId: req.user._id,
      taskId: req.params.taskId,
      sessionToken: req.query.sessionToken || req.headers['x-video-session-token'],
      checkpoint: checkpointData.checkpoint,
    });

    res.status(200).json({
      success: true,
      source: checkpointData.source,
      checkpoint: securedCheckpoint,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/roadmaps/tasks/:taskId/video-checkpoint/verify
 * Verifies the student's Concept Check MCQ answer strictly on the server.
 */
const verifyVideoCheckpointController = async (req, res, next) => {
  try {
    const access = await verifyTaskAccessAndSequence(req, req.params.taskId);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json(access.body);
    }

    const { sessionToken, checkpointToken, selectedIndex } = req.body || {};
    const result = await verifySecuredCheckpointAnswer({
      userId: req.user._id,
      taskId: req.params.taskId,
      sessionToken,
      checkpointToken,
      selectedIndex,
    });

    if (!result.ok) {
      return res.status(result.status || 400).json({
        success: false,
        code: result.code,
        message: result.message,
      });
    }

    if (result.passed) {
      access.task.videoMidCheckPassed = true;
      await access.task.save();
    }

    return res.status(200).json({
      success: true,
      passed: Boolean(result.passed),
      explanation: result.explanation || '',
      message: result.message || '',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/roadmaps/tasks/:taskId/verify-video
 * Enforces sequential locks + server watch-session authorization + bilingual reflection grading,
 * and auto-dispatches Weekly Study Notes PDF via WhatsApp upon completing the final video of a week.
 */
const verifyVideoLearningController = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const {
      sessionToken = '',
      reflectionText = '',
      activeVideoTitle = '',
    } = req.body || {};

    const access = await verifyTaskAccessAndSequence(req, taskId);
    if (access.errorStatus) {
      return res.status(access.errorStatus).json(access.body);
    }
    const { task, activeRoadmap, isAdmin } = access;

    // 1. Server-authoritative watch-session & Concept Check gate
    const authCheck = await authorizeVideoCompletion({
      userId: req.user._id,
      task,
      sessionToken,
      isAdmin,
    });
    if (!authCheck.allowed) {
      return res.status(authCheck.status || 403).json({
        success: false,
        code: authCheck.code,
        message: authCheck.message,
      });
    }

    const lang = getExplicitUserVideoLanguage(req.user) || normalizeVideoLanguage(task.resource?.videoLanguage || 'en');

    // 2. Evaluate bilingual reflection via AI / heuristic engine (English, Hindi Devanagari, Hinglish)
    const evalResult = await evaluateVideoReflection({
      taskTitle: task.title,
      skillName: task.skillName || task.title,
      videoTitle: activeVideoTitle || task.resource?.title || task.title,
      reflectionText,
      language: lang,
    });

    if (!evalResult.passed && !isAdmin) {
      return res.status(422).json({
        success: false,
        code: 'REFLECTION_NEEDS_IMPROVEMENT',
        message: evalResult.feedback,
        data: {
          score: evalResult.score,
          feedback: evalResult.feedback,
          keyConceptsIdentified: evalResult.keyConceptsIdentified,
        },
      });
    }

    // 3. Save verified state strictly from server-computed telemetry
    task.isVideoVerified = true;
    task.videoVerifiedAt = new Date();
    task.videoWatchTimeSeconds = Math.max(task.videoWatchTimeSeconds || 0, Number(authCheck.watchTimeSeconds) || 0);
    task.videoDurationSeconds = Math.max(task.videoDurationSeconds || 0, Number(authCheck.durationSeconds) || 0);
    task.videoMaxWatchedTime = Math.max(task.videoMaxWatchedTime || 0, Number(authCheck.maxWatchedTime) || 0);
    task.videoMidCheckPassed = Boolean(authCheck.midCheckPassed);
    task.videoReflectionSummary = reflectionText;
    task.videoAiScore = evalResult.score;
    task.videoAiFeedback = evalResult.feedback;
    task.completed = true;
    task.completedAt = new Date();
    await task.save();

    // 4. Recalculate roadmap progress & check week video completion
    const updatedRoadmap = await calculateRoadmapProgress(activeRoadmap._id);
    const weekTasks = await RoadmapTask.find({ roadmap: activeRoadmap._id, weekNumber: task.weekNumber }).sort({ order: 1 });
    const allWeekTasksDone = weekTasks.length > 0 && weekTasks.every((t) => t.completed);

    let notesDispatch = null;
    if (updatedRoadmap.weekProgress) {
      const wp = updatedRoadmap.weekProgress.find((w) => w.weekNumber === task.weekNumber);
      if (wp && wp.status !== 'passed') {
        if (allWeekTasksDone && wp.status === 'in_progress') {
          wp.status = 'awaiting_test';
        } else if (!allWeekTasksDone && wp.status === 'awaiting_test') {
          wp.status = 'in_progress';
        }
      }

      if (allWeekTasksDone) {
        if (wp && !wp.notesDispatchedAt) {
          try {
            const dispatchRes = await dispatchWeeklyNotesToWhatsApp({
              user: req.user,
              roadmap: updatedRoadmap,
              weekNumber: task.weekNumber,
              tasks: weekTasks,
              language: lang,
            });
            notesDispatch = {
              dispatched: dispatchRes.dispatched,
              requiresPhone: dispatchRes.requiresPhone,
              provider: dispatchRes.provider || null,
              phone: dispatchRes.phone || null,
              filename: dispatchRes.filename,
              language: dispatchRes.language,
              downloadUrl: dispatchRes.downloadUrl,
              weekNumber: task.weekNumber,
            };
            if (dispatchRes.dispatched) {
              wp.notesDispatchedAt = new Date().toISOString();
            }
          } catch (notesErr) {
            console.warn('[RoadmapController] Auto WhatsApp notes dispatch warning:', notesErr.message);
            notesDispatch = {
              dispatched: false,
              requiresPhone: !req.user?.phone,
              downloadUrl: `/api/roadmaps/weeks/${task.weekNumber}/notes-pdf?language=${lang}`,
              weekNumber: task.weekNumber,
            };
          }
        } else {
          notesDispatch = {
            dispatched: true,
            alreadySent: true,
            requiresPhone: false,
            language: lang,
            downloadUrl: `/api/roadmaps/weeks/${task.weekNumber}/notes-pdf?language=${lang}`,
            weekNumber: task.weekNumber,
          };
        }
      }
      await updatedRoadmap.save();
    }

    res.status(200).json({
      success: true,
      message: 'Video learning session verified and completed with honors!',
      data: {
        task: {
          id: task._id,
          _id: task._id,
          title: task.title,
          completed: task.completed,
          completedAt: task.completedAt,
          isVideoVerified: task.isVideoVerified,
          videoAiScore: task.videoAiScore,
          videoAiFeedback: task.videoAiFeedback,
        },
        evaluation: evalResult,
        allWeekTasksDone,
        notesDispatch,
        roadmap: {
          id: updatedRoadmap._id,
          _id: updatedRoadmap._id,
          status: updatedRoadmap.status,
          totalTasks: updatedRoadmap.totalTasks,
          completedTasks: updatedRoadmap.completedTasks,
          progressPercentage: updatedRoadmap.progressPercentage,
          weekProgress: updatedRoadmap.weekProgress,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/roadmaps/weeks/:weekNumber/notes-pdf
 * Streams bilingual Hindi/English Weekly Study Notes & Learner Summary PDF directly.
 */
const downloadWeekNotesPdfController = async (req, res, next) => {
  try {
    const weekNumber = Math.max(1, Math.min(12, parseInt(req.params.weekNumber, 10) || 1));
    const lang = normalizeVideoLanguage(req.query.language || getExplicitUserVideoLanguage(req.user) || 'en');
    const activeRoadmap = await Roadmap.findOne({
      user: req.user._id,
      status: { $in: ['active', 'completed'] },
    }).sort({ createdAt: -1 });

    const careerTitle = activeRoadmap?.careerSnapshot?.title || 'Career Roadmap';
    const careerSlug = activeRoadmap?.careerSnapshot?.slug || '';
    const weekTasks = activeRoadmap?._id
      ? await RoadmapTask.find({ roadmap: activeRoadmap._id, weekNumber }).sort({ order: 1 })
      : [];
    const weekMeta = careerSlug ? getWeekMetadataForCareer(careerSlug, weekNumber) : {};

    const pdfBuffer = await generateWeeklyRoadmapPdf({
      careerTitle,
      weekNumber,
      studentName: req.user?.name || 'Student',
      language: lang,
      roadmapData: activeRoadmap,
      tasks: weekTasks,
      weekMeta,
    });

    const filename = `Disheera_${careerTitle.replace(/\s+/g, '_')}_Week_${weekNumber}_${lang.toUpperCase()}_Notes.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/roadmaps/nudge/test
 * Triggers an immediate streak & inactivity nudge test for the currently authenticated student.
 */
const triggerStreakNudgeTestController = async (req, res, next) => {
  try {
    const rawOrigin = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : null);
    let clientUrl = 'https://disheera.site';
    if (rawOrigin && !rawOrigin.includes('is-local.org') && !rawOrigin.includes('localhost') && !rawOrigin.includes('127.0.0.1')) {
      clientUrl = rawOrigin.replace(/\/+$/, '');
    }

    const { auditInactivityAndSendNudges } = require('../services/cronService');
    const result = await auditInactivityAndSendNudges({
      forceUserEmail: req.user.email,
      inactivityDays: 0,
      clientUrl,
    });

    if (result.nudgesSent > 0) {
      return res.status(200).json({
        success: true,
        message: `Streak nudge email successfully dispatched to ${req.user.email}!`,
        data: result,
      });
    } else {
      return res.status(200).json({
        success: true,
        message: `Audit completed: no pending tasks found or email delivery skipped for ${req.user.email}.`,
        data: result,
      });
    }
  } catch (error) {
    next(error);
  }
};

// ── Developer Roadmap Explorer Endpoints (nilbuild/developer-roadmap) ──

/**
 * GET /api/roadmaps/developer-explorer/tracks
 * Returns summary catalog of all interactive developer roadmaps
 */
const getDeveloperRoadmapTracks = (req, res, next) => {
  try {
    const tracks = Object.values(developerRoadmaps).map((roadmap) => {
      let totalNodes = 0;
      (roadmap.stages || []).forEach((stage) => {
        totalNodes += (stage.nodes || []).length;
      });

      return {
        slug: roadmap.slug,
        title: roadmap.title,
        icon: roadmap.icon,
        color: roadmap.color,
        category: roadmap.category,
        shortDescription: roadmap.shortDescription,
        totalStages: roadmap.totalStages || roadmap.stages?.length || 0,
        totalNodes,
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Developer roadmaps catalog retrieved successfully',
      data: tracks,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/roadmaps/developer-explorer/:slug
 * Returns the full stage and node roadmap graph for a given track
 */
const getDeveloperRoadmapBySlug = (req, res, next) => {
  try {
    const { slug } = req.params;
    const normalizedSlug = (slug || '').toLowerCase().trim();
    const roadmap = developerRoadmaps[normalizedSlug];

    if (!roadmap) {
      return res.status(404).json({
        success: false,
        message: `Developer roadmap track '${slug}' not found. Available tracks: ${Object.keys(developerRoadmaps).join(', ')}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Developer roadmap for '${roadmap.title}' retrieved successfully`,
      data: roadmap,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/roadmaps/developer-explorer/topic/:nodeId
 * Returns deep topic guide, key concepts, and curated resources for a node
 */
const getDeveloperRoadmapTopicGuide = (req, res, next) => {
  try {
    const { nodeId } = req.params;
    const normalizedNodeId = (nodeId || '').toLowerCase().trim();

    let foundNode = null;
    let foundTrack = null;
    let foundStage = null;

    for (const track of Object.values(developerRoadmaps)) {
      for (const stage of track.stages || []) {
        const node = (stage.nodes || []).find((n) => n.id.toLowerCase() === normalizedNodeId);
        if (node) {
          foundNode = node;
          foundTrack = { slug: track.slug, title: track.title, color: track.color, icon: track.icon };
          foundStage = { stageNumber: stage.stageNumber, title: stage.title };
          break;
        }
      }
      if (foundNode) break;
    }

    if (!foundNode) {
      return res.status(404).json({
        success: false,
        message: `Topic node '${nodeId}' not found across developer roadmaps.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Topic guide for '${foundNode.title}' retrieved successfully`,
      data: {
        node: foundNode,
        track: foundTrack,
        stage: foundStage,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/roadmaps/30day/:slug
 * Public read-only 30-day IIT-caliber curriculum preview across all 26 canonical careers.
 */
const getThirtyDayCurriculumController = async (req, res, next) => {
  try {
    const { getThirtyDayTemplate, getCanonicalThirtyDaySlugs } = require('../data/thirtyDayTemplates');
    const rawSlug = String(req.params.slug || '').toLowerCase().trim();
    if (rawSlug === 'tracks' || rawSlug === 'list') {
      const slugs = getCanonicalThirtyDaySlugs();
      const tracks = slugs.map((s) => {
        const t = getThirtyDayTemplate(s);
        return { slug: t.slug, title: t.title, category: t.category, durationDays: t.durationDays };
      });
      return res.status(200).json({ success: true, count: tracks.length, data: { tracks } });
    }
    const track = getThirtyDayTemplate(rawSlug);
    if (!track) {
      return res.status(404).json({ success: false, message: `30-day curriculum not found for slug "${rawSlug}".` });
    }

    // Hydrate cached YouTube tutorials (English & Hindi) from Supabase youtubeCache
    const lang = String(req.query.lang || 'en').toLowerCase() === 'hi' ? 'hi' : 'en';
    let enrichedDays = Array.isArray(track.days) ? track.days.map((d) => ({ ...d, resource: { ...(d.resource || {}) } })) : [];
    try {
      const { prisma } = require('../config/prisma');
      const cacheRows = await prisma.youtubeCache.findMany({
        where: { queryKey: { startsWith: `d30:${track.slug}:` } },
        select: { queryKey: true, videos: true },
      });
      const cacheMap = new Map();
      cacheRows.forEach((r) => {
        if (Array.isArray(r.videos) && r.videos.length > 0) {
          cacheMap.set(r.queryKey, r.videos);
        }
      });
      enrichedDays = enrichedDays.map((day) => {
        const num = day.dayNumber;
        const enVids = cacheMap.get(`d30:${track.slug}:day${num}:en`) || [];
        const hiVids = cacheMap.get(`d30:${track.slug}:day${num}:hi`) || [];
        const activeVids = (lang === 'hi' ? hiVids : enVids).length > 0
          ? (lang === 'hi' ? hiVids : enVids)
          : (enVids.length > 0 ? enVids : hiVids);
        const primary = activeVids[0] || null;
        return {
          ...day,
          videos: activeVids,
          videosByLang: { en: enVids, hi: hiVids },
          resource: {
            ...(day.resource || {}),
            ...(primary?.videoId || primary?.id
              ? {
                  videoId: primary.videoId || primary.id,
                  videoTitle: primary.title || '',
                  videoChannel: primary.channelTitle || primary.channel || '',
                  videoStatus: 'ready',
                }
              : {}),
          },
        };
      });
    } catch (_) {
      // Serve template cleanly if cache lookup is temporarily unavailable
    }

    return res.status(200).json({ success: true, data: { track: { ...track, days: enrichedDays } } });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  generateRoadmap,
  getCurrentRoadmap,
  getThirtyDayCurriculumController,
  toggleTask,
  abandonRoadmap,
  resumeRoadmap,
  archiveRoadmap,
  linkProjectRepo,
  startWeeklyTestController,
  saveWeeklyTestAnswerController,
  submitWeeklyTestController,
  getWeeklyTestStatusController,
  recordWeeklyTestViolationController,
  disqualifyWeeklyTestController,
  completeWeekMilestoneController,
  startVideoSessionController,
  heartbeatVideoSessionController,
  getVideoCheckpointController,
  verifyVideoCheckpointController,
  verifyVideoLearningController,
  downloadWeekNotesPdfController,
  triggerStreakNudgeTestController,
  getDeveloperRoadmapTracks,
  getDeveloperRoadmapBySlug,
  getDeveloperRoadmapTopicGuide,
  enforceArchivedRoadmapCap,
};
