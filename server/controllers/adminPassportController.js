/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * adminPassportController.js — Skill Passport Oversight & Revocation Management
 *
 * Provides student credential inspection, cryptographic ledger tracking,
 * soft-revocation with public QR alert propagation, and Super Admin reinstatement.
 * Disheera · Enterprise Administration Service
 */

const { prisma } = require('../config/prisma');
const { parsePagination, rejectUnknownBodyFields, buildAdminAuditPayload } = require('../utils/controllerHelpers');
const { generatePassportData } = require('../services/passportService');

/**
 * GET /api/admin/passports
 * Paginated list of student skill passports with verification and revocation statuses
 * Roles: MODERATOR, ADMIN, SUPER_ADMIN
 */
async function listPassports(req, res) {
  try {
    const { page, limit, skip } = parsePagination(req.query);

    const { search, status } = req.query;

    const where = {
      role: 'student'
    };

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } }
      ];
    }

    if (status === 'revoked') {
      where.profileStatus = {
        path: ['passportRevocation', 'isRevoked'],
        equals: true
      };
    } else if (status === 'verified') {
      where.NOT = {
        profileStatus: {
          path: ['passportRevocation', 'isRevoked'],
          equals: true
        }
      };
    }

    const [total, students] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          primaryStream: true,
          education: true,
          skills: true,
          profileStatus: true,
          hasCompletedSkillVerification: true,
          createdAt: true
        }
      })
    ]);

    const formattedPassports = students.map(student => {
      const profileStatus = (typeof student.profileStatus === 'string')
        ? (() => { try { return JSON.parse(student.profileStatus); } catch (_) { return {}; } })()
        : (student.profileStatus || {});

      const revocation = profileStatus.passportRevocation || null;
      const isRevoked = Boolean(revocation && revocation.isRevoked);

      const rawSkills = Array.isArray(student.skills) ? student.skills : [];
      const verifiedSkillsCount = rawSkills.filter(s => s.isQuizVerified || s.isProjectVerified || s.isCodeVerified).length;

      let credentialStatus = 'pending';
      if (isRevoked) {
        credentialStatus = 'revoked';
      } else if (verifiedSkillsCount >= 1) {
        credentialStatus = 'verified';
      } else {
        credentialStatus = 'pending';
      }

      return {
        studentId: student.id,
        name: student.name,
        email: student.email,
        primaryStream: student.primaryStream || 'engineering',
        totalSkills: rawSkills.length,
        verifiedSkillsCount,
        hasCompletedSkillVerification: Boolean(student.hasCompletedSkillVerification || verifiedSkillsCount > 0),
        credentialStatus,
        status: credentialStatus,
        isRevoked,
        revocation: isRevoked ? revocation : null,
        createdAt: student.createdAt
      };
    });

    return res.status(200).json({
      success: true,
      passports: formattedPassports,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('[AdminPassportController.listPassports Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve skill passports.'
    });
  }
}

/**
 * GET /api/admin/passports/:studentId
 * Returns complete cryptographic passport dossier for a candidate
 * Roles: MODERATOR, ADMIN, SUPER_ADMIN
 */
async function getPassportDossier(req, res) {
  try {
    const { studentId } = req.params;

    if (!studentId || typeof studentId !== 'string') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_STUDENT_ID',
        message: 'A valid student ID is required.'
      });
    }

    const passport = await generatePassportData(studentId.trim());

    if (!passport) {
      return res.status(404).json({
        success: false,
        code: 'PASSPORT_NOT_FOUND',
        message: 'No candidate passport found matching the provided ID.'
      });
    }

    return res.status(200).json({
      success: true,
      passport
    });
  } catch (error) {
    console.error('[AdminPassportController.getPassportDossier Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve candidate passport dossier.'
    });
  }
}

/**
 * POST /api/admin/passports/:studentId/revoke
 * Soft-revokes candidate skill passport, making public QR returns "revoked"
 * Roles: ADMIN, SUPER_ADMIN
 */
async function updatePassportRevocationState(req, res, isRevoke) {
  const actionLabel = isRevoke ? 'revoke' : 'reinstate';
  try {
    const { studentId } = req.params;

    if (rejectUnknownBodyFields(req, res, ['reason'])) return;

    const { reason } = req.body;
    if (isRevoke) {
      if (!reason || typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 300) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_REASON',
          message: 'Revocation reason is required and must be between 3 and 300 characters.'
        });
      }
    } else if (reason && (typeof reason !== 'string' || reason.trim().length > 300)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_REASON',
        message: 'Reinstatement reason must be a string up to 300 characters.'
      });
    }

    const student = await prisma.user.findUnique({
      where: { id: studentId },
      select: { id: true, email: true, name: true, role: true, profileStatus: true, skills: true }
    });

    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        code: 'STUDENT_NOT_FOUND',
        message: 'Target student account could not be found.'
      });
    }

    const currentProfileStatus = (typeof student.profileStatus === 'string')
      ? (() => { try { return JSON.parse(student.profileStatus); } catch (_) { return {}; } })()
      : (student.profileStatus || {});

    const beforeState = currentProfileStatus.passportRevocation || null;
    const afterState = isRevoke
      ? {
          isRevoked: true,
          revokedAt: new Date().toISOString(),
          revokedBy: req.admin.email,
          reason: reason.trim()
        }
      : {
          isRevoked: false,
          reinstatedAt: new Date().toISOString(),
          reinstatedBy: req.admin.email,
          reason: reason ? reason.trim() : 'Credential reinstated by Super Admin'
        };

    const updatedProfileStatus = {
      ...currentProfileStatus,
      passportRevocation: afterState
    };

    await prisma.$transaction([
      prisma.user.update({
        where: { id: studentId },
        data: { profileStatus: updatedProfileStatus }
      }),
      prisma.adminAuditLog.create({
        data: buildAdminAuditPayload(req, {
          action: isRevoke ? 'PASSPORT_REVOKE' : 'PASSPORT_REINSTATE',
          targetType: 'PASSPORT',
          targetId: student.id,
          details: {
            studentEmail: student.email,
            studentName: student.name,
            before: beforeState,
            after: afterState
          }
        })
      })
    ]);

    let nextStatus = 'revoked';
    if (!isRevoke) {
      const rawSkills = Array.isArray(student.skills) ? student.skills : [];
      const verifiedSkillsCount = rawSkills.filter(s => s.isQuizVerified || s.isProjectVerified || s.isCodeVerified).length;
      nextStatus = verifiedSkillsCount >= 1 ? 'verified' : 'pending';
    }

    return res.status(200).json({
      success: true,
      message: `Skill Passport for candidate ${student.name} has been ${isRevoke ? 'revoked' : 'reinstated'}.`,
      passport: {
        studentId: student.id,
        credentialStatus: nextStatus,
        status: nextStatus,
        isRevoked: isRevoke,
        revocation: afterState
      }
    });
  } catch (error) {
    console.error(`[AdminPassportController.${actionLabel}Passport Error]:`, error);
    return res.status(500).json({
      success: false,
      message: `Failed to ${actionLabel} skill passport.`
    });
  }
}

function revokePassport(req, res) {
  return updatePassportRevocationState(req, res, true);
}

/**
 * POST /api/admin/passports/:studentId/reinstate
 * Reinstates a revoked skill passport.
 * STRICT ENFORCEMENT: ONLY SUPER_ADMIN may reinstate revoked credentials.
 */
function reinstatePassport(req, res) {
  return updatePassportRevocationState(req, res, false);
}

module.exports = {
  listPassports,
  getPassportDossier,
  revokePassport,
  reinstatePassport
};
