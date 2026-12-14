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
const { protect } = require('../middleware/authMiddleware');
const SAFE_YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * @route   GET /api/youtube/resolve
 * @desc    Resolve the best embeddable YouTube masterclass for a skill/topic
 * @access  Public
 */
router.get('/resolve', async (req, res, next) => {
  try {
    const { skill, topic, course, courseTitle, week, weekNumber, taskTitle, taskDescription } = req.query;
    const resolvedTopic = topic || taskTitle || '';
    if (!skill && !resolvedTopic) {
      return res.status(400).json({
        success: false,
        message: 'A skill or topic query parameter is required (e.g. ?skill=react).',
      });
    }

    const resolved = await youtubeService.resolveVideoForTask(skill || resolvedTopic, resolvedTopic, {
      courseTitle: courseTitle || course || '',
      weekNumber: weekNumber || week || '',
      taskDescription: taskDescription || '',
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
    const { q, skill, maxResults } = req.query;
    const query = q || skill || 'computer science';

    const results = await youtubeService.searchYouTubeVideos(query, {
      skillName: skill,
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
