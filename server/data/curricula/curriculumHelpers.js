/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * data/curricula/curriculumHelpers.js
 * Shared structured task constructor for IIT-caliber career curricula.
 */

const createTask = (
  order,
  title,
  description,
  type,
  skillName,
  priority,
  estimatedHours,
  docTitle,
  docUrl,
  docProvider,
  extra = {}
) => ({
  order,
  title,
  description,
  type,
  skillName,
  priority,
  estimatedHours,
  resource: {
    title: docTitle,
    url: docUrl,
    provider: docProvider,
  },
  ...extra,
});

module.exports = { createTask };
