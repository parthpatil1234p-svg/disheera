/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/razorpayRoutes.js — Razorpay Standard Checkout Routes
 *
 * Endpoints:
 *   POST /create-order      → Create order (min 100 paise)
 *   POST /verify-payment    → Verify payment signature
 *   GET  /config            → Public Key ID
 *
 * Disheera Technologies Inc.
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const razorpayController = require('../controllers/razorpayController');

// 1. Create Order (Authenticated Users Only)
router.post('/create-order', protect, razorpayController.createOrder);

// 2. Verify Payment Signature (Authenticated Users Only)
router.post('/verify-payment', protect, razorpayController.verifyPayment);

// 3. Public Config (Key ID only)
router.get('/config', razorpayController.getConfig);

module.exports = router;
