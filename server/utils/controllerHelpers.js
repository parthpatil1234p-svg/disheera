/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */

const { prisma } = require('../config/prisma');

/**
 * Parses and clamps page/limit query parameters.
 */
function parsePagination(query = {}, defaultLimit = 15, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Rejects unknown body keys with HTTP 400 UNKNOWN_FIELDS if any disallowed field is supplied.
 * Returns true if response was already sent.
 */
function rejectUnknownBodyFields(req, res, allowedKeys) {
  const extraKeys = Object.keys(req.body || {}).filter((k) => !allowedKeys.includes(k));
  if (extraKeys.length > 0) {
    res.status(400).json({
      success: false,
      code: 'UNKNOWN_FIELDS',
      message: `Unknown fields not permitted: ${extraKeys.join(', ')}`
    });
    return true;
  }
  return false;
}

/**
 * Builds standard AdminAuditLog record payload.
 */
function buildAdminAuditPayload(req, { action, targetType, targetId, details }) {
  return {
    adminId: req.admin.id,
    adminEmail: req.admin.email,
    action,
    targetType,
    targetId,
    details,
    ipAddress: req.ip || null,
    userAgent: req.headers['user-agent'] || null
  };
}

/**
 * Validates TPO / Admin access and optionally resolves the managed College record.
 * Sends the HTTP 401/403/404 response and returns null when blocked.
 */
async function ensureTpoUserAndCollege(req, res, deniedMessage, options = {}) {
  const { requireCollege = true, collegeNotFoundMessage = 'Institutional record not found' } = options;
  const user = req.user;
  if (!user) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return null;
  }

  if (user.role && user.role !== 'tpo' && user.role !== 'admin') {
    res.status(403).json({
      success: false,
      code: user.role === 'recruiter' ? 'RECRUITER_TPO_ACCESS_DENIED' : 'STUDENT_TPO_ACCESS_DENIED',
      message: deniedMessage
    });
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: { college: true, managedCollege: true }
  });

  const college = dbUser?.managedCollege || dbUser?.college || null;
  if (requireCollege && !college) {
    res.status(404).json({ success: false, message: collegeNotFoundMessage });
    return null;
  }

  return { user, dbUser, college };
}

module.exports = {
  parsePagination,
  rejectUnknownBodyFields,
  buildAdminAuditPayload,
  ensureTpoUserAndCollege
};
