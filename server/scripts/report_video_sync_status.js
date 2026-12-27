/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/report_video_sync_status.js
 * Read-only 30-day video sync reporter (spends ZERO YouTube API quota).
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { connectPrisma, prisma } = require('../config/prisma');
const { getCanonicalThirtyDaySlugs, getThirtyDayTemplate } = require('../data/thirtyDayTemplates');

async function main() {
  await connectPrisma();
  const slugs = getCanonicalThirtyDaySlugs();
  const rows = await prisma.youtubeCache.findMany({
    where: { queryKey: { startsWith: 'd30:' } },
    select: { queryKey: true },
  });
  const cached = new Set(rows.map((r) => r.queryKey));
  const totalSlots = slugs.length * 30 * 2;

  const perCourse = slugs.map((slug) => {
    let enDone = 0;
    let hiDone = 0;
    for (let d = 1; d <= 30; d++) {
      if (cached.has(`d30:${slug}:day${d}:en`)) enDone++;
      if (cached.has(`d30:${slug}:day${d}:hi`)) hiDone++;
    }
    const remaining = 60 - (enDone + hiDone);
    return {
      slug,
      title: getThirtyDayTemplate(slug)?.title || slug,
      enDone,
      hiDone,
      remaining,
      status: remaining === 0 ? 'complete' : (enDone + hiDone > 0 ? 'in_progress' : 'coming_soon'),
    };
  });

  const fetched = perCourse.reduce((s, c) => s + c.enDone + c.hiDone, 0);
  const remaining = totalSlots - fetched;
  const pct = ((fetched / totalSlots) * 100).toFixed(1);

  console.log(`\n📊 30-Day Video Sync Status: ${fetched}/${totalSlots} (${pct}%) | Remaining: ${remaining}`);
  console.table(perCourse.map((c) => ({ Course: c.title, EN: `${c.enDone}/30`, HI: `${c.hiDone}/30`, Remaining: c.remaining, Status: c.status })));

  const reportDir = path.join(__dirname, '..', 'reports');
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(
    path.join(reportDir, 'video_sync_report_latest.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), mode: 'status_check', totalSlots, fetched, remaining, percentComplete: Number(pct), perCourse }, null, 2)
  );
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

main().catch((err) => {
  console.error('[report_video_sync_status] FAILED:', err.message);
  process.exit(1);
});
