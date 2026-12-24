/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/itclRoutes.js — ITCL (Introduction to Coding Languages) Endpoints
 * Mounted at: /api/itcl
 */

const express = require('express');
const router = express.Router();
const { protect, requireStudent } = require('../middleware/authMiddleware');
const {
  getItclStatus,
  selectItclPath,
  enrollItclRoadmap,
  completeItclWeek,
  startItclQuiz,
  submitItclQuiz,
} = require('../controllers/itclController');

router.use(protect, requireStudent);

router.get('/status', getItclStatus);
router.post('/select-path', selectItclPath);
router.post('/enroll', enrollItclRoadmap);
router.post('/complete-week', completeItclWeek);
router.post('/quiz/start', startItclQuiz);
router.post('/quiz/submit', submitItclQuiz);

module.exports = router;
