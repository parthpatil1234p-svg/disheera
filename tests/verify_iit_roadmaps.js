/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * tests/verify_iit_roadmaps.js
 * Strict deterministic audit across all 24 careers × 12 weeks × 3 IIT-caliber tasks.
 */

const assert = require('node:assert');
const careers = require('../server/data/careersData');
const roadmapTemplates = require('../server/data/roadmapTemplates');
const { generateRoadmapTasks, getWeekMetadataForCareer } = require('../server/services/roadmapService');

const errors = [];
let totalTasksChecked = 0;

for (const career of careers) {
  const tpl = roadmapTemplates[career.slug];
  if (!tpl) {
    errors.push(`Missing curated template for career: ${career.slug}`);
    continue;
  }

  if (!Array.isArray(tpl.weeks) || tpl.weeks.length !== 12) {
    errors.push(`${career.slug}: expected 12 weeks, found ${tpl.weeks?.length || 0}`);
    continue;
  }

  for (let w = 1; w <= 12; w++) {
    const wk = tpl.weeks[w - 1];
    if (wk.weekNumber !== w) {
      errors.push(`${career.slug} week index ${w - 1} has weekNumber=${wk.weekNumber}`);
    }
    if (!wk.moduleTag || !wk.weekTheme || !wk.learningObjective) {
      errors.push(`${career.slug} week ${w}: missing moduleTag, weekTheme, or learningObjective`);
    }
    if (!Array.isArray(wk.tasks) || wk.tasks.length !== 3) {
      errors.push(`${career.slug} week ${w}: expected 3 tasks, found ${wk.tasks?.length || 0}`);
      continue;
    }

    if ([4, 8, 12].includes(w) && !wk.tasks.some((t) => t.type === 'project')) {
      errors.push(`${career.slug} milestone week ${w}: missing a 'project' deliverable`);
    }

    wk.tasks.forEach((task, idx) => {
      totalTasksChecked++;
      if (task.order !== idx + 1) {
        errors.push(`${career.slug} w${w} task ${idx}: order=${task.order}, expected ${idx + 1}`);
      }
      if (!task.title || task.title.length < 10) {
        errors.push(`${career.slug} w${w} t${idx + 1}: title too short`);
      }
      if (!task.description || task.description.length < 85) {
        errors.push(`${career.slug} w${w} t${idx + 1}: description too brief (${task.description?.length || 0})`);
      }
      if (/www\.google\.com\/search\?q=|lorem\s+ipsum|\bplaceholder\b|\btodo\b/i.test(`${task.description} ${task.resource?.url || ''}`)) {
        errors.push(`${career.slug} w${w} t${idx + 1}: forbidden placeholder/search URL detected`);
      }
      if (!task.skillName) {
        errors.push(`${career.slug} w${w} t${idx + 1}: empty skillName`);
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(task.resource?.url || '');
      } catch {
        errors.push(`${career.slug} w${w} t${idx + 1}: invalid URL "${task.resource?.url}"`);
      }
      if (parsedUrl) {
        const h = parsedUrl.hostname.toLowerCase();
        if (parsedUrl.protocol !== 'https:' || h.includes('youtube.com') || h.includes('youtu.be')) {
          errors.push(`${career.slug} w${w} t${idx + 1}: disallowed doc URL "${task.resource?.url}"`);
        }
      }
    });
  }

  // Test generator determinism across 4, 8, and 12 week durations
  const mockUser = { skills: [{ name: 'git', score: 80 }], interests: [career.title] };
  const mockCareer = {
    slug: career.slug,
    title: career.title,
    category: career.category,
    requiredSkills: (career.requiredSkills || []).map((s) => ({
      skill: { name: s.skillName, displayName: s.skillName },
      importance: s.importance || 'medium',
    })),
  };

  for (const dur of [4, 8, 12]) {
    const out = generateRoadmapTasks(mockUser, mockCareer, dur);
    if (!out.taskDocuments || out.taskDocuments.length !== dur * 3) {
      errors.push(`${career.slug} duration=${dur}: expected ${dur * 3} tasks, got ${out.taskDocuments?.length || 0}`);
    }
  }

  const m1 = getWeekMetadataForCareer(career.slug, 1);
  if (!m1.weekTheme || m1.weekTheme.includes('Core Curriculum')) {
    errors.push(`${career.slug}: getWeekMetadataForCareer returned fallback theme`);
  }
}

for (const alias of ['ai-engineer', 'devops-engineer', 'frontend-developer', 'fullstack-developer']) {
  assert(roadmapTemplates[alias], `Missing alias ${alias}`);
}

if (errors.length > 0) {
  console.error('CURRICULUM AUDIT ERRORS:\n' + errors.slice(0, 30).join('\n'));
  process.exit(1);
}

console.log(`✅ IIT CURRICULUM VERIFIED: ${careers.length} careers, ${careers.length * 12} weeks, ${totalTasksChecked} structured tasks, 0 errors.`);
process.exit(0);
