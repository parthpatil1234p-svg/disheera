/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/couponRoutes.js — Coupon Redemption & Validation Endpoints
 *
 * Endpoints:
 *   POST /api/coupons/redeem  (Protected) → Instant 0% payment Pro activation
 *   POST /api/coupons/verify  (Public)    → Check coupon validity
 *   GET  /api/coupons/list    (Protected) → Admin view of slots remaining
 *
 * Disheera Technologies Inc.
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { protectAdminOrRole } = require('../middleware/adminAuthMiddleware');
const couponController = require('../controllers/couponController');

const couponVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many coupon attempts. Please wait before trying again.' }
});

// 1. Redeem coupon (instant activation)
router.post('/redeem', protect, couponVerifyLimiter, couponController.redeemCoupon);

// 2. Pre-verify coupon code (Authenticated + Rate Limited)
router.post('/verify', protect, couponVerifyLimiter, couponController.verifyCoupon);

// 3. Admin list (Admin Portal Session or Platform Admin Role Only)
router.get('/list', protectAdminOrRole('MODERATOR', ['admin']), couponController.listCouponsAdmin);

module.exports = router;
