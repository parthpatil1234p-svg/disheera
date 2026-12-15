/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/upgrade_roadmaps_to_iit_curriculum.js
 *
 * Safely upgrades existing active roadmaps in PostgreSQL (Prisma) to the rebuilt
 * IIT-Professor 3-tasks-per-week curriculum across all 24 careers, while preserving
 * user completion, video verification proofs, and weekly milestone test passes.
 *
 * Usage:
 *   node scripts/upgrade_roadmaps_to_iit_curriculum.js --dry-run
 *   node scripts/upgrade_roadmaps_to_iit_curriculum.js --apply
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const crypto = require('crypto');
const { prisma } = require('../config/prisma');
const { cacheManager } = require('../utils/cacheManager');
const { generateRoadmapTasks, getWeekMetadataForCareer } = require('../services/roadmapService');

const isApply = process.argv.includes('--apply');

async function upgradeAll() {
  const allSkills = await prisma.skill.findMany({ select: { id: true, name: true, displayName: true } });
  const skillsById = new Map(allSkills.map((s) => [String(s.id), s]));

  const roadmaps = await prisma.roadmap.findMany({
    where: { status: 'active' },
    include: {
      tasks: { orderBy: [{ weekNumber: 'asc' }, { order: 'asc' }] },
      user: { select: { id: true, email: true, role: true, skills: true, interests: true } },
      career: true,
    },
  });

  console.log(`Found ${roadmaps.length} active roadmaps in DB (mode=${isApply ? 'APPLY' : 'DRY_RUN'}).`);

  let upgradedCount = 0;
  let skippedCount = 0;

  for (const rm of roadmaps) {
    const slug = (rm.career?.slug || rm.careerSnapshot?.slug || '').toLowerCase().trim();
    const durationWeeks = Number(rm.durationWeeks) || 4;
    const expectedCount = durationWeeks * 3;
    const currentTasks = rm.tasks || [];

    const passedWeeks = new Set(
      Array.isArray(rm.weekProgress)
        ? rm.weekProgress.filter((w) => w.status === 'passed').map((w) => Number(w.weekNumber))
        : []
    );

    const weekMetaCheck = getWeekMetadataForCareer(slug, 1);
    const sampleFirstTask = currentTasks[0];
    const alreadyUpgraded =
      currentTasks.length === expectedCount &&
      sampleFirstTask &&
      sampleFirstTask.title &&
      /^(Lecture|Lab|Tutorial|Milestone|Capstone|Final)/i.test(sampleFirstTask.title);

    console.log(
      ` - Roadmap ${rm.id} (${rm.user?.email || 'user'} | ${slug || 'unknown'} | ${durationWeeks}w | tasks=${currentTasks.length}->${expectedCount} | status=${alreadyUpgraded ? 'CURRENT' : 'NEEDS_UPGRADE'})`
    );

    if (alreadyUpgraded || !rm.career) {
      skippedCount++;
      continue;
    }

    // Build lookup of existing completed/verified state per weekNumber+skill/order
    const completedByWeekSkill = new Map();
    const completedByWeekOrder = new Map();
    for (const oldT of currentTasks) {
      if (oldT.completed || oldT.isVideoVerified || oldT.projectVerifiedAt) {
        const sKey = `${oldT.weekNumber}:${(oldT.skillName || '').toLowerCase()}`;
        if (!completedByWeekSkill.has(sKey)) completedByWeekSkill.set(sKey, oldT);
        completedByWeekOrder.set(`${oldT.weekNumber}:${oldT.order}`, oldT);
      }
    }

    const userArg = rm.user || { skills: [], interests: [] };
    const populatedCareer = {
      ...rm.career,
      requiredSkills: Array.isArray(rm.career.requiredSkills)
        ? rm.career.requiredSkills.map((rs) => ({
            ...rs,
            skill: typeof rs.skill === 'object' ? rs.skill : (skillsById.get(String(rs.skill)) || { name: rs.skillName || '' }),
          }))
        : [],
    };
    const { generatedFrom, taskDocuments } = generateRoadmapTasks(userArg, populatedCareer, durationWeeks);

    const nextTasks = taskDocuments.map((doc) => {
      const sKey = `${doc.weekNumber}:${(doc.skillName || '').toLowerCase()}`;
      const oKey = `${doc.weekNumber}:${doc.order}`;
      const matchedOld =
        completedByWeekSkill.get(sKey) ||
        completedByWeekOrder.get(oKey) ||
        null;

      const isPassedWeek = passedWeeks.has(Number(doc.weekNumber));
      const keepDone = Boolean(isPassedWeek || matchedOld?.completed);

      return {
        id: crypto.randomBytes(12).toString('hex'),
        roadmapId: rm.id,
        weekNumber: doc.weekNumber,
        order: doc.order,
        title: doc.title,
        description: doc.description,
        type: doc.type,
        skillName: doc.skillName || null,
        priority: doc.priority || 'medium',
        estimatedHours: doc.estimatedHours || 4,
        completed: keepDone,
        completedAt: keepDone ? (matchedOld?.completedAt || new Date()) : null,
        isVideoTask: Boolean(doc.isVideoTask),
        videoWatchTimeSeconds: matchedOld?.videoWatchTimeSeconds || 0,
        videoDurationSeconds: matchedOld?.videoDurationSeconds || doc.videoDurationSeconds || 0,
        videoMaxWatchedTime: matchedOld?.videoMaxWatchedTime || 0,
        videoMidCheckPassed: Boolean(matchedOld?.videoMidCheckPassed),
        isVideoVerified: Boolean(matchedOld?.isVideoVerified),
        videoVerifiedAt: matchedOld?.videoVerifiedAt || null,
        videoAiScore: matchedOld?.videoAiScore ?? null,
        videoAiFeedback: matchedOld?.videoAiFeedback || null,
        videoReflectionSummary: matchedOld?.videoReflectionSummary || null,
        projectVerifiedAt: matchedOld?.projectVerifiedAt || null,
        projectVerification: matchedOld?.projectVerification ?? undefined,
        resource: doc.resource || {},
      };
    });

    const newCompletedCount = nextTasks.filter((t) => t.completed).length;
    const newTotalCount = nextTasks.length;
    const newPct = newTotalCount > 0 ? Math.min(100, Math.round((newCompletedCount / newTotalCount) * 100)) : 0;

    // Sync weekProgress titles & completion states
    const updatedWeekProgress = Array.isArray(rm.weekProgress) ? rm.weekProgress.map((wp) => {
      const wkMeta = getWeekMetadataForCareer(slug, wp.weekNumber);
      const wkTasks = nextTasks.filter((t) => t.weekNumber === wp.weekNumber);
      const allDone = wkTasks.length > 0 && wkTasks.every((t) => t.completed);
      let nextStatus = wp.status;
      if (nextStatus !== 'passed') {
        if (allDone && nextStatus === 'in_progress') nextStatus = 'awaiting_test';
        else if (!allDone && nextStatus === 'awaiting_test') nextStatus = 'in_progress';
      }
      return {
        ...wp,
        title: wkMeta.weekTheme || wp.title || `Week ${wp.weekNumber} Milestone`,
        status: nextStatus,
      };
    }) : [];

    if (isApply) {
      await prisma.$transaction([
        prisma.roadmapTask.deleteMany({ where: { roadmapId: rm.id } }),
        prisma.roadmapTask.createMany({ data: nextTasks }),
        prisma.roadmap.update({
          where: { id: rm.id },
          data: {
            totalTasks: newTotalCount,
            completedTasks: newCompletedCount,
            progressPercentage: newPct,
            generatedFrom,
            weekProgress: updatedWeekProgress,
          },
        }),
      ]);
      await Promise.resolve(cacheManager.del(`dashboard_${rm.userId}`)).catch(() => {});
      await Promise.resolve(cacheManager.del(`user_profile_${rm.userId}`)).catch(() => {});
      console.log(`   -> ✅ Upgraded ${rm.id}: ${newTotalCount} tasks (${newCompletedCount} completed preserved, ${newPct}%) [${weekMetaCheck.moduleTag}]`);
    }

    upgradedCount++;
  }

  console.log(`\nSummary: ${upgradedCount} ${isApply ? 'upgraded' : 'queued for upgrade'}, ${skippedCount} skipped.`);
}

upgradeAll()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('Upgrade failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });
