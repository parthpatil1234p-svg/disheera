/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/vivaRoutes.js — API Routes for Code-Grounded Voice Viva Proctoring
 * Disheera · Enterprise Backend Service
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const vivaController = require('../controllers/vivaController');
const { protect, requireStudent } = require('../middleware/authMiddleware');

const vivaDemoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many viva evaluation requests. Please wait a few minutes.' }
});

// Mount protected endpoints with student role enforcement
router.post('/generate', protect, requireStudent, vivaController.generateViva);
router.post('/evaluate', protect, requireStudent, vivaController.evaluateAnswer);
router.get('/status', protect, requireStudent, vivaController.getVivaStatus);

// Protected evaluation endpoint for pre-flight testing and simulation
router.post('/demo-evaluate', protect, vivaDemoLimiter, vivaController.evaluateAnswer);

module.exports = router;
