/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * tests/verify_30day_curricula.js
 * Verifies every canonical career compiles to exactly 30 unique, IIT-caliber progressive days.
 */

const assert = require('assert');
const {
  getCanonicalThirtyDaySlugs,
  getThirtyDayTemplate,
} = require('../server/data/thirtyDayTemplates');

const slugs = getCanonicalThirtyDaySlugs();
assert.strictEqual(slugs.length, 26, `Expected 26 canonical careers, got ${slugs.length}`);

let totalDays = 0;
for (const slug of slugs) {
  const track = getThirtyDayTemplate(slug);
  assert(track, `Missing 30-day track for ${slug}`);
  assert.strictEqual(track.durationDays, 30, `${slug}: expected durationDays=30`);
  assert.strictEqual(track.days.length, 30, `${slug}: expected 30 days, got ${track.days.length}`);

  const seenTitles = new Set();
  for (let i = 0; i < 30; i++) {
    const day = track.days[i];
    const expectedDay = i + 1;
    assert.strictEqual(day.dayNumber, expectedDay, `${slug}: expected dayNumber=${expectedDay}, got ${day.dayNumber}`);
    assert.strictEqual(day.weekNumber, Math.ceil(expectedDay / 7), `${slug} day ${expectedDay}: wrong weekNumber`);
    assert(day.title && day.title.trim().length >= 8, `${slug} day ${expectedDay}: weak/empty title`);
    assert(!seenTitles.has(day.title.toLowerCase()), `${slug} day ${expectedDay}: duplicate title "${day.title}"`);
    seenTitles.add(day.title.toLowerCase());
    assert(day.learningObjective && day.learningObjective.length >= 20, `${slug} day ${expectedDay}: missing learningObjective`);
    assert(day.description && day.description.length >= 30, `${slug} day ${expectedDay}: missing description`);
    assert(day.resource && day.resource.url && /^https?:\/\//.test(day.resource.url), `${slug} day ${expectedDay}: invalid resource URL`);
    assert(day.resource.videoQuery && day.resource.videoQuery.length >= 8, `${slug} day ${expectedDay}: missing videoQuery`);

    const expectedStage =
      expectedDay <= 7 ? 'foundation'
        : expectedDay <= 16 ? 'core'
          : expectedDay <= 24 ? 'advanced'
            : 'capstone';
    assert.strictEqual(day.stageTag, expectedStage, `${slug} day ${expectedDay}: expected stage=${expectedStage}, got ${day.stageTag}`);
    totalDays++;
  }
}

console.log(`✅ 30-DAY CURRICULA VERIFIED: ${slugs.length} canonical careers, ${totalDays} unique daily lessons (4 progressive stages), 0 errors.`);
