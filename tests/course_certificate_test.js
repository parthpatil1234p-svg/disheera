/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * tests/course_certificate_test.js
 * Unit assertions for per-course independent Certificate service logic.
 */

const assert = require('assert');
const {
  deriveCoursePrefix,
  generateCourseCertificateId,
  computeGradeFromScore,
  computeCertificateHash,
  evaluateCourseEligibility,
} = require('../server/services/certificateService');

// 1. Prefix derivation
assert.strictEqual(deriveCoursePrefix('full-stack-developer'), 'FSD');
assert.strictEqual(deriveCoursePrefix('genai-engineer'), 'GEE');
assert.strictEqual(deriveCoursePrefix('ui-ux-designer'), 'UUD');

// 2. Unique per-course ID format & collision resistance
const idA = generateCourseCertificateId('full-stack-developer');
const idB = generateCourseCertificateId('genai-engineer');
assert.match(idA, /^DSH-FSD-\d{4}-[0-9A-F]{6}$/);
assert.match(idB, /^DSH-GEE-\d{4}-[0-9A-F]{6}$/);
assert.notStrictEqual(idA, idB, 'Two different courses must produce distinct certificate IDs');

// 3. Grade thresholds
assert.strictEqual(computeGradeFromScore(95), 'Distinction');
assert.strictEqual(computeGradeFromScore(84), 'Merit');
assert.strictEqual(computeGradeFromScore(72), 'Verified');

// 4. Deterministic SHA-256 integrity hash (tampering changes hash)
const issuedAt = new Date('2026-12-27T00:00:00.000Z');
const h1 = computeCertificateHash({ certificateId: idA, userId: 'u1', careerSlug: 'full-stack-developer', score: 92, issuedAt });
const h2 = computeCertificateHash({ certificateId: idA, userId: 'u1', careerSlug: 'full-stack-developer', score: 92, issuedAt });
const hTampered = computeCertificateHash({ certificateId: idA, userId: 'u1', careerSlug: 'genai-engineer', score: 92, issuedAt });
assert.strictEqual(h1, h2, 'Identical payload must yield identical SHA-256 hash');
assert.notStrictEqual(h1, hTampered, 'Changing careerSlug must invalidate SHA-256 hash');
assert.strictEqual(h1.length, 64);

// 5. Eligibility allows completion even when videos are Coming Soon (progress-based)
assert.strictEqual(evaluateCourseEligibility({ status: 'completed', progressPercentage: 100, totalTasks: 30, completedTasks: 30 }, { role: 'student' }).eligible, true);
assert.strictEqual(evaluateCourseEligibility({ status: 'active', progressPercentage: 60, totalTasks: 30, completedTasks: 18 }, { role: 'student' }).eligible, false);
assert.strictEqual(evaluateCourseEligibility({ status: 'active', progressPercentage: 10, totalTasks: 30, completedTasks: 3 }, { role: 'admin' }).eligible, true);

console.log('✅ COURSE CERTIFICATE SERVICE TESTS PASSED (100%)!');
