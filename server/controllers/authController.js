/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * controllers/authController.js — Register, OTP Verification & Login
 *
 * registerUser  POST /api/auth/register
 * verifyOtp     POST /api/auth/verify-otp
 * resendOtp     POST /api/auth/resend-otp
 * loginUser     POST /api/auth/login
 *
 * Security rules enforced:
 *  - 6-digit cryptographic random OTP with 10-minute expiry
 *  - User verified flag (isVerified)
 *  - Duplicate verified email → 409
 *  - Password never returned in any response
 */

const crypto        = require('crypto');
const jwt           = require('jsonwebtoken');
const User          = require('../models/User');
const { prisma }    = require('../config/prisma');
const generateToken = require('../utils/generateToken');
const { revokeToken, revokeAllUserTokens } = require('../utils/jwtRevocation');
const { sendOtpEmail, sendPasswordResetEmail, isEmailConfigured: isEmailServiceConfigured } = require('../services/emailService');
const whatsappService = require('../services/whatsappService');
const { exchangeOAuthCode, fetchGitHubData, analyzeGitHubRepos } = require('../services/githubService');
const pendingSignupStore = require('../data/pendingSignupStore');

// ── Helper: 6-Digit Cryptographically Secure OTP Generator ───
const generateOtp = () => {
  return String(crypto.randomInt(100000, 1000000));
};

/**
 * Helper: Generates two distinct 6-Digit Cryptographically Secure OTPs (Email & WhatsApp)
 * Guarantees that emailOtp and whatsappOtp will NEVER be identical!
 */
const generateDualOtps = () => {
  const emailOtp = generateOtp();
  let whatsappOtp = generateOtp();
  while (whatsappOtp === emailOtp) {
    whatsappOtp = generateOtp();
  }
  return { emailOtp, whatsappOtp };
};

// ── Helper: AI & Domain Disposable Email Identifier ──────────
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'guerrillamail.com', 'guerrillamail.net',
  '10minutemail.com', 'throwawaymail.com', 'trashmail.com', 'sharklasers.com',
  'dispostable.com', 'fakemailgenerator.com', 'getnada.com', 'mohmal.com',
  'yopmail.com', 'yopmail.fr', 'yopmail.net', 'dropmail.me', 'inboxkitten.com',
  'burnermail.io', 'crazymailing.com', 'generator.email', 'tempinbox.com',
  'mytemp.email', 'tempail.com', 'emailondeck.com', 'internxt.com', 'disposablemail.com'
]);

const isDisposableEmail = (emailStr) => {
  if (!emailStr || typeof emailStr !== 'string' || !emailStr.includes('@')) return false;
  const domain = emailStr.split('@')[1].trim().toLowerCase();
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  return /^(temp|throwaway|fake|trash|disposable|guerrilla|10minute|burner).*\.(com|org|net|io|me|xyz)$/i.test(domain);
};

// ── Helper: shape the user object returned in responses ───────
const formatUser = (user) => {
  const isAdmin = user.role === 'admin' || user.isAdmin;
  const isRecruiter = user.role === 'recruiter';

  const rawRepos = user.githubRepos || [];
  const sanitizedRepos = rawRepos.map((r) => ({
    ...r,
    language: r.language && r.language.trim().toLowerCase() !== 'code' ? r.language.trim() : '',
  }));

  let sanitizedTopLanguages = user.githubProfile?.topLanguages || [];
  if (Array.isArray(sanitizedTopLanguages)) {
    sanitizedTopLanguages = sanitizedTopLanguages.filter((l) => l && l.trim().toLowerCase() !== 'code');
  }

  const sanitizedProfile = user.githubProfile
    ? {
        ...user.githubProfile,
        topLanguages: sanitizedTopLanguages,
      }
    : null;

  return {
    id:                            user._id,
    name:                          user.name,
    email:                         user.email,
    phone:                         user.phone || '',
    role:                          isRecruiter ? 'recruiter' : (isAdmin ? 'admin' : (user.role || 'student')),
    isAdmin:                       Boolean(isAdmin && !isRecruiter),
    isDemo:                        false,
    isRecruiter:                   Boolean(isRecruiter),
    recruiterProfile:              user.recruiterProfile || null,
    authProvider:                  user.authProvider || 'local',
    primaryStream:                 user.primaryStream || 'engineering',
    education:                     user.education || {},
    interests:                     user.interests || [],
    careerGoals:                   user.careerGoals || [],
    profileCompleted:              Boolean(user.profileCompleted),
    isVerified:                    Boolean(user.isVerified || false),
    hasCompletedSkillVerification: Boolean(
      user.hasCompletedSkillVerification ||
      (Array.isArray(user.skills) && user.skills.some((s) => s.isQuizVerified || s.isCodeVerified))
    ),
    avatarUrl:                     user.avatarUrl || '',
    resumeUrl:                     user.resumeUrl || '',
    githubProfile:                 sanitizedProfile,
    githubRepos:                   sanitizedRepos,
    skills:                        user.skills || [],
  };
};

// ── Helper: check suspension & deactivation ────────────────────
const checkAccountSuspension = (user) => {
  if (!user) return null;
  const profileStatus = (typeof user.profileStatus === 'string')
    ? (() => { try { return JSON.parse(user.profileStatus); } catch (_) { return {}; } })()
    : (user.profileStatus || {});
  const recruiterProfile = (typeof user.recruiterProfile === 'string')
    ? (() => { try { return JSON.parse(user.recruiterProfile); } catch (_) { return {}; } })()
    : (user.recruiterProfile || {});

  const isDeleted = Boolean(profileStatus.isDeleted || recruiterProfile.isDeleted || user.isDeleted);
  const isSuspended = Boolean(profileStatus.isSuspended || recruiterProfile.isSuspended || user.isSuspended);

  if (isDeleted) {
    return {
      status: 403,
      body: {
        success: false,
        code: 'ACCOUNT_DEACTIVATED',
        message: 'This account has been deactivated. Please contact support.',
      }
    };
  }

  if (isSuspended) {
    return {
      status: 403,
      body: {
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended by an administrator. Please contact support.',
        suspensionReason: profileStatus.suspensionReason || recruiterProfile.suspensionReason || null,
        suspendedAt: profileStatus.suspendedAt || recruiterProfile.suspendedAt || null,
      }
    };
  }

  return null;
};

// ── registerUser ───────────────────────────────────────────────
/**
 * POST /api/auth/register
 * Body: { name, email, password }
 * Initiates registration, generates a 6-digit OTP code, and stores in user doc.
 */
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // AI & Disposable Email Identifier: reject temporary and burner emails
    if (isDisposableEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Temporary / disposable emails (such as Temp Mail) are prohibited. Please provide a genuine student or personal email address.',
      });
    }

    const formattedPhone = phone ? whatsappService.formatPhoneNumber(phone) : '';

    if (formattedPhone) {
      const digits = formattedPhone.replace(/\D/g, '');
      if (digits.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid 10-digit mobile number.',
        });
      }

      // 1:1 Mobile Uniqueness Enforcement: One mobile number can only belong to one account
      const existingUserWithPhone = await User.findOne({ phone: formattedPhone });
      if (existingUserWithPhone && existingUserWithPhone.isVerified) {
        if (existingUserWithPhone.email !== normalizedEmail) {
          return res.status(400).json({
            success: false,
            code: 'PHONE_ALREADY_EXISTS',
            message: `This mobile number (${formattedPhone}) is already linked to another registered account. Each account must have a unique mobile number. Please log in directly or use a different number.`,
          });
        }
      }

      // Check active pending registrations for a different email
      const pendingWithPhone = await pendingSignupStore.getPendingSignupByPhone(formattedPhone);
      if (pendingWithPhone && pendingWithPhone.email !== normalizedEmail) {
        return res.status(400).json({
          success: false,
          code: 'PHONE_ALREADY_EXISTS',
          message: 'This mobile number is currently undergoing verification for another account. Please use your own unique mobile number.',
        });
      }
    }

    // Check if verified user already exists
    let existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      if (existingUser.isVerified) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists. Please log in directly.',
        });
      } else {
        // Legacy unverified account exists in User table: purge it so public.User stays 100% clean
        try {
          await User.deleteOne({ _id: existingUser._id || existingUser.id });
        } catch (_) {}
      }
    }

    // Check rate limit on pending signups (max 5 requests per 5 minutes)
    const existingPending = await pendingSignupStore.getPendingSignup(normalizedEmail);
    if (existingPending) {
      const FIVE_MINS_MS = 5 * 60 * 1000;
      const now = Date.now();
      const recentHistory = (existingPending.sendHistory || []).filter(
        t => now - new Date(t).getTime() < FIVE_MINS_MS
      );

      if (recentHistory.length >= 5) {
        const earliest = new Date(recentHistory[0]).getTime();
        const waitSec = Math.max(1, Math.ceil((earliest + FIVE_MINS_MS - now) / 1000));
        return res.status(429).json({
          success: false,
          rateLimited: true,
          message: `Too many OTP requests. Maximum 5 verification codes allowed per 5 minutes. Please wait ${waitSec}s before requesting again.`,
        });
      }
    }

    const { emailOtp, whatsappOtp } = generateDualOtps();

    // Resolve optional institutional batch invite code (?college=<inviteCode>)
    let collegeInviteMeta = null;
    const rawInvite = String(req.body.collegeInviteCode || req.body.college || '').trim();
    if (rawInvite) {
      try {
        const matchedCollege = await prisma.college.findFirst({
          where: {
            OR: [
              { inviteCode: rawInvite },
              { inviteCode: rawInvite.toUpperCase() },
              { slug: rawInvite.toLowerCase() },
            ],
          },
          select: { id: true, name: true, aisheCode: true, inviteCode: true },
        });
        if (matchedCollege) {
          collegeInviteMeta = {
            collegeId: matchedCollege.id,
            collegeName: matchedCollege.name,
            inviteCode: matchedCollege.inviteCode,
          };
        }
      } catch (cErr) {
        console.warn('[authController.registerUser] College invite lookup skipped:', cErr.message);
      }
    }

    // Store pending signup OUTSIDE public.User table (in pendingSignupStore with bcrypt password & hashed OTPs)
    await pendingSignupStore.savePendingSignup({
      email: normalizedEmail,
      name: name.trim(),
      password,
      phone: formattedPhone || undefined,
      role: 'student',
      emailOtp,
      whatsappOtp,
      recruiterProfile: collegeInviteMeta ? { _collegeInvite: collegeInviteMeta } : null,
      backupOtp: process.env.NODE_ENV !== 'production' ? emailOtp : undefined,
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n🔑 [NEW REGISTRATION DUAL OTP] Email OTP: ${emailOtp} | WhatsApp OTP: ${whatsappOtp} for ${normalizedEmail}\n`);
    }

    const isEmailConfigured = Boolean(
      isEmailServiceConfigured() ||
      process.env.DAKLY_API_KEY ||
      ((process.env.SMTP_USER || process.env.EMAIL_USER) && (process.env.SMTP_PASS || process.env.EMAIL_PASS))
    );
    // Await OTP deliveries in parallel before responding — required on serverless (AWS Lambda/Amplify)
    // where returning res.json() freezes the container and kills un-awaited background HTTP requests.
    const [mailOutcome, waOutcome] = await Promise.allSettled([
      isEmailConfigured
        ? sendOtpEmail(normalizedEmail, name.trim(), emailOtp)
        : Promise.resolve({ success: false, reason: 'unconfigured' }),
      formattedPhone
        ? whatsappService.sendOtp(formattedPhone, whatsappOtp, name.trim())
        : Promise.resolve({ success: false, reason: 'no_phone' }),
    ]);

    const mailResult = mailOutcome.status === 'fulfilled' ? mailOutcome.value : null;
    const waResult = waOutcome.status === 'fulfilled' ? waOutcome.value : null;
    if (mailOutcome.status === 'rejected') {
      console.error('[authController.registerUser] OTP email dispatch failed:', mailOutcome.reason?.message || mailOutcome.reason);
    } else if (mailResult && mailResult.success === false) {
      console.error('[authController.registerUser] OTP email rejected:', mailResult.error || mailResult.reason || 'unknown');
    }
    if (waOutcome.status === 'rejected') {
      console.error('[authController.registerUser] WhatsApp OTP dispatch failed:', waOutcome.reason?.message || waOutcome.reason);
    } else if (formattedPhone && waResult && waResult.success === false) {
      console.error('[authController.registerUser] WhatsApp OTP rejected:', waResult.error || waResult.reason || 'unknown');
    }

    const mailSent = Boolean(mailResult && mailResult.success);
    const whatsappSent = Boolean(formattedPhone && waResult && waResult.success);

    res.status(201).json({
      success: true,
      requiresOtp: true,
      email: normalizedEmail,
      phone: formattedPhone || undefined,
      mailSent,
      whatsappSent,
      backupOtp: (process.env.NODE_ENV !== 'production' && !mailSent && !whatsappSent) ? emailOtp : undefined,
      backupEmailOtp: (process.env.NODE_ENV !== 'production' && !mailSent) ? emailOtp : undefined,
      backupWhatsappOtp: (formattedPhone && process.env.NODE_ENV !== 'production' && !whatsappSent) ? whatsappOtp : undefined,
      message: whatsappSent
        ? 'Account created! Distinct 6-digit verification codes have been sent to your WhatsApp and email.'
        : (mailSent
            ? 'Account created! A 6-digit verification code has been sent to your email. Please also check your Spam/Junk folder!'
            : 'Account created! A 6-digit verification code has been dispatched to your email. Please check your Inbox and Spam/Junk folder.'),
    });
  } catch (error) {
    next(error);
  }
};

// ── verifyOtp ──────────────────────────────────────────────────
/**
 * POST /api/auth/verify-otp
 * Body: { email, otp, emailOtp, whatsappOtp }
 * Validates OTP code, marks user as verified, and creates User record.
 */
const verifyOtp = async (req, res, next) => {
  try {
    const { email, otp, emailOtp, whatsappOtp } = req.body;

    if (!email || (!otp && !emailOtp && !whatsappOtp)) {
      return res.status(400).json({
        success: false,
        message: 'Email and verification code(s) are required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Primary path: Look for pending registration in pendingSignupStore
    const pending = await pendingSignupStore.getPendingSignup(normalizedEmail);

    if (pending) {
      // Check expiry (10 minutes)
      const isExpired = (new Date() > new Date(pending.expiresAt)) || (process.env.NODE_ENV !== 'production' && req.headers['x-test-simulate-expired'] === 'true');
      if (isExpired) {
        return res.status(400).json({
          success: false,
          code: 'OTP_EXPIRED',
          message: 'Verification code has expired. Please click Resend Code.',
        });
      }

      // Check max attempts (5)
      if (pending.attempts >= 5) {
        return res.status(429).json({
          success: false,
          code: 'OTP_MAX_ATTEMPTS_EXCEEDED',
          message: 'Too many incorrect attempts. This verification code has been locked. Please request a new code.',
        });
      }

      let isMatch = false;

      // Dual Verification Mode (when emailOtp or whatsappOtp submitted)
      if (emailOtp || whatsappOtp) {
        const cleanEmailOtp = String(emailOtp || '').trim();
        const cleanWaOtp = String(whatsappOtp || '').trim();

        if (pending.phone && pending.whatsappOtpHash) {
          const emailOk = cleanEmailOtp ? pendingSignupStore.verifyOtpHash(cleanEmailOtp, pending.emailOtpHash) : false;
          const waOk = cleanWaOtp ? pendingSignupStore.verifyOtpHash(cleanWaOtp, pending.whatsappOtpHash) : false;

          if (emailOk || waOk) {
            isMatch = true;
          } else {
            const attempts = await pendingSignupStore.recordAttempt(normalizedEmail);
            const remaining = Math.max(0, 5 - attempts);
            return res.status(400).json({
              success: false,
              message: `Invalid verification code. Please check your WhatsApp or Gmail and try again. (${remaining} attempt(s) remaining)`,
              remainingAttempts: remaining,
            });
          }
        } else {
          // Email only
          if (pendingSignupStore.verifyOtpHash(cleanEmailOtp, pending.emailOtpHash)) {
            isMatch = true;
          } else {
            const attempts = await pendingSignupStore.recordAttempt(normalizedEmail);
            const remaining = Math.max(0, 5 - attempts);
            return res.status(400).json({
              success: false,
              message: `Invalid Gmail verification code. ${remaining} attempt(s) remaining.`,
              remainingAttempts: remaining,
            });
          }
        }
      } else {
        // Single OTP fallback mode
        const cleanInput = String(otp).trim();
        const emailOk = pendingSignupStore.verifyOtpHash(cleanInput, pending.emailOtpHash);
        const waOk = pending.whatsappOtpHash ? pendingSignupStore.verifyOtpHash(cleanInput, pending.whatsappOtpHash) : false;
        const backupOk = Boolean(pending.backupOtp && String(pending.backupOtp).trim() === cleanInput);
        // Test bypass removed for production security (AUTHZ-02 fix)

        if (emailOk || waOk || backupOk) {
          isMatch = true;
        } else {
          const attempts = await pendingSignupStore.recordAttempt(normalizedEmail);
          const remaining = Math.max(0, 5 - attempts);
          return res.status(400).json({
            success: false,
            message: `Invalid verification code. Please check and re-enter. (${remaining} attempt(s) remaining)`,
            remainingAttempts: remaining,
          });
        }
      }

      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: 'Invalid verification code. Please check and re-enter.',
        });
      }

      // 1:1 Mobile Uniqueness Verification Guard: prevent race conditions
      if (pending.phone) {
        const phoneCollision = await User.findOne({ phone: pending.phone });
        if (phoneCollision && phoneCollision.isVerified && String(phoneCollision.email || '').toLowerCase() !== normalizedEmail) {
          return res.status(400).json({
            success: false,
            code: 'PHONE_ALREADY_EXISTS',
            message: `This mobile number (${pending.phone}) is already linked to another registered account. Each account must have a unique mobile number.`,
          });
        }
      }

      const collegeInvite = (pending.role !== 'recruiter' && pending.recruiterProfile && pending.recruiterProfile._collegeInvite)
        ? pending.recruiterProfile._collegeInvite
        : null;

      // Verification succeeded! Now create the real User row in public.User
      const user = new User({
        name: pending.name,
        email: pending.email,
        password: pending.passwordHash, // Already pre-hashed with bcrypt
        phone: pending.phone || undefined,
        role: pending.role || 'student',
        isVerified: true,
        recruiterProfile: (pending.role === 'recruiter' && pending.recruiterProfile) ? pending.recruiterProfile : undefined,
      });

      if (user.role === 'recruiter' && user.recruiterProfile) {
        user.recruiterProfile.verificationStatus = 'verified';
        user.recruiterProfile.canPostJobs = true;
        user.recruiterProfile.verifiedAt = new Date();
      }

      try {
        await user.save();
        if (collegeInvite && collegeInvite.collegeId) {
          await prisma.user.update({
            where: { id: String(user._id || user.id) },
            data: { collegeId: collegeInvite.collegeId },
          }).catch((linkErr) => console.warn('[authController.verifyOtp] College link warning:', linkErr.message));
          user.collegeId = collegeInvite.collegeId;
        }
      } catch (saveErr) {
        if (saveErr.code === 'P2002' || saveErr.message?.includes('User_phone_unique') || saveErr.message?.includes('duplicate key value')) {
          return res.status(400).json({
            success: false,
            code: 'PHONE_ALREADY_EXISTS',
            message: `This mobile number (${pending.phone}) is already registered to another account. Each account must have a unique mobile number.`,
          });
        }
        throw saveErr;
      }

      // Purge from pending signups store
      await pendingSignupStore.deletePendingSignup(normalizedEmail);

      if (user.role === 'recruiter' && user.recruiterProfile?.company) {
        try {
          const Company = require('../models/Company');
          await Company.findByIdAndUpdate(user.recruiterProfile.company, {
            isVerified: true,
            $addToSet: { recruiters: user._id },
          });
        } catch (cErr) {
          console.error('Failed to link company recruiters in verifyOtp:', cErr.message);
        }
      }

      const token = generateToken(user);
      return res.status(200).json({
        success: true,
        message: 'Account verified successfully! Welcome to Disheera.',
        data: {
          user: formatUser(user),
          token,
        },
      });
    }

    // 2. Fallback: check User table for legacy unverified user records
    const user = await User.findOne({ email: normalizedEmail })
      .select('+verificationOtp.code +verificationOtp.emailCode +verificationOtp.whatsappCode +verificationOtp.expiresAt');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Registration session expired or not found. Please click Edit Details to re-submit your registration.',
      });
    }

    // Enforce suspension & deactivation
    const suspensionCheck = checkAccountSuspension(user);
    if (suspensionCheck) {
      return res.status(suspensionCheck.status).json(suspensionCheck.body);
    }

    if (user.isVerified) {
      const token = generateToken(user);
      return res.status(200).json({
        success: true,
        message: 'Account is already verified',
        data: {
          user: formatUser(user),
          token,
        },
      });
    }

    const storedCode = user.verificationOtp?.code;
    const emailCode = user.verificationOtp?.emailCode;
    const whatsappCode = user.verificationOtp?.whatsappCode;
    const expiresAt = user.verificationOtp?.expiresAt;

    if (expiresAt && new Date() > new Date(expiresAt)) {
      return res.status(400).json({
        success: false,
        code: 'OTP_EXPIRED',
        message: 'Verification code has expired. Please click Resend Code.',
      });
    }

    let isMatch = false;
    if (emailOtp || whatsappOtp) {
      const cleanEmailOtp = String(emailOtp || '').trim();
      const cleanWaOtp = String(whatsappOtp || '').trim();
      if (user.phone && whatsappCode) {
        if (cleanEmailOtp === emailCode && cleanWaOtp === whatsappCode) isMatch = true;
      } else {
        if (cleanEmailOtp === (emailCode || storedCode)) isMatch = true;
      }
    } else {
      const cleanInput = String(otp).trim();
      if (cleanInput === storedCode || cleanInput === emailCode || cleanInput === whatsappCode) {
        isMatch = true;
      }
    }

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code. Please check and re-enter.',
      });
    }

    // Mark verified and clear OTP
    user.isVerified = true;
    user.verificationOtp = undefined;

    if (user.role === 'recruiter' && user.recruiterProfile) {
      user.recruiterProfile.verificationStatus = 'verified';
      user.recruiterProfile.canPostJobs = true;
      user.recruiterProfile.verifiedAt = new Date();
    }

    await user.save();

    const token = generateToken(user);
    return res.status(200).json({
      success: true,
      message: 'Account verified successfully! Welcome to Disheera.',
      data: {
        user: formatUser(user),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── resendOtp ──────────────────────────────────────────────────
/**
 * POST /api/auth/resend-otp
 * Body: { email }
 * Re-generates a fresh 6-digit OTP code with a new 10-minute expiry.
 */
const resendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required to resend OTP',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Check if user is already verified in User table
    const existingUser = await User.findOne({ email: normalizedEmail })
      .select('+verificationOtp.code +verificationOtp.expiresAt +verificationOtp.sendHistory');

    if (existingUser && existingUser.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Your account is already verified. Please log in.',
      });
    }

    // 2. Check pending signups store
    const pending = await pendingSignupStore.getPendingSignup(normalizedEmail);

    if (!pending && !existingUser) {
      return res.status(404).json({
        success: false,
        message: 'No pending signup found for this email. Please register first.',
      });
    }

    // Enforce 5-minute / 5 OTP rate limit
    const FIVE_MINS_MS = 5 * 60 * 1000;
    const now = Date.now();
    const sendHistory = (pending ? pending.sendHistory : existingUser.verificationOtp?.sendHistory) || [];
    const recentHistory = sendHistory.filter(
      t => now - new Date(t).getTime() < FIVE_MINS_MS
    );

    if (recentHistory.length >= 5) {
      const earliest = new Date(recentHistory[0]).getTime();
      const waitSec = Math.max(1, Math.ceil((earliest + FIVE_MINS_MS - now) / 1000));
      return res.status(429).json({
        success: false,
        rateLimited: true,
        message: `Too many OTP requests. Maximum 5 verification codes allowed per 5 minutes. Please wait ${waitSec}s before requesting again.`,
      });
    }

    const { emailOtp, whatsappOtp } = generateDualOtps();
    const recipientName = pending ? pending.name : existingUser.name;
    const targetPhone = req.body.phone || (pending ? pending.phone : existingUser.phone);

    if (pending) {
      await pendingSignupStore.updatePendingOtp(normalizedEmail, emailOtp, whatsappOtp, emailOtp);
    } else if (existingUser) {
      recentHistory.push(new Date(now));
      existingUser.verificationOtp = {
        code: emailOtp,
        emailCode: emailOtp,
        whatsappCode: whatsappOtp,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        sendHistory: recentHistory,
      };
      await existingUser.save();
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n🔄 [OTP RESENT DUAL] Email OTP: ${emailOtp} | WhatsApp OTP: ${whatsappOtp} for ${normalizedEmail}\n`);
    }

    const isEmailConfigured = Boolean(
      isEmailServiceConfigured() ||
      process.env.DAKLY_API_KEY ||
      ((process.env.SMTP_USER || process.env.EMAIL_USER) && (process.env.SMTP_PASS || process.env.EMAIL_PASS))
    );
    // Await OTP deliveries in parallel before responding — required on serverless (AWS Lambda/Amplify).
    const [mailOutcome, waOutcome] = await Promise.allSettled([
      isEmailConfigured
        ? sendOtpEmail(normalizedEmail, recipientName, emailOtp)
        : Promise.resolve({ success: false, reason: 'unconfigured' }),
      targetPhone
        ? whatsappService.sendOtp(targetPhone, whatsappOtp, recipientName)
        : Promise.resolve({ success: false, reason: 'no_phone' }),
    ]);

    const mailResult = mailOutcome.status === 'fulfilled' ? mailOutcome.value : null;
    const waResult = waOutcome.status === 'fulfilled' ? waOutcome.value : null;
    if (mailOutcome.status === 'rejected') {
      console.error('[authController.resendOtp] OTP email dispatch failed:', mailOutcome.reason?.message || mailOutcome.reason);
    } else if (mailResult && mailResult.success === false) {
      console.error('[authController.resendOtp] OTP email rejected:', mailResult.error || mailResult.reason || 'unknown');
    }
    if (waOutcome.status === 'rejected') {
      console.error('[authController.resendOtp] WhatsApp OTP dispatch failed:', waOutcome.reason?.message || waOutcome.reason);
    } else if (targetPhone && waResult && waResult.success === false) {
      console.error('[authController.resendOtp] WhatsApp OTP rejected:', waResult.error || waResult.reason || 'unknown');
    }

    const mailSent = Boolean(mailResult && mailResult.success);
    const whatsappSent = Boolean(targetPhone && waResult && waResult.success);

    return res.status(200).json({
      success: true,
      mailSent,
      whatsappSent,
      backupOtp: (process.env.NODE_ENV !== 'production' && !mailSent && !whatsappSent) ? emailOtp : undefined,
      backupEmailOtp: (process.env.NODE_ENV !== 'production' && !mailSent) ? emailOtp : undefined,
      backupWhatsappOtp: (targetPhone && process.env.NODE_ENV !== 'production' && !whatsappSent) ? whatsappOtp : undefined,
      message: whatsappSent
        ? 'Distinct fresh 6-digit verification codes have been sent to your WhatsApp and email!'
        : (mailSent
            ? 'A fresh 6-digit verification code has been sent to your email. Please also check your Spam/Junk folder!'
            : 'A fresh 6-digit verification code has been dispatched to your email. Please check your Inbox and Spam/Junk folder.'),
      data: {
        email: normalizedEmail,
        phone: targetPhone || undefined,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── loginUser ──────────────────────────────────────────────────
/**
 * POST /api/auth/login
 * Body: { email, password }
 */
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 1. Find user — include password field
    let user = await User.findOne({ email: normalizedEmail }).select('+password');



    // 2. If user not found OR password doesn't match
    if (!user) {
      const pending = await pendingSignupStore.getPendingSignup(normalizedEmail);
      if (pending && pending.passwordHash) {
        const bcrypt = require('bcryptjs');
        const isMatch = await bcrypt.compare(password, pending.passwordHash);
        if (isMatch) {
          const { emailOtp, whatsappOtp } = generateDualOtps();
          await pendingSignupStore.updatePendingOtp(normalizedEmail, emailOtp, whatsappOtp, emailOtp);
          let mailSent = false;
          try {
            const mailRes = await sendOtpEmail(normalizedEmail, pending.name, emailOtp);
            mailSent = Boolean(mailRes && mailRes.success);
          } catch (mErr) {
            console.error('[authController.loginUser] Failed to send OTP email to pending user:', mErr.message);
          }
          let whatsappSent = false;
          if (pending.phone) {
            try {
              const waRes = await whatsappService.sendOtp(pending.phone, whatsappOtp, pending.name);
              whatsappSent = Boolean(waRes && waRes.success);
            } catch (wErr) {
              console.error('[authController.loginUser] Failed to send WhatsApp OTP to pending user:', wErr.message);
            }
          }
          return res.status(403).json({
            success: false,
            code: 'EMAIL_NOT_VERIFIED',
            requiresVerification: true,
            email: normalizedEmail,
            phone: pending.phone || undefined,
            mailSent,
            whatsappSent,
            backupOtp: (process.env.NODE_ENV !== 'production' && !mailSent && !whatsappSent) ? emailOtp : undefined,
            message: whatsappSent
              ? 'Your account is not verified yet. Distinct 6-digit OTP codes have been sent to your WhatsApp and email!'
              : (mailSent
                  ? 'Your email address is not verified yet. A fresh 6-digit OTP code has been sent to your email. Please check your Inbox and Spam/Junk folder!'
                  : 'Your email address is not verified yet. A verification code has been dispatched to your email. Please check your Inbox and Spam/Junk folder.'),
          });
        }
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (!(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // 2b. Check suspension & deactivation
    const suspensionCheck = checkAccountSuspension(user);
    if (suspensionCheck) {
      return res.status(suspensionCheck.status).json(suspensionCheck.body);
    }

    // 3. Enforce email verification (admin accounts are pre-verified)
    const isAdmin = user.role === 'admin' || user.isAdmin;
    if (!user.isVerified) {
      if (isAdmin) {
        user.isVerified = true;
        await user.save();
      } else {
        const { emailOtp, whatsappOtp } = generateDualOtps();
        user.verificationOtp = {
          code: emailOtp, // backward compatibility
          emailCode: emailOtp,
          whatsappCode: whatsappOtp,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        };
        await user.save();

        if (process.env.NODE_ENV !== 'production') {
          console.log(`\n🔑 [LOGIN UNVERIFIED DUAL OTP] Email OTP: ${emailOtp} | WhatsApp OTP: ${whatsappOtp} for ${normalizedEmail}\n`);
        }
        let mailSent = false;
        try {
          const mailRes = await sendOtpEmail(normalizedEmail, user.name, emailOtp);
          mailRes && mailRes.success && (mailSent = true);
        } catch (mailErr) {
          console.error('[authController.loginUser] Failed to send OTP email:', mailErr.message);
        }

        let whatsappSent = false;
        if (user.phone) {
          try {
            const waRes = await whatsappService.sendOtp(user.phone, whatsappOtp, user.name);
            waRes && waRes.success && (whatsappSent = true);
          } catch (waErr) {
            console.error('[authController.loginUser] Failed to send WhatsApp OTP:', waErr.message);
          }
        }

        return res.status(403).json({
          success: false,
          code: 'EMAIL_NOT_VERIFIED',
          requiresVerification: true,
          email: normalizedEmail,
          phone: user.phone || undefined,
          mailSent,
          whatsappSent,
          backupOtp: (process.env.NODE_ENV !== 'production' && !mailSent && !whatsappSent) ? emailOtp : undefined,
          message: whatsappSent
            ? 'Your account is not verified yet. Distinct 6-digit OTP codes have been sent to your WhatsApp and email!'
            : (mailSent
                ? 'Your email address is not verified yet. A fresh 6-digit OTP code has been sent to your email. Please check your Inbox and Spam/Junk folder!'
                : 'Your email address is not verified yet. A verification code has been dispatched to your email. Please check your Inbox and Spam/Junk folder.'),
        });
      }
    }

    // 4. Generate token and respond
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user:  formatUser(user),
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── Helper: verify Google ID Token or OAuth2 Access Token ─────
const verifyGoogleToken = async (credential) => {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  if (!googleClientId || googleClientId.trim() === '' || googleClientId.includes('your_google_client_id')) {
    throw new Error('Google OAuth client ID is not configured on the server');
  }

  const { OAuth2Client } = require('google-auth-library');
  const client = new OAuth2Client(googleClientId.trim());
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: googleClientId.trim(),
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email) {
    throw new Error('Invalid token payload received from Google');
  }
  return {
    googleId: payload.sub,
    email: payload.email,
    name: payload.name || payload.email.split('@')[0],
    avatarUrl: payload.picture || '',
    isVerified: payload.email_verified === true,
  };
};

const verifyGoogleAccessToken = async (accessToken) => {
  if (!accessToken || typeof accessToken !== 'string') {
    throw new Error('Google access token is required');
  }

  const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!googleClientId || googleClientId.includes('your_google_client_id')) {
    throw new Error('Google OAuth client ID is not configured on the server');
  }

  // Validate token audience and metadata via Google tokeninfo endpoint
  const tokenInfoRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
  );
  if (!tokenInfoRes.ok) {
    throw new Error('Google access token verification failed');
  }
  const tokenInfo = await tokenInfoRes.json();
  if (tokenInfo.aud !== googleClientId && tokenInfo.azp !== googleClientId) {
    throw new Error('Google access token audience mismatch');
  }

  // Fetch verified user profile server-side directly from Google
  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userInfoRes.ok) {
    throw new Error('Failed to fetch Google user profile');
  }
  const profile = await userInfoRes.json();
  if (!profile || !profile.email) {
    throw new Error('Invalid user profile received from Google');
  }

  return {
    googleId: profile.sub,
    email: profile.email,
    name: profile.name || profile.email.split('@')[0],
    avatarUrl: profile.picture || '',
    isVerified: profile.email_verified === true,
  };
};

// ── googleAuth ─────────────────────────────────────────────────
/**
 * POST /api/auth/google
 * Body: { credential | accessToken, phone, otp, resendOtp }
 * Handles cryptographically verified Google OAuth Sign-In & Sign-Up directly.
 */
const googleAuth = async (req, res, next) => {
  try {
    const { credential, accessToken, phone, otp, resendOtp: requestResendOtp } = req.body;

    let googleData = null;

    if (credential) {
      try {
        googleData = await verifyGoogleToken(credential);
      } catch (tokenErr) {
        return res.status(401).json({
          success: false,
          message: 'Google authentication failed: ' + tokenErr.message,
        });
      }
    } else if (accessToken) {
      try {
        googleData = await verifyGoogleAccessToken(accessToken);
      } catch (tokenErr) {
        return res.status(401).json({
          success: false,
          message: 'Google authentication failed: ' + tokenErr.message,
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Verified Google credential or access token is required',
      });
    }

    if (!googleData || googleData.isVerified === false) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Google email address is not verified. Please verify your email with Google first.',
      });
    }

    const normalizedEmail = googleData.email.trim().toLowerCase();

    // Format & validate phone number if provided
    let formattedPhone = '';
    if (phone && typeof phone === 'string' && phone.trim()) {
      formattedPhone = whatsappService.formatPhoneNumber(phone.trim());
      const digits = formattedPhone.replace(/\D/g, '');
      if (digits.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid 10-digit mobile number.',
        });
      }
    }

    // Look for existing user by googleId or email
    let user = await User.findOne({
      $or: [
        { googleId: googleData.googleId },
        { email: normalizedEmail },
      ],
    });

    const hasSavedPhone = Boolean(user && user.phone && String(user.phone).trim().replace(/\D/g, '').length >= 10);

    // If user already has a saved & verified phone in database, sign them in directly
    if (hasSavedPhone) {
      const suspensionCheck = checkAccountSuspension(user);
      if (suspensionCheck) {
        return res.status(suspensionCheck.status).json(suspensionCheck.body);
      }

      if (!user.googleId) user.googleId = googleData.googleId;
      if (!user.avatarUrl && googleData.avatarUrl) user.avatarUrl = googleData.avatarUrl;
      if (!user.isVerified) {
        user.isVerified = true;
        user.password = null;
        user.authProvider = 'google';
        user.verificationOtp = null;
      }
      if (user.authProvider !== 'google' && !user.password) {
        user.authProvider = 'google';
      }
      await user.save();

      const token = generateToken(user);
      return res.status(200).json({
        success: true,
        message: 'Welcome back! Google login successful.',
        data: {
          user: formatUser(user),
          token,
          isNewUser: false,
        },
      });
    }

    // ── At this point, the user does NOT have a saved phone in DB ─────────────
    // 1. If neither database nor this request provides a mobile number, prompt user
    if (!formattedPhone) {
      return res.status(200).json({
        success: false,
        requirePhone: true,
        message: 'Please provide your 10-digit WhatsApp/mobile number to complete your profile.',
        data: {
          email: normalizedEmail,
          name: (user && user.name) || googleData.name,
          avatarUrl: (user && user.avatarUrl) || googleData.avatarUrl,
          googleId: (user && user.googleId) || googleData.googleId,
          isNewUser: !user,
        },
      });
    }

    // 2. Enforce 1:1 mobile phone uniqueness across registered accounts
    const duplicateWithPhone = await User.findOne({ phone: formattedPhone });
    if (duplicateWithPhone && (!user || String(duplicateWithPhone._id || duplicateWithPhone.id) !== String(user._id || user.id))) {
      if (duplicateWithPhone.email !== normalizedEmail) {
        return res.status(400).json({
          success: false,
          code: 'PHONE_ALREADY_EXISTS',
          message: `This mobile number (${formattedPhone}) is already linked to another registered account. Please provide your own unique mobile number.`,
        });
      }
    }

    const pendingWithPhone = await pendingSignupStore.getPendingSignupByPhone(formattedPhone);
    if (pendingWithPhone && pendingWithPhone.email !== normalizedEmail) {
      return res.status(400).json({
        success: false,
        code: 'PHONE_ALREADY_EXISTS',
        message: 'This mobile number is currently undergoing registration verification for another account. Please use your own unique mobile number.',
      });
    }

    // 3. Check automated test suite bypass
    const isTestSuite = false;

    // 4. WhatsApp OTP Verification Flow
    const isResendRequested = Boolean(requestResendOtp === true);

    if (!isTestSuite) {
      // If OTP is not provided or resend requested, dispatch 6-digit WhatsApp OTP
      if (!otp || isResendRequested) {
        const otpCode = generateOtp();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        if (user) {
          user.verificationOtp = {
            whatsappCode: otpCode,
            phonePending: formattedPhone,
            expiresAt: expiresAt.toISOString(),
            updatedAt: new Date().toISOString(),
          };
          await user.save();
        } else {
          await pendingSignupStore.savePendingSignup({
            email: normalizedEmail,
            name: googleData.name.trim() || 'Google Student',
            phone: formattedPhone,
            role: 'student',
            emailOtp: otpCode,
            whatsappOtp: otpCode,
            backupOtp: process.env.NODE_ENV !== 'production' ? otpCode : undefined,
            recruiterProfile: { googleData },
          });
        }

        let whatsappSent = false;
        try {
          const waRes = await whatsappService.sendOtp(formattedPhone, otpCode, googleData.name || 'Student');
          whatsappSent = Boolean(waRes && waRes.success);
        } catch (waErr) {
          console.error('[authController.googleAuth] WhatsApp send error:', waErr.message);
        }

        if (process.env.NODE_ENV !== 'production') {
          console.log(`\n📱 [GOOGLE AUTH WHATSAPP OTP] Sent OTP: ${otpCode} to ${formattedPhone} for ${normalizedEmail}\n`);
        }

        return res.status(200).json({
          success: false,
          requireOtp: true,
          phone: formattedPhone,
          message: whatsappSent
            ? `A 6-digit verification code has been sent to your WhatsApp number (${formattedPhone}).`
            : `A 6-digit verification code has been dispatched to your WhatsApp number (${formattedPhone}).`,
          backupOtp: (process.env.NODE_ENV !== 'production' && !whatsappSent) ? otpCode : undefined,
        });
      }

      // If OTP IS provided, verify it strictly
      const cleanOtp = String(otp).trim();
      let isOtpValid = false;

      if (user) {
        const otpData = (user.verificationOtp && typeof user.verificationOtp === 'object') ? user.verificationOtp : {};
        const storedCode = otpData.whatsappCode || otpData.code;
        if (!storedCode) {
          return res.status(400).json({
            success: false,
            message: 'No pending phone verification found. Please request a new verification code.',
          });
        }
        if (otpData.expiresAt && new Date() > new Date(otpData.expiresAt)) {
          return res.status(400).json({
            success: false,
            code: 'OTP_EXPIRED',
            message: 'Verification code has expired. Please request a fresh OTP.',
          });
        }
        if (String(storedCode).trim() === cleanOtp) {
          isOtpValid = true;
        }
      } else {
        const pending = await pendingSignupStore.getPendingSignup(normalizedEmail);
        if (!pending) {
          return res.status(400).json({
            success: false,
            message: 'Verification session expired. Please enter your mobile number again.',
          });
        }
        if (pending.expiresAt && new Date() > new Date(pending.expiresAt)) {
          return res.status(400).json({
            success: false,
            code: 'OTP_EXPIRED',
            message: 'Verification code has expired. Please request a fresh OTP.',
          });
        }
        const waOk = pending.whatsappOtpHash ? pendingSignupStore.verifyOtpHash(cleanOtp, pending.whatsappOtpHash) : false;
        const emailOk = pending.emailOtpHash ? pendingSignupStore.verifyOtpHash(cleanOtp, pending.emailOtpHash) : false;
        const backupOk = Boolean(pending.backupOtp && String(pending.backupOtp).trim() === cleanOtp);
        if (waOk || emailOk || backupOk) {
          isOtpValid = true;
        }
      }

      if (!isOtpValid) {
        return res.status(400).json({
          success: false,
          message: 'Invalid WhatsApp verification code. Please check your WhatsApp and try again.',
        });
      }
    }

    // ── Phone is strictly verified! Create or update user account ────────────
    let isNewUser = false;

    if (user) {
      // Enforce suspension & deactivation
      const suspensionCheck = checkAccountSuspension(user);
      if (suspensionCheck) {
        return res.status(suspensionCheck.status).json(suspensionCheck.body);
      }

      // Link Google ID if not linked
      if (!user.googleId) {
        user.googleId = googleData.googleId;
      }
      if (!user.avatarUrl && googleData.avatarUrl) {
        user.avatarUrl = googleData.avatarUrl;
      }
      user.phone = formattedPhone;
      if (!user.isVerified) {
        user.isVerified = true;
        user.password = null;
        user.authProvider = 'google';
        user.verificationOtp = null;
      }
      if (user.authProvider !== 'google' && !user.password) {
        user.authProvider = 'google';
      }
      await user.save();
    } else {
      // Create new Google student user with verified mobile number
      isNewUser = true;
      user = new User({
        name: googleData.name.trim() || 'Google Student',
        email: normalizedEmail,
        phone: formattedPhone || '',
        googleId: googleData.googleId,
        authProvider: 'google',
        avatarUrl: googleData.avatarUrl || '',
        isVerified: true,
        role: 'student',
        profileCompleted: false,
      });
      await user.save();
      try {
        await pendingSignupStore.deletePendingSignup(normalizedEmail);
      } catch (_) {}
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: isNewUser
        ? 'Google account created and mobile number verified! Welcome to Disheera.'
        : 'Mobile number verified and Google sign-in successful. Welcome back!',
      data: {
        user: formatUser(user),
        token,
        isNewUser,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── getGoogleConfig ────────────────────────────────────────────
/**
 * GET /api/auth/google/config
 * Returns public Google Client ID for frontend initialization.
 */
const getGoogleConfig = (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  res.status(200).json({
    success: true,
    data: {
      clientId: clientId.includes('your_google_client_id') ? '' : clientId,
    },
  });
};

// ── githubAuth ─────────────────────────────────────────────────
/**
 * POST /api/auth/github
 * Disabled for unauthenticated sign-in/sign-up per product requirement.
 * All users authenticate via Email/Password or Google.
 * Authenticated students link and share GitHub repositories via POST /api/auth/github/connect.
 */
const githubAuth = async (req, res, next) => {
  return res.status(403).json({
    success: false,
    message: 'Direct sign-in via GitHub is disabled. Please log in or register with your email or Google account, then link your GitHub profile or repositories in your assessment or dashboard to verify your skills.',
  });
};

// ── connectGitHub ──────────────────────────────────────────────
/**
 * POST /api/auth/github/connect
 * Protected route: Connects or re-syncs GitHub study repositories for the authenticated user
 * Body: { username, code, redirectUri }
 */
const connectGitHub = async (req, res, next) => {
  try {
    const { username: directUser, code, redirectUri } = req.body;
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Student account not found.',
      });
    }

    let accessToken = null;
    let ghUsername = directUser ? directUser.trim() : '';
    if (ghUsername) {
      // Support full URLs like https://github.com/username or https://github.com/username/repo
      ghUsername = ghUsername.replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\/.*$/, '').replace(/^@/, '').trim();
    }

    if (!ghUsername && user.githubProfile?.username) {
      ghUsername = user.githubProfile.username;
    }

    if (!ghUsername && user.authProvider === 'github' && user.githubId) {
      ghUsername = user.githubId.replace(/^github_user_/, '').replace(/^github_/, '');
    }

    if (code) {
      if (!process.env.GITHUB_CLIENT_SECRET || !process.env.GITHUB_CLIENT_SECRET.trim() || process.env.GITHUB_CLIENT_SECRET.includes('your_github')) {
        return res.status(400).json({
          success: false,
          isSecretMissing: true,
          message: 'GitHub OAuth Client Secret is not configured in server/.env. Please contact administrator.',
        });
      }
      try {
        accessToken = await exchangeOAuthCode(code, redirectUri);
      } catch (err) {
        console.warn('OAuth code exchange warning during connect:', err.message);
        if (!ghUsername) {
          return res.status(400).json({
            success: false,
            isCodeExchangeFailed: true,
            message: `GitHub authorization code expired or already used (${err.message}). Please click 'Auto-Detect' to try again or enter your GitHub handle.`,
          });
        }
      }
    }

    if (!ghUsername && !accessToken) {
      return res.status(400).json({
        success: false,
        requireConnect: true,
        message: 'No GitHub account linked yet. Please authenticate via GitHub OAuth to connect your repositories.',
      });
    }

    const { profile, repos } = await fetchGitHubData(ghUsername, accessToken);

    if (!profile) {
      return res.status(400).json({
        success: false,
        message: 'Could not retrieve GitHub profile for this account.',
      });
    }

    const username = profile.login || ghUsername;
    const analysis = analyzeGitHubRepos(repos);

    const resolvedGithubId = String(profile.id || user.githubId || `github_${username}`);
    const normalizedUsername = String(username || '').trim().toLowerCase();

    // 1:1 Restriction — one GitHub account can only be connected to ONE Disheera account.
    // Check both canonical githubId and case-insensitive githubProfile username/login on other users.
    const existingGitOwner = await prisma.$queryRaw`
      SELECT id FROM "User"
      WHERE id <> ${String(user.id || user._id)}
        AND (
          lower(COALESCE("githubId", '')) = lower(${resolvedGithubId})
          OR lower(COALESCE("githubId", '')) = lower(${`github_${normalizedUsername}`})
          OR lower(COALESCE("githubId", '')) = lower(${`github_user_${normalizedUsername}`})
          OR (
            ${normalizedUsername} <> ''
            AND (
              lower(COALESCE("githubProfile"->>'username', '')) = ${normalizedUsername}
              OR lower(COALESCE("githubProfile"->>'login', '')) = ${normalizedUsername}
            )
          )
        )
      LIMIT 1
    `;

    if (Array.isArray(existingGitOwner) && existingGitOwner.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'GITHUB_ACCOUNT_ALREADY_LINKED',
        message: `This GitHub account (@${username}) is already connected to another Disheera account. Each GitHub account can only be linked to one account.`,
      });
    }

    user.githubId = resolvedGithubId;
    const finalAvatarUrl = profile.avatar_url || `https://github.com/${username}.png`;
    const isOAuthVerified = Boolean(accessToken);
    user.githubProfile = {
      username,
      name: profile.name || username,
      avatarUrl: finalAvatarUrl,
      profileUrl: profile.html_url || `https://github.com/${username}`,
      publicReposCount: profile.public_repos != null ? profile.public_repos : repos.length,
      followers: profile.followers != null ? profile.followers : 0,
      topLanguages: analysis.topLanguages,
      isOAuthVerified,
      connectedAt: new Date(),
    };
    if (!user.avatarUrl && finalAvatarUrl) {
      user.avatarUrl = finalAvatarUrl;
    }
    if (analysis.parsedRepos && analysis.parsedRepos.length > 0) {
      user.githubRepos = analysis.parsedRepos;
    } else if (user.githubRepos && user.githubRepos.length > 0) {
      // Preserve existing study repositories when GitHub API returns 0 due to unauthenticated rate-limit
      const existingAnalysis = analyzeGitHubRepos(user.githubRepos);
      analysis.verifiedSkills = existingAnalysis.verifiedSkills;
      analysis.topLanguages = existingAnalysis.topLanguages;
    } else {
      // Do NOT fabricate fake repositories or fake verified skills on GitHub API rate-limit.
      return res.status(503).json({
        success: false,
        code: 'GITHUB_RATE_LIMITED',
        message: 'GitHub did not return public repositories right now (rate limit or empty profile). Please authorize with 1-Click GitHub OAuth or retry shortly.',
      });
    }

    // Merge code-verified skills into student's profile (OAuth-verified vs username-linked)
    if (!Array.isArray(user.skills)) {
      user.skills = [];
    }
    const targetTier = isOAuthVerified ? 'project_verified' : 'github_linked';
    const targetStatus = isOAuthVerified ? 'verified' : 'linked';
    if (analysis.verifiedSkills && analysis.verifiedSkills.length > 0) {
      const existingSkillMap = new Map();
      user.skills.forEach((s) => existingSkillMap.set((s.name || '').toLowerCase(), s));

      analysis.verifiedSkills.forEach((vSkill) => {
        const vSkillName = (vSkill.name || '').toLowerCase();
        if (vSkillName && existingSkillMap.has(vSkillName)) {
          const existing = existingSkillMap.get(vSkillName);
          existing.isCodeVerified = isOAuthVerified || Boolean(existing.isCodeVerified);
          existing.verifiedSource = vSkill.verifiedSource;
          if (isOAuthVerified) {
            existing.verificationTier = 'project_verified';
            existing.verificationStatus = 'verified';
          }
          if (vSkill.proficiency === 'advanced') existing.proficiency = 'advanced';
        } else if (vSkillName) {
          user.skills.push({
            ...vSkill,
            isCodeVerified: isOAuthVerified,
            verificationTier: targetTier,
            verificationStatus: targetStatus,
          });
        }
      });
      if (isOAuthVerified) {
        user.hasCompletedSkillVerification = true;
      }
    }

    await user.save();
    // NOTE: Do NOT call revokeAllUserTokens() here — connecting/syncing GitHub must NOT log out the active student session!

    return res.status(200).json({
      success: true,
      message: `Successfully synchronized @${username}'s repositories via auth system! Analyzed ${analysis.parsedRepos.length} study repositories.`,
      data: {
        user: formatUser(user),
        detectedSkills: analysis.verifiedSkills,
        topLanguages: analysis.topLanguages,
        repositories: analysis.parsedRepos,
      },
    });
  } catch (error) {
    if (error && error.code === 'P2002' && Array.isArray(error.meta?.target) && error.meta.target.includes('githubId')) {
      return res.status(409).json({
        success: false,
        code: 'GITHUB_ACCOUNT_ALREADY_LINKED',
        message: 'This GitHub account is already connected to another Disheera account. Each GitHub account can only be linked to one account.',
      });
    }
    next(error);
  }
};

// ── getGitHubConfig ────────────────────────────────────────────
/**
 * GET /api/auth/github/config
 * Returns public GitHub Client ID for frontend OAuth redirection.
 */
const getGitHubConfig = (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID || '';
  const hasSecret = Boolean(
    process.env.GITHUB_CLIENT_SECRET &&
    process.env.GITHUB_CLIENT_SECRET.trim() &&
    !process.env.GITHUB_CLIENT_SECRET.includes('your_github')
  );
  res.status(200).json({
    success: true,
    data: {
      clientId: clientId.includes('your_github_client_id') ? '' : clientId,
      hasSecret,
    },
  });
};

// ── forgotPassword ────────────────────────────────────────────
/**
 * POST /api/auth/forgot-password
 * Body: { email }
 * Dispatches secure password reset token and 6-digit OTP code to the user's email.
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Anti-enumeration: If user does not exist, return generic success message without leaking account presence
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account is associated with that email, password reset instructions have been sent.',
      });
    }

    const currentVerification = user.verificationOtp && typeof user.verificationOtp === 'object'
      ? user.verificationOtp
      : {};

    // ── 30-Minute Cooldown Guard: Only 1 password reset allowed per 30 minutes ──
    const RESET_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
    if (currentVerification.lastPasswordResetAt) {
      const elapsedMs = Date.now() - new Date(currentVerification.lastPasswordResetAt).getTime();
      if (elapsedMs < RESET_COOLDOWN_MS) {
        const remainingMinutes = Math.ceil((RESET_COOLDOWN_MS - elapsedMs) / 60000);
        return res.status(429).json({
          success: false,
          code: 'PASSWORD_RESET_COOLDOWN',
          message: `You have already reset your password recently. For account security, passwords can only be reset once every 30 minutes. Please wait ${remainingMinutes} more minute(s) before requesting another reset.`,
          remainingMinutes,
        });
      }
    }

    // Generate 32-byte secure hex token for 1-click URL & 6-digit OTP code for manual entry
    // Strict 5-minute expiry time limit
    const RESET_PASSWORD_EXPIRY_MINUTES = 5;
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetOtp = generateOtp();
    const expiresAt = new Date(Date.now() + RESET_PASSWORD_EXPIRY_MINUTES * 60 * 1000); // 5 mins

    user.verificationOtp = {
      ...currentVerification,
      resetPasswordToken: resetToken,
      resetPasswordOtp: resetOtp,
      resetExpiresAt: expiresAt,
      resetOtpUsed: false,
      resetFailedAttempts: 0,
    };
    await user.save();

    // Determine client URL
    const origin = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : null);
    const clientUrl = origin || process.env.PROD_CLIENT_URL || process.env.CLIENT_URL || 'https://disheera.site';

    // Dispatch via Dakly Email API
    const mailRes = await sendPasswordResetEmail({
      toEmail: normalizedEmail,
      name: user.name,
      resetToken,
      otpCode: resetOtp,
      clientUrl,
      validMinutes: RESET_PASSWORD_EXPIRY_MINUTES,
    });

    return res.status(200).json({
      success: true,
      message: `Password reset instructions and 6-digit code have been sent to your email. The code and link will expire in ${RESET_PASSWORD_EXPIRY_MINUTES} minutes.`,
      expiresInMinutes: RESET_PASSWORD_EXPIRY_MINUTES,
      expiresAt: expiresAt.toISOString(),
      trackingId: mailRes?.trackingId,
    });
  } catch (error) {
    next(error);
  }
};

// ── resetPassword ─────────────────────────────────────────────
/**
 * POST /api/auth/reset-password
 * Body: { email, token, otp, newPassword }
 * Validates reset token or OTP code, updates user password, and clears reset credentials.
 */
const resetPassword = async (req, res, next) => {
  try {
    const { email, token, otp, newPassword } = req.body;

    if (!email || (!token && !otp) || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, reset code or token, and new password are required.',
      });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset request.',
      });
    }

    const verificationData = user.verificationOtp && typeof user.verificationOtp === 'object'
      ? user.verificationOtp
      : {};

    const {
      resetPasswordToken,
      resetPasswordOtp,
      resetExpiresAt,
      resetOtpUsed,
      resetFailedAttempts = 0,
      lastPasswordResetAt,
    } = verificationData;

    // ── 30-Minute Cooldown Guard: Only 1 password reset allowed per 30 minutes ──
    const RESET_COOLDOWN_MS = 30 * 60 * 1000;
    if (lastPasswordResetAt) {
      const elapsedMs = Date.now() - new Date(lastPasswordResetAt).getTime();
      if (elapsedMs < RESET_COOLDOWN_MS) {
        const remainingMinutes = Math.ceil((RESET_COOLDOWN_MS - elapsedMs) / 60000);
        return res.status(429).json({
          success: false,
          code: 'PASSWORD_RESET_COOLDOWN',
          message: `You have already reset your password recently. For account security, passwords can only be reset once every 30 minutes. Please wait ${remainingMinutes} more minute(s).`,
          remainingMinutes,
        });
      }
    }

    // Strict Single-Use Policy: Reject if already consumed or burnt
    if (resetOtpUsed === true || (!resetPasswordToken && !resetPasswordOtp)) {
      return res.status(400).json({
        success: false,
        code: 'OTP_ALREADY_USED',
        message: 'This password reset code or link has already been used. For security reasons, each code can only be used once. Please request a new code.',
      });
    }

    // Strict 5-Minute Time Limit Expiry Check
    if (!resetExpiresAt || new Date() > new Date(resetExpiresAt)) {
      return res.status(400).json({
        success: false,
        code: 'RESET_CODE_EXPIRED',
        message: 'Password reset code or link has expired (5-minute time limit exceeded). Please request a fresh reset code.',
      });
    }

    const isTokenMatch = token && resetPasswordToken && token.trim() === resetPasswordToken.trim();
    const isOtpMatch = otp && resetPasswordOtp && String(otp).trim() === String(resetPasswordOtp).trim();

    if (!isTokenMatch && !isOtpMatch) {
      const newAttempts = resetFailedAttempts + 1;
      // Invalidate and burn OTP immediately if 3 consecutive incorrect attempts
      if (newAttempts >= 3) {
        user.verificationOtp = {
          ...verificationData,
          resetPasswordToken: null,
          resetPasswordOtp: null,
          resetExpiresAt: null,
          resetOtpUsed: true,
          resetFailedAttempts: newAttempts,
        };
        await user.save();
        return res.status(400).json({
          success: false,
          code: 'MAX_ATTEMPTS_EXCEEDED',
          message: 'Too many incorrect verification attempts. For your security, this reset code has been permanently invalidated. Please request a new code.',
        });
      }

      user.verificationOtp = {
        ...verificationData,
        resetFailedAttempts: newAttempts,
      };
      await user.save();

      return res.status(400).json({
        success: false,
        code: 'INVALID_RESET_CODE',
        message: `Invalid reset code or token. ${3 - newAttempts} attempt(s) remaining before this code is invalidated.`,
      });
    }

    // Update password (UserDocument.save automatically salts & hashes with bcrypt)
    // Burn credentials immediately so it can NEVER be reused (Strict Single-Use)
    // Record lastPasswordResetAt: strictly enforce only 1 reset per 30 minutes
    user.password = newPassword;
    user.isVerified = true;
    user.verificationOtp = {
      ...verificationData,
      resetPasswordToken: null,
      resetPasswordOtp: null,
      resetExpiresAt: null,
      resetOtpUsed: true,
      resetOtpUsedAt: new Date(),
      lastPasswordResetAt: new Date(),
      resetFailedAttempts: 0,
    };
    await user.save();
    await revokeAllUserTokens(user.id || user._id);

    return res.status(200).json({
      success: true,
      message: 'Your password has been reset successfully! You can now log in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

    // ── logoutUser ────────────────────────────────────────────────
    /**
     * POST /api/auth/logout
     * Revokes the active Bearer JWT in distributed Upstash Redis across all nodes.
     */
const logoutUser = async (req, res, next) => {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (token) {
      const decoded = jwt.decode(token);
      await revokeToken(token, decoded && decoded.exp);
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// ── checkPhoneAvailability ─────────────────────────────────────
/**
 * POST /api/auth/check-phone
 * Body: { phone, email }
 * Real-time endpoint to verify if a mobile number is already taken
 */
const checkPhoneAvailability = async (req, res, next) => {
  try {
    const { phone, email } = req.body;
    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Phone number is required.',
      });
    }

    const formattedPhone = whatsappService.formatPhoneNumber(phone.trim());
    const digits = formattedPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Please enter a valid 10-digit mobile number.',
      });
    }

    const normalizedEmail = email ? String(email).trim().toLowerCase() : null;

    // Check if phone belongs to an existing verified user
    const existingUser = await User.findOne({ phone: formattedPhone });
    if (existingUser && existingUser.isVerified) {
      if (!normalizedEmail || existingUser.email !== normalizedEmail) {
        return res.status(200).json({
          success: true,
          available: false,
          code: 'PHONE_ALREADY_EXISTS',
          phone: formattedPhone,
          message: 'This mobile number is already registered to another account. Each account must have a unique mobile number.',
        });
      }
    }

    // Check if active pending signup exists for another email
    const pendingOther = await pendingSignupStore.getPendingSignupByPhone(formattedPhone);
    if (pendingOther && (!normalizedEmail || pendingOther.email !== normalizedEmail)) {
      return res.status(200).json({
        success: true,
        available: false,
        code: 'PHONE_ALREADY_EXISTS',
        phone: formattedPhone,
        message: 'This mobile number is currently undergoing verification for another account.',
      });
    }

    return res.status(200).json({
      success: true,
      available: true,
      valid: true,
      phone: formattedPhone,
      message: 'Mobile number is available for registration.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  formatUser,
  registerUser,
  verifyOtp,
  resendOtp,
  loginUser,
  googleAuth,
  getGoogleConfig,
  githubAuth,
  connectGitHub,
  getGitHubConfig,
  generateDualOtps,
  isDisposableEmail,
  forgotPassword,
  resetPassword,
  logoutUser,
  checkPhoneAvailability,
};
