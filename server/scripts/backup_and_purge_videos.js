/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/backup_and_purge_videos.js
 *
 * Step 0 for the 30-Day Roadmap rebuild:
 *  1. Writes a complete JSON backup of YoutubeCache + RoadmapTask video metadata.
 *  2. Verifies the backup file exists and is non-empty before purging.
 *  3. Deletes all YoutubeCache entries, flushes Redis yt:* keys, and resets
 *     RoadmapTask video fields strictly to videoStatus: 'coming_soon'.
 *  4. Writes the baseline video_sync_report_latest.{json,md} showing 0 fetched / 1,560 remaining.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { connectPrisma, prisma } = require('../config/prisma');
const { cacheManager } = require('../utils/cacheManager');
const youtubeService = require('../services/youtubeService');
const { getCanonicalThirtyDaySlugs, getThirtyDayTemplate } = require('../data/thirtyDayTemplates');

const BACKUP_DIR = path.join(__dirname, '..', 'backups');
const REPORT_DIR = path.join(__dirname, '..', 'reports');

function writeBaselineReport(totalSlots, slugs) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const now = new Date().toISOString();
  const perCourse = slugs.map((slug) => ({
    slug,
    title: getThirtyDayTemplate(slug)?.title || slug,
    enDone: 0,
    hiDone: 0,
    totalDays: 30,
    remaining: 60,
    status: 'coming_soon',
  }));
  const report = {
    generatedAt: now,
    mode: 'purge_baseline',
    stopReason: 'awaiting_first_sync',
    totalSlots,
    fetched: 0,
    newlyFetchedThisRun: 0,
    failedThisRun: 0,
    remaining: totalSlots,
    percentComplete: 0,
    estimatedDaysRemaining: Math.ceil(totalSlots / 235),
    perCourse,
  };
  fs.writeFileSync(path.join(REPORT_DIR, 'video_sync_report_latest.json'), JSON.stringify(report, null, 2));

  const lines = [
    `# 30-Day Roadmap Video Sync Report`,
    `- **Generated:** ${now}`,
    `- **Mode:** Baseline after full video purge`,
    `- **Progress:** **0 / ${totalSlots} (0.0%)**`,
    `- **Remaining:** **${totalSlots}** (Est. ~${report.estimatedDaysRemaining} days at ~235 calls/day)`,
    ``,
    `| Course | English (en) | Hindi (hi) | Remaining | Status |`,
    `|---|---:|---:|---:|---|`,
    ...perCourse.map((c) => `| ${c.title} | 0/30 | 0/30 | 60 | coming_soon |`),
  ];
  fs.writeFileSync(path.join(REPORT_DIR, 'video_sync_report_latest.md'), lines.join('\n') + '\n');
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  await connectPrisma();

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(BACKUP_DIR, `videos_backup_${ts}.json`);

  console.log('1) Reading existing YoutubeCache & RoadmapTask video metadata...');
  const [cacheRows, tasks] = await Promise.all([
    prisma.youtubeCache.findMany({}),
    prisma.roadmapTask.findMany({ select: { id: true, title: true, description: true, isVideoTask: true, resource: true } }),
  ]);

  const backupPayload = {
    createdAt: new Date().toISOString(),
    youtubeCacheCount: cacheRows.length,
    roadmapTaskCount: tasks.length,
    youtubeCache: cacheRows,
    roadmapTaskVideos: tasks.filter((t) => t.isVideoTask || (t.resource && (t.resource.videoId || t.resource.videoUrl))),
  };

  fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2));
  const stat = fs.statSync(backupPath);
  if (stat.size <= 0) {
    throw new Error(`Backup verification failed: ${backupPath} is empty.`);
  }
  console.log(`   OK Backup saved & verified: ${backupPath} (${(stat.size / 1024).toFixed(1)} KB, ${cacheRows.length} cache rows, ${backupPayload.roadmapTaskVideos.length} video tasks).`);

  if (dryRun) {
    console.log('   DRY RUN — skipping purge.');
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  }

  console.log('2) Purging YoutubeCache rows...');
  const delRes = await prisma.youtubeCache.deleteMany({});
  console.log(`   Deleted ${delRes.count} YoutubeCache rows.`);

  console.log('3) Resetting RoadmapTask video fields to coming_soon...');
  let cleared = 0;
  for (const t of tasks) {
    const prev = t.resource && typeof t.resource === 'object' ? { ...t.resource } : {};
    const next = {
      ...prev,
      videoStatus: 'coming_soon',
      comingSoonReason: 'rebuilding_30day_iit_catalog',
      comingSoonMessage: `Video lesson for "${t.title}" is coming soon.`,
      lessonOverview: t.description || prev.lessonOverview || '',
    };
    delete next.videoId;
    delete next.videoUrl;
    delete next.embedUrl;
    delete next.videoTitle;
    delete next.parts;
    delete next.partsCount;
    delete next.alternatives;
    await prisma.roadmapTask.update({
      where: { id: t.id },
      data: { isVideoTask: false, resource: next },
    });
    cleared++;
  }
  console.log(`   Reset ${cleared} RoadmapTask records to coming_soon.`);

  console.log('4) Flushing Upstash Redis yt:* keys & resetting quota state...');
  await youtubeService.resetYoutubeQuotaState();
  if (typeof cacheManager.flushPattern === 'function') {
    await cacheManager.flushPattern('yt:*').catch(() => {});
  }

  const slugs = getCanonicalThirtyDaySlugs();
  const totalSlots = slugs.length * 30 * 2;
  writeBaselineReport(totalSlots, slugs);
  console.log(`5) Baseline report written to server/reports/video_sync_report_latest.{json,md} (0/${totalSlots} fetched).`);
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

main().catch((err) => {
  console.error('[backup_and_purge_videos] FAILED:', err.message);
  process.exit(1);
});
