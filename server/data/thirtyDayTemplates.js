/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * data/thirtyDayTemplates.js
 * Canonical 30-Day IIT-Caliber Career Templates across all 26 tracks.
 */

const roadmapTemplates = require('./roadmapTemplates');
const { ALIAS_SLUGS, STAGE_META, getStageForDay, buildAllThirtyDayTemplates } = require('./curricula/thirtyDayBuilder');

const thirtyDayTemplates = buildAllThirtyDayTemplates(roadmapTemplates);

function getCanonicalThirtyDaySlugs() {
  return Object.keys(thirtyDayTemplates).filter((s) => !ALIAS_SLUGS.has(s));
}

function getThirtyDayTemplate(slug) {
  if (!slug) return null;
  const key = String(slug).toLowerCase().trim();
  return thirtyDayTemplates[key] || null;
}

module.exports = {
  thirtyDayTemplates,
  ALIAS_SLUGS,
  STAGE_META,
  getStageForDay,
  getCanonicalThirtyDaySlugs,
  getThirtyDayTemplate,
};
