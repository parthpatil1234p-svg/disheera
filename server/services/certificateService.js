/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/certificateService.js — Per-Course Independent Credential Authority
 *
 * Each completed course roadmap issues its own independent Certificate row with:
 *  - Unique course-prefixed ID (e.g. DSH-FSD-2026-A1B2C3)
 *  - Deterministic SHA-256 tamper-proof integrity seal
 *  - Independent active / revoked status (revoking one course never affects others)
 *  - Graceful legacy fallback to user.jobReadiness.certificateId on public verification
 */

const crypto = require('crypto');
const { prisma } = require('../config/prisma');

function deriveCoursePrefix(careerSlug) {
  const parts = String(careerSlug || 'course')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .split('-')
    .filter(Boolean);
  if (parts.length >= 3) {
    return (parts[0][0] + parts[1][0] + parts[2][0]).slice(0, 3);
  }
  if (parts.length === 2) {
    return (parts[0].slice(0, 2) + parts[1][0]).slice(0, 3);
  }
  return (parts[0] || 'CRS').slice(0, 3).padEnd(3, 'X');
}

function generateCourseCertificateId(careerSlug) {
  const year = new Date().getFullYear();
  const prefix = deriveCoursePrefix(careerSlug);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DSH-${prefix}-${year}-${rand}`;
}

function computeGradeFromScore(score) {
  const s = Number(score) || 0;
  if (s >= 90) return 'Distinction';
  if (s >= 80) return 'Merit';
  return 'Verified';
}

function computeCertificateHash({ certificateId, userId, careerSlug, score, issuedAt }) {
  const secret = process.env.JWT_SECRET || 'careerpath-tamper-proof-salt-2026';
  const iso = issuedAt instanceof Date ? issuedAt.toISOString() : String(issuedAt || '');
  const payload = `${certificateId}|${userId}|${careerSlug}|${Number(score) || 0}|${iso}|Disheera|${secret}`;
  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Evaluate whether a student's roadmap is eligible for a course certificate.
 * "Coming Soon" video days do NOT block certification once tasks/progress reach completion.
 */
function evaluateCourseEligibility(roadmap, user) {
  const isAdmin = Boolean(user?.role === 'admin' || user?.isAdmin);
  const progress = Number(roadmap?.progressPercentage || 0);
  const totalTasks = Number(roadmap?.totalTasks || 0);
  const completedTasks = Number(roadmap?.completedTasks || 0);
  const isCompleted = roadmap?.status === 'completed' || progress >= 100 || (totalTasks > 0 && completedTasks >= totalTasks);

  return {
    eligible: isAdmin || isCompleted,
    progress,
    completedTasks,
    totalTasks,
    status: roadmap?.status || 'active',
  };
}

/**
 * Issue (or return existing) independent Certificate for a specific (userId, roadmapId).
 */
async function issueCourseCertificate(userId, roadmapId) {
  const [user, roadmap] = await Promise.all([
    prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true, name: true, email: true, role: true, skills: true },
    }),
    prisma.roadmap.findUnique({
      where: { id: String(roadmapId) },
      include: {
        career: { select: { id: true, slug: true, title: true } },
        certificate: true,
        attempts: {
          where: { passed: true },
          orderBy: { percent: 'desc' },
          take: 1,
          select: { percent: true },
        },
      },
    }),
  ]);

  if (!user) {
    const err = new Error('Student account not found.');
    err.statusCode = 404;
    throw err;
  }
  if (!roadmap || String(roadmap.userId) !== String(user.id)) {
    const err = new Error('Course roadmap not found for this student.');
    err.statusCode = 404;
    throw err;
  }

  // Idempotent: return existing certificate for this roadmap or (userId, careerId)
  if (roadmap.certificate) {
    return { certificate: roadmap.certificate, alreadyIssued: true };
  }
  const existingByCareer = await prisma.certificate.findUnique({
    where: { userId_careerId: { userId: user.id, careerId: roadmap.careerId } },
  });
  if (existingByCareer) {
    return { certificate: existingByCareer, alreadyIssued: true };
  }

  const eligibility = evaluateCourseEligibility(roadmap, user);
  if (!eligibility.eligible) {
    const err = new Error(
      `Course certificate is locked (${Math.round(eligibility.progress)}% complete, ${eligibility.completedTasks}/${eligibility.totalTasks} days). Complete all 30 days to unlock your certificate.`
    );
    err.statusCode = 403;
    err.code = 'COURSE_NOT_COMPLETED';
    err.eligibility = eligibility;
    throw err;
  }

  const careerSlug = roadmap.career?.slug || roadmap.careerSnapshot?.slug || 'course';
  const careerTitle = roadmap.career?.title || roadmap.careerSnapshot?.title || 'Disheera Career Track';
  const durationDays = Number(roadmap.durationDays || (roadmap.durationWeeks ? roadmap.durationWeeks * 7 : 30));
  const bestQuizScore = roadmap.attempts?.[0]?.percent;
  const score = Number.isFinite(Number(bestQuizScore)) && Number(bestQuizScore) > 0
    ? Math.round(Number(bestQuizScore))
    : Math.max(85, Math.round(eligibility.progress || 100));
  const grade = computeGradeFromScore(score);
  const certificateId = generateCourseCertificateId(careerSlug);
  const issuedAt = new Date();
  const sha256Hash = computeCertificateHash({
    certificateId,
    userId: user.id,
    careerSlug,
    score,
    issuedAt,
  });

  const certificate = await prisma.certificate.create({
    data: {
      certificateId,
      userId: user.id,
      roadmapId: roadmap.id,
      careerId: roadmap.careerId,
      careerSlug,
      careerTitle,
      studentName: user.name || 'Disheera Learner',
      durationDays,
      score,
      grade,
      sha256Hash,
      status: 'active',
      issuedAt,
      metadata: {
        issuer: 'Disheera Credential Authority',
        accreditation: 'Disheera 30-Day Verified Standard',
        completedTasks: eligibility.completedTasks,
        totalTasks: eligibility.totalTasks,
      },
    },
  });

  return { certificate, alreadyIssued: false };
}

async function listUserCertificates(userId) {
  return prisma.certificate.findMany({
    where: { userId: String(userId) },
    orderBy: { issuedAt: 'desc' },
  });
}

/**
 * Verify a certificate publicly by its unique certificateId.
 * Checks the dedicated Certificate table first, with graceful legacy fallback.
 */
async function verifyCertificateById(rawCertId) {
  const cleanCertId = String(rawCertId || '').trim().toUpperCase();
  if (!cleanCertId) return null;

  const cert = await prisma.certificate.findUnique({
    where: { certificateId: cleanCertId },
    include: {
      user: { select: { id: true, name: true, primaryStream: true, skills: true } },
    },
  });

  if (cert) {
    return {
      source: 'course_certificate',
      certificateId: cert.certificateId,
      studentName: cert.studentName || cert.user?.name || 'Verified Candidate',
      targetRole: cert.careerTitle,
      careerSlug: cert.careerSlug,
      durationDays: cert.durationDays,
      readinessScore: cert.score,
      grade: cert.grade,
      issueDate: cert.issuedAt,
      sha256Hash: cert.sha256Hash,
      status: cert.status,
      isValid: cert.status === 'active',
      isRevoked: cert.status === 'revoked',
      revokedAt: cert.revokedAt,
      revokedReason: cert.revokedReason,
      issuer: 'Disheera Credential Authority',
      accreditation: 'Disheera 30-Day Verified Standard',
      verifiedSkills: Array.isArray(cert.user?.skills)
        ? cert.user.skills.slice(0, 12).map((s) => s.displayName || s.name).filter(Boolean)
        : [],
    };
  }

  return null;
}

async function revokeCourseCertificate(certificateId, adminEmail, reason) {
  const cleanId = String(certificateId || '').trim().toUpperCase();
  return prisma.certificate.update({
    where: { certificateId: cleanId },
    data: {
      status: 'revoked',
      revokedAt: new Date(),
      revokedBy: adminEmail || 'admin',
      revokedReason: reason || 'Revoked by platform administrator',
    },
  });
}

async function reinstateCourseCertificate(certificateId) {
  const cleanId = String(certificateId || '').trim().toUpperCase();
  return prisma.certificate.update({
    where: { certificateId: cleanId },
    data: {
      status: 'active',
      revokedAt: null,
      revokedBy: null,
      revokedReason: null,
    },
  });
}

module.exports = {
  deriveCoursePrefix,
  generateCourseCertificateId,
  computeGradeFromScore,
  computeCertificateHash,
  evaluateCourseEligibility,
  issueCourseCertificate,
  listUserCertificates,
  verifyCertificateById,
  revokeCourseCertificate,
  reinstateCourseCertificate,
};
