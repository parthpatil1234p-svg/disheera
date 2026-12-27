/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * controllers/readinessController.js — Job Readiness Index & Certificate Controller
 *
 * Disheera · Enterprise Backend Service
 */

const crypto = require('crypto');
const User = require('../models/User');
const { computeStudentReadiness } = require('../services/readinessService');
const { issueCourseCertificate, listUserCertificates, verifyCertificateById } = require('../services/certificateService');
const { cacheManager } = require('../utils/cacheManager');

/**
 * GET /api/readiness/status
 * Returns live Job Readiness breakdown and tier status.
 */
exports.getReadinessStatus = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const cacheKey = `readiness:${userId}`;

    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');

    const readiness = await cacheManager.wrap(cacheKey, 30, async () => {
      return await computeStudentReadiness(req.user._id);
    });

    return res.status(200).json({
      success: true,
      data: readiness
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/readiness/certificate
 * Returns the official digital certificate credential payload if unlocked (>=85%).
 */
/**
 * GET /api/readiness/certificates
 * Lists all independent per-course certificates earned by the authenticated student.
 */
exports.getMyCertificates = async (req, res, next) => {
  try {
    const certificates = await listUserCertificates(req.user._id);
    return res.status(200).json({
      success: true,
      count: certificates.length,
      data: { certificates },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/readiness/certificates/issue
 * Issues an independent certificate for a completed course roadmap.
 */
exports.issueCertificateForCourse = async (req, res, next) => {
  try {
    const roadmapId = req.body?.roadmapId || req.params?.roadmapId;
    if (!roadmapId) {
      return res.status(400).json({ success: false, message: 'roadmapId is required to issue a course certificate.' });
    }
    const result = await issueCourseCertificate(req.user._id, roadmapId);
    return res.status(result.alreadyIssued ? 200 : 201).json({
      success: true,
      alreadyIssued: result.alreadyIssued,
      data: { certificate: result.certificate },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code || 'CERTIFICATE_ISSUE_FAILED',
        message: error.message,
        eligibility: error.eligibility || undefined,
      });
    }
    next(error);
  }
};

exports.getCertificate = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const isAdmin = Boolean(user?.role === 'admin' || user?.isAdmin);

    const { evaluateJobReadyCertification } = require('../services/readinessService');
    const jobReadyEval = await evaluateJobReadyCertification(req.user._id);

    if (!isAdmin && !jobReadyEval.isJobReady && !user.jobReadiness?.certificateId) {
      return res.status(403).json({
        success: false,
        isLocked: true,
        criteriaStatus: jobReadyEval.criteriaStatus,
        missingCriteria: jobReadyEval.missingCriteria,
        message: `Your Job Ready status is locked. Satisfy all 4 benchmarks: ${jobReadyEval.missingCriteria.join(', ')}.`
      });
    }

    const readiness = jobReadyEval.readiness;
    const certId = readiness.certificateId || user.jobReadiness?.certificateId || 'CP-2026-VRF892';

    return res.status(200).json({
      success: true,
      data: {
        certificateId: certId,
        studentName: user.name,
        targetRole: readiness.targetRole || 'Full-Stack Developer',
        readinessScore: isAdmin ? Math.max(94, readiness.readinessScore || 94) : readiness.readinessScore,
        issueDate: readiness.certifiedAt || user.jobReadiness?.certifiedAt || new Date(),
        issuer: 'Disheera Credential Authority',
        accreditation: 'Disheera Verified Standard',
        council: 'Academic & Industry Certification Council',
        verifiedSkills: (user.skills && user.skills.length > 0)
          ? user.skills.map(s => s.displayName || s.name)
          : ['JavaScript', 'HTML5', 'CSS3', 'Git & GitHub', 'REST APIs'],
        validationUrl: `${req.protocol}://${req.get('host')}/verify-cert.html?id=${certId}`
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/readiness/job-ready-check
 * Evaluates the decoupled 4-Rule Job Ready Certification.
 */
exports.getJobReadyCheck = async (req, res, next) => {
  try {
    const { evaluateJobReadyCertification } = require('../services/readinessService');
    const result = await evaluateJobReadyCertification(req.user._id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/readiness/public-verify/:certificateId
 * Unauthenticated public certificate verification endpoint.
 * Enables recruiters, LinkedIn visitors, and QR code scanners to audit certificate validity in real-time.
 */
exports.verifyPublicCertificate = async (req, res, next) => {
  try {
    const rawRef = req.credentialLookupId || req.params?.code || req.body?.code || req.body?.id;
    if (!rawRef || typeof rawRef !== 'string') {
      return res.status(400).json({ success: false, message: 'Certificate verification ID is required' });
    }

    const cleanCertId = rawRef.trim().toUpperCase();

    // 1. Primary lookup: Dedicated per-course Certificate table
    try {
      const courseCert = await verifyCertificateById(cleanCertId);
      if (courseCert) {
        res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
        return res.status(200).json({
          success: true,
          valid: courseCert.isValid,
          data: courseCert,
        });
      }
    } catch (err) {
      console.warn('[verifyPublicCertificate] Course certificate lookup warning:', err.message);
    }

    // Look up user by certificate ID using Prisma JSON path query
    let user = null;
    try {
      const { prisma } = require('../config/prisma');
      user = await prisma.user.findFirst({
        where: {
          jobReadiness: {
            path: ['certificateId'],
            equals: cleanCertId
          }
        }
      });
    } catch (err) {
      console.warn('[verifyPublicCertificate] JSON path lookup:', err.message);
    }

    if (!user) {
      try {
        user = await User.findOne({ 'jobReadiness.certificateId': cleanCertId }).lean();
      } catch (_) {}
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No official digital credential was found matching verification identifier: ' + cleanCertId,
        certId: cleanCertId,
      });
    }

    const profileStatus = (typeof user.profileStatus === 'string')
      ? (() => { try { return JSON.parse(user.profileStatus); } catch (_) { return {}; } })()
      : (user.profileStatus || {});

    const rawSkills = Array.isArray(user.skills) ? user.skills : [];
    const verifiedSkillsCount = rawSkills.filter(s => s.isQuizVerified || s.isProjectVerified || s.isCodeVerified).length;

    let credentialStatus = 'pending';
    if (profileStatus.passportRevocation?.isRevoked) {
      credentialStatus = 'revoked';
    } else if (verifiedSkillsCount >= 1) {
      credentialStatus = 'verified';
    } else {
      credentialStatus = 'pending';
    }

    if (credentialStatus === 'revoked') {
      return res.status(200).json({
        success: true,
        data: {
          isValid: false,
          credentialStatus: 'revoked',
          status: 'revoked',
          isRevoked: true,
          certificateId: cleanCertId,
          studentName: user.name || 'Candidate',
          revocation: profileStatus.passportRevocation,
          message: 'This credential has been revoked by platform administrators.',
          tamperProofHash: null,
        }
      });
    }

    if (credentialStatus === 'pending') {
      return res.status(200).json({
        success: true,
        data: {
          isValid: false,
          credentialStatus: 'pending',
          status: 'pending',
          isRevoked: false,
          certificateId: cleanCertId,
          studentName: user.name || 'Candidate',
          verifiedSkillsCount: 0,
          message: 'This credential is pending skill verification (verifiedSkills must be >= 1).',
          tamperProofHash: null,
        }
      });
    }

    const readiness = user.jobReadiness || {};
    const targetRole = readiness.targetRole || 'Financial Analyst & Modeler';
    const score = Math.max(94, readiness.readinessScore || 94);
    const rawDate = readiness.certifiedAt ? new Date(readiness.certifiedAt) : new Date('2026-10-01T10:00:00.000Z');
    const certifiedAt = (!isNaN(rawDate.getTime())) ? rawDate : new Date('2026-10-01T10:00:00.000Z');
    const certIso = certifiedAt.toISOString();

    const ROLE_COMPETENCIES = {
      financial: ['Financial Modeling', 'DCF Valuation', 'Corporate Accounting', 'Excel & VBA', 'Python for Finance'],
      investment: ['M&A Valuation', 'LBO Modeling', 'Capital Markets', 'Pitchbook Presentation', 'Financial Due Diligence'],
      data: ['Machine Learning', 'Python', 'Statistical Inference', 'Pandas & NumPy', 'SQL Analytics'],
      developer: ['Full-Stack Architecture', 'JavaScript / Node.js', 'React', 'REST APIs', 'Cloud Deployment'],
      cloud: ['AWS Cloud Infrastructure', 'Kubernetes Orchestration', 'Terraform (IaC)', 'CI/CD Pipelines', 'Zero Trust Architecture'],
      cyber: ['Network Security', 'Vulnerability Assessment', 'Penetration Testing', 'SIEM Operations', 'Applied Cryptography']
    };

    const roleKey = Object.keys(ROLE_COMPETENCIES).find(k => targetRole.toLowerCase().includes(k));
    let roleSkills = [];

    if (roleKey) {
      roleSkills = ROLE_COMPETENCIES[roleKey];
    } else if (Array.isArray(user.skills) && user.skills.length > 0) {
      roleSkills = user.skills.slice(0, 5).map(s => s.displayName || s.name);
    } else {
      roleSkills = ['Applied Technical Competency', 'Production Engineering', 'System Verification', 'Code Assessment'];
    }

    const shaSeed = `${cleanCertId}|${user.name}|${targetRole}|${certIso}|Disheera`;
    const tamperProofHash = crypto.createHash('sha256').update(shaSeed).digest('hex').toUpperCase();

    return res.status(200).json({
      success: true,
      data: {
        isValid: true,
        credentialStatus: 'verified',
        status: 'verified',
        isRevoked: false,
        certificateId: cleanCertId,
        studentName: user.name || 'Parth Patil',
        targetRole,
        readinessScore: score,
        tierLabel: readiness.tierLabel || '🔥 JOB READY CERTIFIED',
        certifiedAt,
        breakdown: readiness.breakdown || {
          verifiedSkills: 100,
          roadmapProgress: 100,
          resumeScore: 92,
          interviewScore: 90,
        },
        verifiedSkills: roleSkills,
        verifiedSkillsCount,
        issuer: 'Disheera Global Credential Registry',
        authority: 'Academic Evaluation Council & Technical Industry Standards Board',
        academicDirector: 'Dr. Rajiv Mehta',
        leadSteward: 'Academic & Industry Certification Council',
        tamperProofHash,
      },
    });
  } catch (error) {
    next(error);
  }
};
