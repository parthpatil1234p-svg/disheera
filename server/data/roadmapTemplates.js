/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * data/roadmapTemplates.js — IIT-Caliber Curated Curricula Across All 24 Careers
 *
 * Organized into 4 progressive modules per track (12 Weeks × 3 tasks/week):
 *  - Weeks 1–4  (Module I):   Foundations, First Principles & Guided Milestone
 *  - Weeks 5–8  (Module II):  Core Systems, Modeling & Mid-Track Integration Project
 *  - Weeks 9–10 (Module III): Scale, Optimization, Reliability & Governance
 *  - Weeks 11–12 (Module IV): Production Capstone Build & Oral/Technical Viva Defense
 */

const webEngineeringCurricula = require('./curricula/webEngineeringCurricula');
const dataAiCloudSecurityCurricula = require('./curricula/dataAiCloudSecurityCurricula');
const specializedTechCurricula = require('./curricula/specializedTechCurricula');
const productFinanceBusinessCurricula = require('./curricula/productFinanceBusinessCurricula');
const designGrowthCopyCurricula = require('./curricula/designGrowthCopyCurricula');
const aiPromptGenAiCurricula = require('./curricula/aiPromptGenAiCurricula');
const systemDesignCurricula = require('./curricula/systemDesignCurricula');
const creativeAndPythonCurricula = require('./curricula/creativeAndPythonCurricula');
const coreEngineeringExtrasCurricula = require('./curricula/coreEngineeringExtrasCurricula');
const businessDataAutomationCurricula = require('./curricula/businessDataAutomationCurricula');

const roadmapTemplates = {
  ...webEngineeringCurricula,
  ...dataAiCloudSecurityCurricula,
  ...specializedTechCurricula,
  ...productFinanceBusinessCurricula,
  ...designGrowthCopyCurricula,
  ...aiPromptGenAiCurricula,
  ...systemDesignCurricula,
  ...creativeAndPythonCurricula,
  ...coreEngineeringExtrasCurricula,
  ...businessDataAutomationCurricula,
};

// Backwards-compatible legacy route/slug aliases
roadmapTemplates['ai-engineer'] = roadmapTemplates['ai-ml-engineer'];
roadmapTemplates['devops-engineer'] = roadmapTemplates['devops-cloud-engineer'];
roadmapTemplates['frontend-developer'] = roadmapTemplates['front-end-developer'];
roadmapTemplates['fullstack-developer'] = roadmapTemplates['full-stack-developer'];
roadmapTemplates['prompt-engineering'] = roadmapTemplates['prompt-engineer'];
roadmapTemplates['generative-ai'] = roadmapTemplates['genai-engineer'];
roadmapTemplates['system-design'] = roadmapTemplates['system-design-architect'];

module.exports = roadmapTemplates;
