/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/migrate_active_to_30day.js
 *
 * Backs up existing active non-ITCL roadmaps & tasks, then replaces their
 * 12-week (36-task) tasks with the canonical 30-day IIT-caliber daily tasks
 * (dayNumber 1..30, stageTag, learningObjective, videoStatus: coming_soon).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { connectPrisma, prisma } = require('../config/prisma');
const { getThirtyDayTemplate } = require('../data/thirtyDayTemplates');

const BACKUP_DIR = path.join(__dirname, '..', 'backups');

async function main() {
  await connectPrisma();
  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  const activeRoadmaps = await prisma.roadmap.findMany({
    where: { status: 'active' },
    include: {
      career: { select: { id: true, slug: true, title: true } },
      tasks: true,
    },
  });

  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(BACKUP_DIR, `active_roadmaps_pre30day_${ts}.json`);
  fs.writeFileSync(backupPath, JSON.stringify({ createdAt: new Date().toISOString(), count: activeRoadmaps.length, roadmaps: activeRoadmaps }, null, 2));
  console.log(`OK Backup saved: ${backupPath} (${activeRoadmaps.length} active roadmaps).`);

  let migrated = 0;
  let skipped = 0;
  for (const r of activeRoadmaps) {
    const slug = String(r.career?.slug || r.careerSnapshot?.slug || '').toLowerCase().trim();
    if (!slug || slug.startsWith('itcl')) {
      skipped++;
      console.log(`   Skip ITCL/unknown roadmap ${r.id} (${slug})`);
      continue;
    }

    const track = getThirtyDayTemplate(slug);
    if (!track || track.days.length !== 30) {
      skipped++;
      console.log(`   Skip roadmap ${r.id} (${slug}) — no 30-day template.`);
      continue;
    }

    // Preserve completed count if any task had been completed previously
    const existingCompleted = r.tasks.filter((t) => t.completed).length;
    const completedSet = new Set();
    for (let i = 0; i < Math.min(existingCompleted, 30); i++) {
      completedSet.add(i + 1);
    }

    await prisma.roadmapTask.deleteMany({ where: { roadmapId: r.id } });

    const newTaskRows = track.days.map((d) => ({
      id: crypto.randomBytes(12).toString('hex'),
      roadmapId: r.id,
      weekNumber: d.weekNumber,
      dayNumber: d.dayNumber,
      stageTag: d.stageTag,
      learningObjective: d.learningObjective,
      order: d.dayNumber,
      title: d.title,
      description: d.description,
      type: d.type,
      skillName: d.skillName,
      priority: d.priority,
      estimatedHours: d.estimatedHours,
      completed: completedSet.has(d.dayNumber),
      completedAt: completedSet.has(d.dayNumber) ? new Date() : null,
      isVideoTask: false,
      videoWatchTimeSeconds: 0,
      videoDurationSeconds: 0,
      resource: {
        ...d.resource,
        videoStatus: 'coming_soon',
        comingSoonReason: 'rebuilding_30day_iit_catalog',
        comingSoonMessage: `Video lesson for Day ${d.dayNumber}: "${d.title}" is coming soon.`,
      },
    }));

    await prisma.roadmapTask.createMany({ data: newTaskRows });

    const completedCount = completedSet.size;
    const pct = Number(((completedCount / 30) * 100).toFixed(1));
    await prisma.roadmap.update({
      where: { id: r.id },
      data: {
        durationDays: 30,
        durationWeeks: 5,
        totalTasks: 30,
        completedTasks: completedCount,
        progressPercentage: pct,
        generatedFrom: {
          mode: '30_day_iit_curriculum',
          durationDays: 30,
          migratedAt: new Date().toISOString(),
          careerSlug: slug,
        },
      },
    });
    migrated++;
    console.log(`   Migrated ${r.id} (${slug}) -> 30 days (${completedCount}/30 preserved).`);
  }

  console.log(`\nDONE: Migrated ${migrated} active roadmaps to 30 days (${skipped} skipped).`);
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

main().catch((err) => {
  console.error('[migrate_active_to_30day] FAILED:', err.message);
  process.exit(1);
});
