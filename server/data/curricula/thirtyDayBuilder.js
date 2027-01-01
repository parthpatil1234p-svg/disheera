/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * data/curricula/thirtyDayBuilder.js
 *
 * Deterministic IIT-Caliber 30-Day Curriculum Compiler across all 26 canonical careers.
 * Compiles each 12-week (36-task) IIT track into exactly 30 progressive daily units:
 *  - Days 1-7   (foundation): First Principles, Formal Models & Guided Setup
 *  - Days 8-16  (core):       Core Systems, Frameworks & Applied Labs (Day 15 Mid-Track Checkpoint)
 *  - Days 17-24 (advanced):   Scale, Optimization, Reliability, Security & Governance
 *  - Days 25-30 (capstone):   End-to-End Capstone Build, Benchmarks & Day 30 Viva Defense
 */

const ALIAS_SLUGS = new Set([
  'ai-engineer',
  'devops-engineer',
  'frontend-developer',
  'fullstack-developer',
  'prompt-engineering',
  'generative-ai',
  'system-design',
]);

const STAGE_META = {
  foundation: {
    tag: 'foundation',
    label: 'Foundation · Basic',
    days: 'Days 1–7',
    description: 'First principles, formal terminology, mental models, and guided starter labs.',
  },
  core: {
    tag: 'core',
    label: 'Core Systems · Intermediate',
    days: 'Days 8–16',
    description: 'Core architecture, applied workflows, debugging drills, and Day 15 checkpoint.',
  },
  advanced: {
    tag: 'advanced',
    label: 'Scale & Mastery · Advanced',
    days: 'Days 17–24',
    description: 'Production scale, performance, security hardening, observability, and edge cases.',
  },
  capstone: {
    tag: 'capstone',
    label: 'Capstone & Defense · Job-Ready',
    days: 'Days 25–30',
    description: 'End-to-end production build, automated verification, documentation, and Day 30 viva.',
  },
};

function getStageForDay(dayNumber) {
  if (dayNumber <= 7) return STAGE_META.foundation;
  if (dayNumber <= 16) return STAGE_META.core;
  if (dayNumber <= 24) return STAGE_META.advanced;
  return STAGE_META.capstone;
}

function cleanVideoQuery(careerTitle, taskTitle, skillName, stageTag) {
  const levelWord =
    stageTag === 'foundation'
      ? 'fundamentals explained'
      : stageTag === 'core'
        ? 'tutorial practical'
        : stageTag === 'advanced'
          ? 'advanced architecture production'
          : 'capstone project walkthrough';
  const cleanedTask = String(taskTitle || '')
    .replace(/^(Day\s+\d+\s*[:—-]\s*|Lecture\s*:\s*|Lab\s*:\s*|Deliverable\s*:\s*|Capstone\s*:\s*)/i, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[—–|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
  const core = cleanedTask || skillName || careerTitle;
  return `${careerTitle} ${core} ${levelWord}`.replace(/\s+/g, ' ').trim();
}

/**
 * Flatten a 12-week template into an ordered array of rich tasks.
 */
function flattenTemplateTasks(template) {
  const out = [];
  const weeks = Array.isArray(template?.weeks) ? template.weeks : [];
  for (const w of weeks) {
    const tasks = Array.isArray(w.tasks) ? w.tasks : [];
    for (const t of tasks) {
      out.push({
        ...t,
        sourceWeek: w.weekNumber,
        sourceModule: w.moduleTag || '',
        sourceTheme: w.weekTheme || '',
        sourceObjective: w.learningObjective || '',
      });
    }
  }
  return out;
}

/**
 * Build a deterministic, unique 30-day curriculum object from a canonical 12-week template.
 */
function buildThirtyDayTrack(slug, template) {
  if (!template) return null;
  const careerTitle = template.title || slug;
  const flat = flattenTemplateTasks(template);
  const usedTitles = new Set();

  const ensureUniqueTitle = (rawTitle, dayNum) => {
    let title = String(rawTitle || `${careerTitle} Day ${dayNum} Studio`)
      .replace(/\s+/g, ' ')
      .trim();
    if (!usedTitles.has(title.toLowerCase())) {
      usedTitles.add(title.toLowerCase());
      return title;
    }
    const candidate = `${title} (Day ${dayNum})`;
    usedTitles.add(candidate.toLowerCase());
    return candidate;
  };

  // Pick 30 representative slices evenly across all 36 source tasks, then enrich key checkpoints (Days 7, 15, 29, 30).
  const pickSource = (idx) => {
    if (flat.length === 0) return null;
    const mapped = Math.min(flat.length - 1, Math.floor((idx * flat.length) / 30));
    return flat[mapped];
  };

  const days = [];
  for (let d = 1; d <= 30; d++) {
    const stage = getStageForDay(d);
    const weekNumber = Math.ceil(d / 7); // 1..5 for backwards compatibility
    const src = pickSource(d - 1);

    let title = src?.title || `${careerTitle}: Guided Topic ${d}`;
    let description = src?.description || `Deep-dive structured study unit for ${careerTitle} Day ${d}.`;
    let learningObjective =
      src?.sourceObjective ||
      `Master the core principles and produce a verifiable artifact for Day ${d} of ${careerTitle}.`;
    let type = src?.type || (d % 3 === 0 ? 'project' : d % 2 === 0 ? 'practice' : 'learn');
    let skillName = src?.skillName || slug;
    let estimatedHours = Math.min(4, Math.max(2, Number(src?.estimatedHours) || 3));
    let priority = d <= 16 || d >= 25 ? 'high' : 'medium';
    let resource = src?.resource
      ? { ...src.resource }
      : {
          title: `${careerTitle} Official Documentation`,
          url: 'https://developer.mozilla.org/',
          provider: 'Disheera Academic Reference',
        };

    // High-signal IIT Milestone Days
    if (d === 7) {
      title = `Foundation Checkpoint & First-Principles Audit (${careerTitle})`;
      learningObjective = `Synthesize every foundational concept from Days 1–6 into a clean reference note, failure-mode checklist, and self-verified starter artifact.`;
      description = `[${stage.label}] Complete a rigorous Day 7 audit covering Days 1–6. Document core definitions, draw the end-to-end mental model for ${careerTitle}, resolve at least 2 foundational misconceptions, and complete the starter verification quiz.`;
      type = 'quiz';
      estimatedHours = 3;
      priority = 'high';
    } else if (d === 15) {
      title = `Mid-Track Integration Checkpoint & Practical Lab (${careerTitle})`;
      learningObjective = `Integrate core systems from Days 8–14 under real constraints and diagnose at least one non-trivial edge case.`;
      description = `[${stage.label}] Timed mid-track integration milestone. Combine your Days 8–14 implementation labs into a single cohesive artifact, validate outputs against concrete acceptance criteria, and log trade-offs for your portfolio.`;
      type = 'project';
      estimatedHours = 4;
      priority = 'high';
    } else if (d === 25) {
      title = `Capstone Architecture Freeze & Specification (${careerTitle})`;
      learningObjective = `Write a crisp technical specification, scope boundaries, risk register, and measurable evaluation rubric for the final capstone.`;
      description = `[${stage.label}] Freeze your production capstone architecture before building. Define inputs/outputs, latency/quality targets, security invariants, failure handling, and test fixtures for ${careerTitle}.`;
      type = 'project';
      estimatedHours = 3;
      priority = 'high';
    } else if (d === 29) {
      title = `Portfolio Case Study, Benchmarks & Deployment Audit (${careerTitle})`;
      learningObjective = `Package the capstone with reproducible benchmarks, clear trade-off documentation, and a recruiter-ready executive summary.`;
      description = `[${stage.label}] Run end-to-end benchmarks, verify deployment/reproducibility from a clean state, document architecture decisions (ADRs), and draft concise impact bullets for your resume and Skill Passport.`;
      type = 'project';
      estimatedHours = 4;
      priority = 'high';
    } else if (d === 30) {
      title = `Final Viva Defense & Course Certification Readiness (${careerTitle})`;
      learningObjective = `Defend design decisions, edge cases, and trade-offs from your 30-day capstone and pass the final verification gate for your ${careerTitle} Certificate.`;
      description = `[${stage.label}] Complete your Day 30 technical/oral viva defense covering Days 1–29. Explain first-principles choices, live failure scenarios, and production improvements to unlock your independent ${careerTitle} Course Certificate.`;
      type = 'quiz';
      estimatedHours = 3;
      priority = 'high';
    } else {
      // Strip legacy "Lecture:"/"Lab:" noise prefix to keep day titles uniform & scannable
      title = String(title).replace(/^(Lecture|Lab|Deliverable|Problem Set)\s*\d*\s*[:—-]\s*/i, '').trim();
    }

    const finalTitle = ensureUniqueTitle(title, d);
    const videoQuery = cleanVideoQuery(careerTitle, finalTitle, skillName, stage.tag);

    days.push({
      dayNumber: d,
      weekNumber,
      order: d,
      stageTag: stage.tag,
      stageLabel: stage.label,
      title: finalTitle,
      learningObjective,
      description,
      type,
      skillName,
      priority,
      estimatedHours,
      resource: {
        ...resource,
        mediaType: 'video',
        videoStatus: 'coming_soon',
        videoQuery,
      },
    });
  }

  return {
    slug,
    title: careerTitle,
    category: template.category || 'development',
    durationDays: 30,
    durationWeeks: 5,
    stages: Object.values(STAGE_META),
    days,
  };
}

function buildAllThirtyDayTemplates(roadmapTemplates) {
  const result = {};
  const canonicalSlugs = Object.keys(roadmapTemplates).filter((s) => !ALIAS_SLUGS.has(s));
  for (const slug of canonicalSlugs) {
    result[slug] = buildThirtyDayTrack(slug, roadmapTemplates[slug]);
  }
  // Attach backwards-compatible aliases pointing to canonical 30-day objects
  if (result['ai-ml-engineer']) result['ai-engineer'] = result['ai-ml-engineer'];
  if (result['devops-cloud-engineer']) result['devops-engineer'] = result['devops-cloud-engineer'];
  if (result['front-end-developer']) result['frontend-developer'] = result['front-end-developer'];
  if (result['full-stack-developer']) result['fullstack-developer'] = result['full-stack-developer'];
  if (result['prompt-engineer']) result['prompt-engineering'] = result['prompt-engineer'];
  if (result['genai-engineer']) result['generative-ai'] = result['genai-engineer'];
  return result;
}

module.exports = {
  ALIAS_SLUGS,
  STAGE_META,
  getStageForDay,
  buildThirtyDayTrack,
  buildAllThirtyDayTemplates,
};
