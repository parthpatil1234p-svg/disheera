/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * controllers/dpdpController.js — Indian DPDP Act 2023 Data Principal Rights
 *
 * Endpoints (all protected by JWT):
 *   GET    /api/users/me/data-export  — Section 11: Right to Access Personal Data (JSON download)
 *   GET    /api/users/me/consent      — Section 5/6: View Notice Version & Active Consents
 *   PATCH  /api/users/me/consent      — Section 6(4): Withdraw / Update Optional Consents
 *   DELETE /api/users/me/account      — Section 12(3) & 8(7): Self-Service Erasure (confirmation="DELETE")
 */

const { prisma } = require('../config/prisma');
const { revokeAllUserTokens } = require('../utils/jwtRevocation');

const DPDP_NOTICE_VERSION = '2026-12-v1';

const GRIEVANCE_OFFICER = {
  name: 'Parth Patil',
  designation: 'Grievance Redressal Officer & Technical Lead',
  email: 'support@disheera.site',
  slaAckHours: 24,
  slaResolveDays: 15,
};

function parseJsonObj(val) {
  if (!val) return {};
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch { return {}; }
  }
  return typeof val === 'object' ? val : {};
}

/**
 * GET /api/users/me/data-export
 * Returns a portable JSON export of the authenticated Data Principal's personal data.
 * Strictly omits password hashes, OTP secrets, and internal vault fields.
 */
async function exportMyPersonalData(req, res, next) {
  try {
    const userId = String(req.user.id || req.user._id);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        primaryStream: true,
        authProvider: true,
        isVerified: true,
        profileCompleted: true,
        hasCompletedSkillVerification: true,
        whatsappNotificationsEnabled: true,
        education: true,
        interests: true,
        skills: true,
        careerGoals: true,
        githubProfile: true,
        githubRepos: true,
        jobReadiness: true,
        profileStatus: true,
        createdAt: true,
        updatedAt: true,
        roadmaps: {
          select: {
            id: true,
            durationDays: true,
            durationWeeks: true,
            status: true,
            totalTasks: true,
            completedTasks: true,
            progressPercentage: true,
            careerSnapshot: true,
            startedAt: true,
            completedAt: true,
          },
        },
        attempts: {
          select: {
            id: true,
            type: true,
            skill: true,
            score: true,
            total: true,
            percent: true,
            passed: true,
            createdAt: true,
          },
        },
        certificates: {
          select: {
            certificateId: true,
            careerSlug: true,
            careerTitle: true,
            durationDays: true,
            score: true,
            grade: true,
            sha256Hash: true,
            status: true,
            issuedAt: true,
          },
        },
        studentApplications: {
          select: {
            id: true,
            jobId: true,
            status: true,
            matchScore: true,
            appliedAt: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const exportPayload = {
      schema: 'disheera.dpdp.export.v1',
      statute: 'Digital Personal Data Protection Act, 2023 (India) — Section 11',
      noticeVersion: DPDP_NOTICE_VERSION,
      exportedAt: new Date().toISOString(),
      grievanceOfficer: GRIEVANCE_OFFICER,
      personalData: user,
    };

    const dateTag = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="disheera-my-data-${dateTag}.json"`);
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    return res.status(200).send(JSON.stringify(exportPayload, null, 2));
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/users/me/consent
 */
async function getMyConsent(req, res, next) {
  try {
    const userId = String(req.user.id || req.user._id);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        whatsappNotificationsEnabled: true,
        profileStatus: true,
        createdAt: true,
      },
    });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    const ps = parseJsonObj(user.profileStatus);
    return res.status(200).json({
      success: true,
      data: {
        noticeVersion: ps.dpdpNoticeVersion || DPDP_NOTICE_VERSION,
        consentRecordedAt: ps.dpdpConsentUpdatedAt || user.createdAt,
        whatsappNotificationsEnabled: Boolean(user.whatsappNotificationsEnabled),
        grievanceOfficer: GRIEVANCE_OFFICER,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/users/me/consent
 * Withdraw or grant optional consents (e.g. WhatsApp notifications).
 */
async function updateMyConsent(req, res, next) {
  try {
    const userId = String(req.user.id || req.user._id);
    const { whatsappNotificationsEnabled, acknowledgeNotice } = req.body || {};

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, whatsappNotificationsEnabled: true, profileStatus: true },
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const ps = parseJsonObj(existing.profileStatus);
    const nextPs = {
      ...ps,
      dpdpNoticeVersion: DPDP_NOTICE_VERSION,
      dpdpConsentUpdatedAt: new Date().toISOString(),
    };
    if (acknowledgeNotice === true) {
      nextPs.dpdpNoticeAcknowledgedAt = new Date().toISOString();
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        whatsappNotificationsEnabled:
          typeof whatsappNotificationsEnabled === 'boolean'
            ? whatsappNotificationsEnabled
            : existing.whatsappNotificationsEnabled,
        profileStatus: nextPs,
      },
      select: {
        whatsappNotificationsEnabled: true,
        profileStatus: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Your DPDP privacy & consent preferences have been updated.',
      data: {
        noticeVersion: DPDP_NOTICE_VERSION,
        consentRecordedAt: nextPs.dpdpConsentUpdatedAt,
        whatsappNotificationsEnabled: Boolean(updated.whatsappNotificationsEnabled),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/users/me/account
 * Self-service Data Principal Erasure (DPDP Act 2023 Section 12(3) & Section 8(7)).
 * Requires explicit body { confirmation: "DELETE" }.
 */
async function eraseMyAccount(req, res, next) {
  try {
    const userId = String(req.user.id || req.user._id);
    const confirmation = String(req.body?.confirmation || '').trim();
    if (confirmation !== 'DELETE') {
      return res.status(400).json({
        success: false,
        code: 'CONFIRMATION_REQUIRED',
        message: 'Please type DELETE exactly to confirm permanent account erasure under the DPDP Act.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }
    if (String(user.role || '').toLowerCase() === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Administrative accounts cannot be self-erased from the student portal.',
      });
    }

    // Revoke active tokens across all backends BEFORE deleting user record
    await revokeAllUserTokens(userId).catch(() => {});

    // Cascade delete user and related personal records
    await prisma.user.delete({ where: { id: userId } });

    return res.status(200).json({
      success: true,
      message: 'Your account and associated personal data have been permanently erased under the DPDP Act 2023.',
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  DPDP_NOTICE_VERSION,
  exportMyPersonalData,
  getMyConsent,
  updateMyConsent,
  eraseMyAccount,
};
