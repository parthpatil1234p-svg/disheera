/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * tests/itcl_gate_test.js — Offline verification for ITCL Coding-Basics Gate
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  isCodingTrackSlug,
  isItclExemptUser,
  buildItclCacheKey,
  ITCL_WEEKS,
  ITCL_QUESTION_BANK,
  ITCL_PASS_PERCENT,
} = require('../server/data/itclCurriculum');
const { getItclState } = require('../server/controllers/itclController');

// 1. Track gating allowlist
assert.strictEqual(isCodingTrackSlug('front-end-developer'), true);
assert.strictEqual(isCodingTrackSlug('full-stack-developer'), true);
assert.strictEqual(isCodingTrackSlug('backend-engineer'), true);
assert.strictEqual(isCodingTrackSlug('data-scientist'), true);
assert.strictEqual(isCodingTrackSlug('ai-ml-engineer'), true);
assert.strictEqual(isCodingTrackSlug('ui-ux-designer'), false);
assert.strictEqual(isCodingTrackSlug('data-analyst'), false);
assert.strictEqual(isCodingTrackSlug('performance-marketer'), false);
assert.strictEqual(isCodingTrackSlug('technical-product-manager'), false);

// 2. Exempt accounts
assert.strictEqual(isItclExemptUser({ role: 'admin', email: 'a@b.com' }), true);
assert.strictEqual(isItclExemptUser({ role: 'recruiter', email: 'r@b.com' }), true);
assert.strictEqual(isItclExemptUser({ role: 'tpo', email: 't@b.com' }), true);
assert.strictEqual(isItclExemptUser({ role: 'student', email: 'tester@disheera.site' }), true);
assert.strictEqual(isItclExemptUser({ role: 'student', email: 'demouser@gmail.com' }), true);
assert.strictEqual(isItclExemptUser({ role: 'student', email: 'newstudent@college.edu' }), false);

// 3. Dedicated ITCL cache keys never collide with career-track `lesson:` keys
const keyEn = buildItclCacheKey('en', 1, ITCL_WEEKS[0].lessons[0].title);
const keyHi = buildItclCacheKey('hi', 1, ITCL_WEEKS[0].lessons[0].title);
assert(keyEn.startsWith('itcl:en:w1:'), `Unexpected EN key: ${keyEn}`);
assert(keyHi.startsWith('itcl:hi:w1:'), `Unexpected HI key: ${keyHi}`);
assert.notStrictEqual(keyEn, keyHi);

// 4. Curriculum & question bank integrity
assert.strictEqual(ITCL_WEEKS.length, 4);
assert.strictEqual(ITCL_WEEKS.reduce((n, w) => n + w.lessons.length, 0), 12);
assert.strictEqual(ITCL_QUESTION_BANK.length, 10);
assert.strictEqual(ITCL_PASS_PERCENT, 70);
for (const q of ITCL_QUESTION_BANK) {
  assert(q.id && q.topicTag && q.question && Array.isArray(q.options) && q.options.length === 4);
  assert(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
}

// 5. Cooldown & week-completion unlock logic
const futureIso = new Date(Date.now() + 3600 * 1000).toISOString();
const sLocked = getItclState({
  role: 'student',
  email: 'student@college.edu',
  profileStatus: { codingBasicsStatus: 'learning_itcl', itclRetryAfter: futureIso, itclCompletedWeeks: [1, 2] },
});
assert.strictEqual(sLocked.canRetake, false);
assert.strictEqual(sLocked.isVerified, false);

const sUnlockedByWeeks = getItclState({
  role: 'student',
  email: 'student@college.edu',
  profileStatus: { codingBasicsStatus: 'learning_itcl', itclRetryAfter: futureIso, itclCompletedWeeks: [1, 2, 3, 4] },
});
assert.strictEqual(sUnlockedByWeeks.canRetake, true);
assert.strictEqual(sUnlockedByWeeks.allWeeksDone, true);

const sVerified = getItclState({
  role: 'student',
  email: 'student@college.edu',
  profileStatus: { codingBasicsStatus: 'verified' },
});
assert.strictEqual(sVerified.isVerified, true);

// 6. Verify frontend DOM IDs exist in recommendations.html
const recHtml = fs.readFileSync(path.join(__dirname, '../client/recommendations.html'), 'utf8');
for (const id of ['recTabsBar', 'tabCareerMatches', 'tabItclBasics', 'recCareerMatchesPane', 'recItclPane', 'itclGateModal', 'itclQuizModal', 'itclQuizTimer']) {
  assert(recHtml.includes(`id="${id}"`), `Missing #${id} in recommendations.html`);
}

console.log('SUCCESS: All ITCL gate, cooldown, curriculum, cache-key, and UI DOM assertions passed!');
process.exit(0);
