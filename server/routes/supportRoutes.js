/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * routes/supportRoutes.js  -  Official Support & Grievance Redressal Endpoints
 * 
 * Mounted at: /api/support (in server.js)
 * 
 * Endpoints:
 *   POST /api/support/ticket            → Register new support ticket
 *   GET  /api/support/officer           → Official Grievance Officer details
 *   GET  /api/support/ticket/:ticketId  → Look up ticket status
 * 
 * Disheera Technologies Inc.
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  createTicket,
  getGrievanceDetails,
  getTicketStatus
} = require('../controllers/supportController');

const supportTicketLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many support ticket submissions. Please try again shortly.' }
});

router.post('/ticket', supportTicketLimiter, createTicket);
router.get('/officer', getGrievanceDetails);
router.get('/ticket/:ticketId', getTicketStatus);

module.exports = router;
