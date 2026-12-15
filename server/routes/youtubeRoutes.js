/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/youtubeRoutes.js — YouTube Masterclass & Video Resolution API Routes
 *
 * Exposes endpoints for:
 *   GET   /api/youtube/resolve          — Resolve the best embeddable masterclass + alternatives for a skill
 *   GET   /api/youtube/search           — Search YouTube Data API v3 or cached/curated catalog
 *   PATCH /api/youtube/tasks/:id/switch — Switch the video instructor for a specific roadmap task
 */

const express = require('express');
const router = express.Router();
const youtubeService = require('../services/youtubeService');
const RoadmapTask = require('../models/RoadmapTask');
const Roadmap = require('../models/Roadmap');
const User = require('../models/User');
const { prisma } = require('../config/prisma');
const { protect } = require('../middleware/authMiddleware');
const SAFE_YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

function getPreferredLangFromUser(user) {
  const ps = typeof user?.profileStatus === 'string'
    ? (() => { try { return JSON.parse(user.profileStatus); } catch { return {}; } })()
    : (user?.profileStatus || {});
  return youtubeService.normalizeVideoLanguage(ps.preferredVideoLanguage || 'en');
}

/**
 * @route   GET /api/youtube/resolve
 * @desc    Resolve the best embeddable YouTube masterclass for a skill/topic
 * @access  Public
 */
router.get('/resolve', async (req, res, next) => {
  try {
    const { skill, topic, course, courseTitle, week, weekNumber, taskTitle, taskDescription, language, lang } = req.query;
    const resolvedTopic = topic || taskTitle || '';
    if (!skill && !resolvedTopic) {
      return res.status(400).json({
        success: false,
        message: 'A skill or topic query parameter is required (e.g. ?skill=react).',
      });
    }

    const targetLanguage = youtubeService.normalizeVideoLanguage(language || lang || (req.user ? getPreferredLangFromUser(req.user) : 'en'));
    const resolved = await youtubeService.resolveVideoForTask(skill || resolvedTopic, resolvedTopic, {
      courseTitle: courseTitle || course || '',
      weekNumber: weekNumber || week || '',
      taskDescription: taskDescription || '',
      language: targetLanguage,
    });
    return res.status(200).json({
      success: true,
      data: resolved,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/youtube/search
 * @desc    Search YouTube videos with strict embeddability filters & cache
 * @access  Public
 */
router.get('/search', async (req, res, next) => {
  try {
    const { q, skill, maxResults, language, lang } = req.query;
    const query = q || skill || 'computer science';
    const targetLanguage = youtubeService.normalizeVideoLanguage(language || lang || 'en');

    const results = await youtubeService.searchYouTubeVideos(query, {
      skillName: skill,
      language: targetLanguage,
      maxResults: parseInt(maxResults, 10) || 5,
    });

    return res.status(200).json({
      success: true,
      data: results,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PATCH /api/youtube/language
 * @desc    Set learner preferred video & notes language ('en' or 'hi') once and refresh pending roadmap videos
 * @access  Private (Authenticated student/admin)
 */
router.patch('/language', protect, async (req, res, next) => {
  try {
    const rawLang = String(req.body?.language || req.body?.lang || '').trim().toLowerCase();
    if (!['en', 'hi', 'english', 'hindi'].includes(rawLang)) {
      return res.status(400).json({
        success: false,
        message: 'Supported video languages are strictly "en" (English) or "hi" (Hindi).',
      });
    }
    const language = youtubeService.normalizeVideoLanguage(rawLang);

    const dbUser = await prisma.user.findUnique({
      where: { id: String(req.user._id || req.user.id) },
      select: { id: true, profileStatus: true },
    });
    const prevStatus = typeof dbUser?.profileStatus === 'string'
      ? (() => { try { return JSON.parse(dbUser.profileStatus); } catch { return {}; } })()
      : (dbUser?.profileStatus && typeof dbUser.profileStatus === 'object' ? { ...dbUser.profileStatus } : {});

    prevStatus.preferredVideoLanguage = language;
    prevStatus.preferredVideoLanguageSetAt = new Date().toISOString();

    await prisma.user.update({
      where: { id: String(req.user._id || req.user.id) },
      data: { profileStatus: prevStatus },
    });

    // Refresh pending (unverified) tasks across active roadmaps in the newly chosen language
    const activeRoadmaps = await Roadmap.find({ user: req.user._id, status: 'active' });
    let reassignedCount = 0;
    let comingSoonCount = 0;

    for (const rm of activeRoadmaps) {
      const courseTitle = rm.careerSnapshot?.title || 'Career Roadmap';
      const tasks = await RoadmapTask.find({ roadmap: rm._id }).sort({ weekNumber: 1, order: 1 });
      const activeWeekObj = Array.isArray(rm.weekProgress)
        ? rm.weekProgress.find((w) => w.status === 'in_progress' || w.status === 'awaiting_test')
        : null;
      const activeWeekNum = activeWeekObj ? Number(activeWeekObj.weekNumber) : 1;

      const pendingTasks = tasks.filter((t) => !t.isVideoVerified && t.resource?.videoLanguage !== language);
      const priorityTasks = pendingTasks.filter((t) => Number(t.weekNumber) === activeWeekNum || Number(t.weekNumber) === 1);
      const deferredTasks = pendingTasks.filter((t) => !priorityTasks.includes(t));

      const persistFn = async (t) => {
        const tid = String(t._id || t.id || '');
        if (!tid) return;
        await prisma.roadmapTask.update({
          where: { id: tid },
          data: {
            isVideoTask: Boolean(t.isVideoTask),
            resource: t.resource || {},
          },
        });
      };

      await Promise.race([
        youtubeService.autoAssignVideosForTasks(priorityTasks, {
          courseTitle,
          language,
          concurrency: 2,
          onlyMissing: false,
          persistFn,
        }),
        new Promise((resolve) => setTimeout(resolve, 4500)),
      ]);

      reassignedCount += priorityTasks.filter((t) => t.resource?.videoStatus === 'ready').length;
      comingSoonCount += priorityTasks.filter((t) => t.resource?.videoStatus === 'coming_soon').length;

      if (deferredTasks.length > 0) {
        setImmediate(() => {
          youtubeService.autoAssignVideosForTasks(deferredTasks, {
            courseTitle,
            language,
            concurrency: 2,
            onlyMissing: false,
            persistFn,
          }).catch(() => {});
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Learning language updated to ${language === 'hi' ? 'Hindi (हिंदी)' : 'English'}.`,
      data: {
        preferredVideoLanguage: language,
        reassignedCount,
        comingSoonCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PATCH /api/youtube/tasks/:taskId/switch-video
 * @desc    Persist student's chosen instructor video directly to RoadmapTask
 * @access  Private (Authenticated student)
 */
router.patch('/tasks/:taskId/switch-video', protect, async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { videoId, videoTitle, channelTitle } = req.body;

    if (!videoId || typeof videoId !== 'string' || !SAFE_YT_ID_REGEX.test(videoId.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A valid 11-character YouTube videoId is required.',
      });
    }
    const safeVideoId = videoId.trim();

    const task = await RoadmapTask.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Roadmap task not found.',
      });
    }

    const isAdmin = Boolean(req.user?.role === 'admin' || req.user?.isAdmin);
    if (!isAdmin) {
      const ownerRoadmap = await Roadmap.findOne({ _id: task.roadmap, user: req.user._id });
      if (!ownerRoadmap) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to modify this roadmap task.',
        });
      }
      const wk = Number(task.weekNumber) || 1;
      const isGrad = ownerRoadmap.status === 'completed' || Number(ownerRoadmap.progressPercentage) >= 100;
      const wp = Array.isArray(ownerRoadmap.weekProgress)
        ? ownerRoadmap.weekProgress.find((w) => Number(w.weekNumber) === wk)
        : null;
      const wkLocked = !isGrad && (wp ? wp.status === 'locked' : wk > 1);
      if (wkLocked) {
        return res.status(403).json({
          success: false,
          code: 'WEEK_LOCKED',
          message: `Week ${wk} is locked. Complete the previous week milestone first.`,
        });
      }

      const weekTasks = await RoadmapTask.find({ roadmap: ownerRoadmap._id, weekNumber: wk }).sort({ order: 1 });
      const prevIncomplete = weekTasks.find((t) => Number(t.order) < Number(task.order) && !t.completed);
      if (prevIncomplete) {
        return res.status(403).json({
          success: false,
          code: 'SEQUENTIAL_TASK_LOCKED',
          message: `Complete "${prevIncomplete.title}" first before switching videos for this task.`,
        });
      }
    }

    const finalWatchUrl = `https://www.youtube.com/watch?v=${safeVideoId}`;
    const finalTitle = typeof videoTitle === 'string' && videoTitle.trim() ? videoTitle.trim().slice(0, 200) : (task.resource?.title || task.title);
    const finalProvider = typeof channelTitle === 'string' && channelTitle.trim() ? channelTitle.trim().slice(0, 120) : (task.resource?.provider || 'YouTube');

    const prevResource = task.resource && typeof task.resource.toObject === 'function'
      ? task.resource.toObject()
      : (task.resource && typeof task.resource === 'object' ? task.resource : {});
    task.resource = {
      ...prevResource,
      title: finalTitle,
      url: prevResource.url && !/youtube\.com|youtu\.be/i.test(String(prevResource.url)) ? prevResource.url : finalWatchUrl,
      videoUrl: finalWatchUrl,
      embedUrl: `https://www.youtube.com/embed/${safeVideoId}`,
      provider: finalProvider,
      mediaType: 'video',
      videoId: safeVideoId,
      videoTitle: finalTitle,
      videoStatus: 'ready',
      channelTitle: finalProvider,
      thumbnailUrl: `https://i.ytimg.com/vi/${safeVideoId}/hqdefault.jpg`,
    };

    task.isVideoTask = true;
    await task.save();

    return res.status(200).json({
      success: true,
      message: `Course instructor switched to ${finalProvider}. Selection saved to roadmap.`,
      data: {
        task,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
