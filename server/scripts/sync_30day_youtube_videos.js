/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/sync_30day_youtube_videos.js
 *
 * Daily resumable YouTube fetcher for the 30-Day IIT-Caliber Curricula (26 canonical tracks).
 * Priority order:
 *   1. Active student tracks (en Day 1..30, then hi Day 1..30)
 *   2. All remaining canonical tracks in English (en, Day 1..30)
 *   3. All remaining canonical tracks in Hindi (hi, Day 1..30)
 *
 * Guarantees:
 *  - Fail-fast circuit breaker on Supabase P1001/P1002 errors (never burns YouTube quota silently).
 *  - Stops cleanly when YouTube daily quota or --max-api-calls budget is hit.
 *  - Writes persistent JSON + Markdown report after every run (fetched, remaining, per-course table).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { connectPrisma, prisma } = require('../config/prisma');
const youtubeService = require('../services/youtubeService');
const { getCanonicalThirtyDaySlugs, getThirtyDayTemplate } = require('../data/thirtyDayTemplates');

const REPORT_DIR = path.join(__dirname, '..', 'reports');

function parseArgs() {
  const args = process.argv.slice(2);
  let maxCalls = 95;
  let langs = ['en', 'hi'];
  for (const a of args) {
    if (a.startsWith('--max-api-calls=')) {
      const n = parseInt(a.replace('--max-api-calls=', ''), 10);
      maxCalls = Number.isNaN(n) ? 95 : Math.max(0, n);
    }
    if (a.startsWith('--langs=')) {
      langs = a.replace('--langs=', '').split(',').map((s) => s.trim().toLowerCase()).filter((s) => s === 'en' || s === 'hi');
    }
  }
  return { maxCalls, langs: langs.length ? langs : ['en', 'hi'] };
}

function makeQueryKey(slug, dayNumber, lang) {
  return `d30:${slug}:day${dayNumber}:${lang}`;
}

function isDbConnectivityError(err) {
  const msg = String(err?.message || '');
  const code = String(err?.code || '');
  return code === 'P1001' || code === 'P1002' || /can't reach database server|econnrefused|etimedout/i.test(msg);
}

const BAD_VIDEO_SCRIPT_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF\u0400-\u04FF\u0E00-\u0E7F]/;

function filterCleanVideos(list) {
  return (Array.isArray(list) ? list : []).filter((v) => {
    const title = String(v?.title || '');
    const channel = String(v?.channelTitle || v?.channel || '');
    return !BAD_VIDEO_SCRIPT_RE.test(title) && !BAD_VIDEO_SCRIPT_RE.test(channel);
  });
}

function writeReport(report) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(path.join(REPORT_DIR, 'video_sync_report_latest.json'), JSON.stringify(report, null, 2));

  const lines = [
    `# 30-Day Roadmap Video Sync Report`,
    `- **Generated:** ${report.generatedAt}`,
    `- **Stop Reason:** \`${report.stopReason}\``,
    `- **Progress:** **${report.fetched} / ${report.totalSlots} (${report.percentComplete}%)**`,
    `- **Newly Fetched (this run):** ${report.newlyFetchedThisRun}`,
    `- **Failed (this run):** ${report.failedThisRun}`,
    `- **Remaining:** **${report.remaining}** (Est. ~${report.estimatedDaysRemaining} days at ~235 calls/day)`,
    ``,
    `| Course | English (en) | Hindi (hi) | Remaining | Status |`,
    `|---|---:|---:|---:|---|`,
    ...report.perCourse.map((c) => `| ${c.title} | ${c.enDone}/30 | ${c.hiDone}/30 | ${c.remaining} | ${c.status} |`),
  ];
  fs.writeFileSync(path.join(REPORT_DIR, 'video_sync_report_latest.md'), lines.join('\n') + '\n');
}

async function main() {
  const opts = parseArgs();
  await connectPrisma();
  await youtubeService.resetYoutubeQuotaState();

  const slugs = getCanonicalThirtyDaySlugs();
  const activeRoadmaps = await prisma.roadmap.findMany({
    where: { status: 'active' },
    select: { career: { select: { slug: true } }, careerSnapshot: true },
  });
  const activeSlugSet = new Set();
  for (const r of activeRoadmaps) {
    const s = r.career?.slug || r.careerSnapshot?.slug;
    if (s && getThirtyDayTemplate(s)) activeSlugSet.add(s);
  }

  // Load existing d30 cache keys so we skip already-fetched slots with 0 quota spent
  const existingRows = await prisma.youtubeCache.findMany({
    where: { queryKey: { startsWith: 'd30:' } },
    select: { queryKey: true },
  });
  const cachedKeys = new Set(existingRows.map((r) => r.queryKey));

  // Build ordered queue: active tracks first (en then hi), then remaining tracks (en then hi)
  const queue = [];
  const prioritizedSlugs = [...activeSlugSet, ...slugs.filter((s) => !activeSlugSet.has(s))];
  for (const lang of opts.langs) {
    for (const slug of prioritizedSlugs) {
      const track = getThirtyDayTemplate(slug);
      if (!track) continue;
      for (const day of track.days) {
        const key = makeQueryKey(slug, day.dayNumber, lang);
        if (!cachedKeys.has(key)) {
          queue.push({ slug, careerTitle: track.title, day, lang, key });
        }
      }
    }
  }

  const totalSlots = slugs.length * 30 * 2;
  let newlyFetched = 0;
  let failed = 0;
  let apiCalls = 0;
  let stopReason = queue.length === 0 ? 'completed' : 'budget_reached';

  console.log(`📚 30-Day Sync Start | Cached: ${cachedKeys.size}/${totalSlots} | Queued: ${queue.length} | Budget: ${opts.maxCalls}`);

  for (const item of queue) {
    if (apiCalls >= opts.maxCalls) {
      stopReason = 'budget_reached';
      break;
    }

    try {
      apiCalls++;
      const res = await youtubeService.searchYouTubeVideos(item.day.resource.videoQuery, {
        skillName: item.day.skillName || item.slug,
        topic: item.day.title,
        courseTitle: item.careerTitle,
        weekNumber: item.day.weekNumber,
        taskDescription: item.day.description,
        language: item.lang,
        maxResults: 3,
      });

      if (youtubeService.isYoutubeQuotaExhausted && (await youtubeService.isYoutubeQuotaExhausted())) {
        stopReason = 'quota_exhausted';
        console.warn('⚠️ YouTube daily quota exhausted — stopping cleanly.');
        break;
      }

      let videos = filterCleanVideos(Array.isArray(res) ? res : (Array.isArray(res?.videos) ? res.videos : []));
      if (videos.length === 0 && apiCalls < opts.maxCalls) {
        const cleanSkill = String(item.day.skillName || item.careerTitle || item.slug).replace(/[-_]+/g, ' ').trim();
        const fallbackQuery = `${cleanSkill} tutorial${item.lang === 'hi' ? ' hindi' : ''}`.trim();
        apiCalls++;
        const fbRes = await youtubeService.searchYouTubeVideos(fallbackQuery, {
          skillName: cleanSkill,
          topic: cleanSkill,
          courseTitle: item.careerTitle,
          language: item.lang,
          maxResults: 3,
        });
        if (youtubeService.isYoutubeQuotaExhausted && (await youtubeService.isYoutubeQuotaExhausted())) {
          stopReason = 'quota_exhausted';
          console.warn('⚠️ YouTube daily quota exhausted — stopping cleanly.');
          break;
        }
        videos = filterCleanVideos(Array.isArray(fbRes) ? fbRes : (Array.isArray(fbRes?.videos) ? fbRes.videos : []));
      }

      if (videos.length === 0) {
        failed++;
        continue;
      }

      const cleanVideos = JSON.parse(JSON.stringify(videos));
      await prisma.youtubeCache.upsert({
        where: { queryKey: item.key },
        update: { skillName: item.day.skillName || item.slug, source: 'youtube_api_v3_d30', videos: cleanVideos },
        create: {
          id: crypto.randomBytes(12).toString('hex'),
          queryKey: item.key,
          skillName: item.day.skillName || item.slug,
          source: 'youtube_api_v3_d30',
          videos: cleanVideos,
        },
      });
      cachedKeys.add(item.key);
      newlyFetched++;
      if (newlyFetched % 10 === 0) {
        console.log(`   [${newlyFetched}/${opts.maxCalls}] cached ${item.key}`);
      }
    } catch (err) {
      if (isDbConnectivityError(err)) {
        stopReason = 'db_unreachable';
        console.error(`🛑 Circuit breaker tripped (DB unreachable): ${err.message}`);
        break;
      }
      if (/quota|403|429/i.test(String(err?.message || ''))) {
        stopReason = 'quota_exhausted';
        console.warn(`⚠️ YouTube quota stopped cleanly: ${err.message}`);
        break;
      }
      failed++;
      console.warn(`   Warn ${item.key}: ${err.message}`);
    }
  }

  // Build final accurate report
  const perCourse = slugs.map((slug) => {
    let enDone = 0;
    let hiDone = 0;
    for (let d = 1; d <= 30; d++) {
      if (cachedKeys.has(makeQueryKey(slug, d, 'en'))) enDone++;
      if (cachedKeys.has(makeQueryKey(slug, d, 'hi'))) hiDone++;
    }
    const rem = 60 - (enDone + hiDone);
    return {
      slug,
      title: getThirtyDayTemplate(slug)?.title || slug,
      enDone,
      hiDone,
      totalDays: 30,
      remaining: rem,
      status: rem === 0 ? 'complete' : (enDone + hiDone > 0 ? 'in_progress' : 'coming_soon'),
    };
  });

  const fetched = perCourse.reduce((s, c) => s + c.enDone + c.hiDone, 0);
  const remaining = totalSlots - fetched;
  if (remaining === 0) stopReason = 'completed';
  const report = {
    generatedAt: new Date().toISOString(),
    mode: 'daily_30day_sync',
    stopReason,
    totalSlots,
    fetched,
    newlyFetchedThisRun: newlyFetched,
    failedThisRun: failed,
    remaining,
    percentComplete: Number(((fetched / totalSlots) * 100).toFixed(1)),
    estimatedDaysRemaining: remaining > 0 ? Math.ceil(remaining / 235) : 0,
    perCourse,
  };

  writeReport(report);
  console.log(`\n📊 Sync Complete (${stopReason}): ${fetched}/${totalSlots} (${report.percentComplete}%) | +${newlyFetched} new | ${remaining} remaining.`);
  console.log('   Report saved to server/reports/video_sync_report_latest.{json,md}');
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

main().catch((err) => {
  console.error('[sync_30day_youtube_videos] FAILED:', err.message);
  process.exit(1);
});
