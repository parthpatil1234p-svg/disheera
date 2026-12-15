/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/campusRoutes.js - Routes for College Placement Cell (TPO) Partnerships & Campus OS
 *
 * Disheera · Enterprise Backend Service
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { protectAdminOrRole } = require('../middleware/adminAuthMiddleware');
const {
  submitDemoRequest,
  voiceAiWebhook,
  getCampusLeads,
  getCampusStats,
  getTpoCohortAnalytics,
  getCohortStudents,
  exportCohortCsv,
} = require('../controllers/campusController');

const campusDemoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many demo requests from this IP. Please try again later.' }
});

// ── Public Routes ─────────────────────────────────────────────
router.post('/demo-request', campusDemoLimiter, submitDemoRequest);
router.post('/voice-ai-webhook', voiceAiWebhook);
router.get('/stats', getCampusStats);

// ── Protected TPO / Admin Cohort & Telemetry Routes ───────────
router.get('/tpo-analytics', protectAdminOrRole('MODERATOR', ['admin', 'tpo']), getTpoCohortAnalytics);
router.get('/cohort-students', protectAdminOrRole('MODERATOR', ['admin', 'tpo']), getCohortStudents);
router.get('/export-roster-csv', protectAdminOrRole('MODERATOR', ['admin', 'tpo']), exportCohortCsv);

// ── Admin Pipeline Review Routes ──────────────────────────────
router.get('/leads', protectAdminOrRole('MODERATOR', ['admin']), getCampusLeads);

module.exports = router;
