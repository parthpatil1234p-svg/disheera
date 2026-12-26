/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/sync_bilingual_youtube_videos.js
 *
 * Purges old YouTube video assignments and populates the newly rebuilt 24 IIT curricula
 * with fresh English ('en') and Hindi ('hi') tutorials via YouTube Data API v3.
 * Stops cleanly when daily quota is hit and marks unreached lessons strictly as "Coming Soon".
 *
 * Usage:
 *   node scripts/sync_bilingual_youtube_videos.js --purge
 *   node scripts/sync_bilingual_youtube_videos.js --resume --max-api-calls=80
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { connectPrisma, prisma } = require('../config/prisma');
const { cacheManager } = require('../utils/cacheManager');
const YoutubeCache = require('../models/YoutubeCache');
const youtubeService = require('../services/youtubeService');
const roadmapTemplates = require('../data/roadmapTemplates');

const ALIAS_SLUGS = new Set([
  'ai-engineer',
  'devops-engineer',
  'frontend-developer',
  'fullstack-developer',
  'prompt-engineering',
  'generative-ai',
]);

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {
    purge: args.includes('--purge'),
    resume: args.includes('--resume'),
    langs: ['en', 'hi'],
    maxWeeks: 12,
    maxCalls: 95,
  };
  for (const a of args) {
    if (a.startsWith('--langs=')) {
      out.langs = a.replace('--langs=', '').split(',').map((s) => youtubeService.normalizeVideoLanguage(s)).filter(Boolean);
    }
    if (a.startsWith('--max-weeks=')) {
      out.maxWeeks = Math.min(12, Math.max(1, parseInt(a.replace('--max-weeks=', ''), 10) || 12));
    }
    if (a.startsWith('--max-api-calls=')) {
      const parsedCalls = parseInt(a.replace('--max-api-calls=', ''), 10);
      out.maxCalls = Number.isNaN(parsedCalls) ? 95 : Math.max(0, parsedCalls);
    }
  }
  return out;
}

function prettifySlug(slug) {
  return String(slug || '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function purgeOldVideos() {
  console.log('🧹 Purging old YoutubeCache entries & legacy RoadmapTask videos...');
  const delRes = await prisma.youtubeCache.deleteMany({});
  console.log(`   - Deleted ${delRes.count} legacy YoutubeCache records.`);

  const tasks = await prisma.roadmapTask.findMany({
    select: { id: true, title: true, description: true, resource: true },
  });
  let cleared = 0;
  for (const t of tasks) {
    const prev = t.resource && typeof t.resource === 'object' ? { ...t.resource } : {};
    const next = {
      ...prev,
      videoStatus: 'coming_soon',
      comingSoonReason: 'rebuilding_iit_bilingual_catalog',
      comingSoonMessage: `Video lessons for "${t.title}" are coming soon.`,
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
  console.log(`   - Reset ${cleared} existing RoadmapTask records to clean state (Coming Soon until populated).`);
  await youtubeService.resetYoutubeQuotaState();
  if (typeof cacheManager.flushPattern === 'function') {
    await cacheManager.flushPattern('yt:*').catch(() => {});
  }
}

async function main() {
  const opts = parseArgs();
  await connectPrisma();

  if (opts.purge && !opts.resume) {
    await purgeOldVideos();
  } else {
    await youtubeService.resetYoutubeQuotaState();
  }

  const canonicalSlugs = Object.keys(roadmapTemplates).filter((s) => !ALIAS_SLUGS.has(s));
  console.log(`📚 Found ${canonicalSlugs.length} canonical IIT career curricula (maxWeeks=${opts.maxWeeks}, langs=${opts.langs.join(',')}, budget=${opts.maxCalls} API queries).`);

  // Prioritize currently active DB users' roadmaps Week 1 first, then sweep all 24 canonical IIT curricula Week 1..12
  const activeDbRoadmaps = await prisma.roadmap.findMany({
    where: { status: 'active' },
    select: { careerSnapshot: true },
  });
  const activeSlugs = new Set(activeDbRoadmaps.map((r) => r.careerSnapshot?.slug).filter(Boolean));
  const orderedSlugs = [
    ...canonicalSlugs.filter((s) => activeSlugs.has(s)),
    ...canonicalSlugs.filter((s) => !activeSlugs.has(s)),
  ];

  const workItems = [];
  for (let wk = 1; wk <= opts.maxWeeks; wk++) {
    for (const slug of orderedSlugs) {
      const entry = roadmapTemplates[slug];
      const weeksArr = Array.isArray(entry) ? entry : entry?.weeks;
      if (!Array.isArray(weeksArr)) continue;
      const weekObj = weeksArr.find((w) => Number(w.weekNumber) === wk) || weeksArr[wk - 1];
      if (!weekObj || !Array.isArray(weekObj.tasks)) continue;
      const courseTitle = entry?.title || prettifySlug(slug);
      for (const t of weekObj.tasks) {
        for (const lang of opts.langs) {
          workItems.push({
            slug,
            courseTitle,
            weekNumber: wk,
            title: t.title,
            skillName: t.skillName || t.title,
            description: t.description || '',
            language: lang,
          });
        }
      }
    }
  }

  const allCachedRows = await prisma.youtubeCache.findMany({
    select: { queryKey: true, source: true, videos: true },
  });
  const cachedMap = new Map();
  for (const row of allCachedRows) {
    if (row.source !== 'curated_registry' && Array.isArray(row.videos) && row.videos.length > 0) {
      cachedMap.set(row.queryKey, row);
    }
  }

  let alreadyCached = 0;
  let newlyPopulated = 0;
  let comingSoonCount = 0;
  let apiCallsMade = 0;

  for (let i = 0; i < workItems.length; i++) {
    const item = workItems[i];
    const cacheKey = youtubeService.buildTopicCacheKey({
      skillName: item.skillName,
      topic: item.title,
      courseTitle: item.courseTitle,
      weekNumber: item.weekNumber,
      query: item.title,
      language: item.language,
    });

    if (cachedMap.has(cacheKey)) {
      alreadyCached++;
      continue;
    }

    if (apiCallsMade >= opts.maxCalls || (await youtubeService.isYoutubeQuotaExhausted())) {
      comingSoonCount += workItems.length - i;
      break;
    }

    apiCallsMade++;
    const resolved = await youtubeService.resolveVideoForTask(item.skillName, item.title, {
      courseTitle: item.courseTitle,
      weekNumber: item.weekNumber,
      taskDescription: item.description,
      language: item.language,
    });

    if (resolved && !resolved.comingSoon && resolved.video?.videoId) {
      newlyPopulated++;
      cachedMap.set(cacheKey, { queryKey: cacheKey, source: resolved.source, videos: resolved.parts });
      console.log(`✅ [${apiCallsMade}/${opts.maxCalls}] [${item.language.toUpperCase()}] W${item.weekNumber} ${item.slug} -> "${resolved.video.title.slice(0, 52)}" (${resolved.parts?.length || 1} parts)`);
    } else {
      comingSoonCount++;
      if (resolved?.comingSoonReason === 'quota_exceeded') {
        console.warn(`⚠️  YouTube Data API daily quota reached at call #${apiCallsMade}. Marking remaining ${workItems.length - i - 1} lessons as Coming Soon.`);
        comingSoonCount += workItems.length - i - 1;
        break;
      } else {
        console.log(`⏳ [Coming Soon] [${item.language.toUpperCase()}] W${item.weekNumber} ${item.slug}: ${item.title} (${resolved?.comingSoonReason || 'unmatched'})`);
      }
    }
  }

  // Sync newly cached / Coming Soon assignments onto active user RoadmapTasks
  const activeRoadmaps = await prisma.roadmap.findMany({
    where: { status: 'active' },
    include: {
      user: { select: { id: true, profileStatus: true } },
      tasks: { orderBy: [{ weekNumber: 'asc' }, { order: 'asc' }] },
    },
  });

  let dbUpdatedReady = 0;
  let dbUpdatedComingSoon = 0;
  for (const rm of activeRoadmaps) {
    const ps = typeof rm.user?.profileStatus === 'string'
      ? (() => { try { return JSON.parse(rm.user.profileStatus); } catch { return {}; } })()
      : (rm.user?.profileStatus || {});
    const userLang = youtubeService.normalizeVideoLanguage(ps.preferredVideoLanguage || 'en');
    const courseTitle = rm.careerSnapshot?.title || 'Career Roadmap';
    const usedIds = new Set();

    for (const t of rm.tasks) {
      const cacheKey = youtubeService.buildTopicCacheKey({
        skillName: t.skillName || t.title,
        topic: t.title,
        courseTitle,
        weekNumber: t.weekNumber,
        query: t.title,
        language: userLang,
      });
      const cached = cachedMap.get(cacheKey);
      if (cached && cached.source !== 'curated_registry' && Array.isArray(cached.videos) && cached.videos.length > 0) {
        const parts = cached.videos.filter((v) => v.partNumber);
        const finalParts = parts.length > 0 ? parts : cached.videos.slice(0, 3);
        const partIds = new Set(finalParts.map((p) => p.videoId));
        const alts = cached.videos.filter((v) => !partIds.has(v.videoId));
        const resolved = youtubeService.deduplicateResolvedForCourse({
          video: finalParts[0],
          parts: finalParts,
          alternatives: alts,
          language: userLang,
          comingSoon: false,
          lessonOverview: finalParts[0]?.lessonOverview || t.description || '',
          source: cached.source,
        }, usedIds);
        if (resolved.video?.videoId) usedIds.add(resolved.video.videoId);
        const taskObj = { ...t };
        youtubeService.applyResolvedVideoToTask(taskObj, resolved);
        await prisma.roadmapTask.update({
          where: { id: t.id },
          data: { isVideoTask: Boolean(taskObj.isVideoTask), resource: taskObj.resource || {} },
        });
        dbUpdatedReady++;
      } else {
        const taskObj = { ...t };
        youtubeService.applyResolvedVideoToTask(taskObj, {
          comingSoon: true,
          language: userLang,
          comingSoonReason: 'quota_exceeded',
          lessonOverview: t.description || '',
        });
        await prisma.roadmapTask.update({
          where: { id: t.id },
          data: { isVideoTask: false, resource: taskObj.resource || {} },
        });
        dbUpdatedComingSoon++;
      }
    }
  }

  console.log('\n==============================================================');
  console.log('📊 BILINGUAL YOUTUBE SYNC SUMMARY');
  console.log(`   Total topic-language slots: ${workItems.length}`);
  console.log(`   Already cached (skipped):   ${alreadyCached}`);
  console.log(`   Live API calls made:        ${apiCallsMade}`);
  console.log(`   Newly populated playlists:  ${newlyPopulated}`);
  console.log(`   Marked Coming Soon:         ${comingSoonCount}`);
  console.log(`   Active DB tasks ready:      ${dbUpdatedReady}`);
  console.log(`   Active DB tasks comingSoon: ${dbUpdatedComingSoon}`);
  console.log('==============================================================\n');

  await prisma.$disconnect();
  process.exit(0);
}

main().catch(async (err) => {
  console.error('❌ Bilingual YouTube sync failed:', err);
  try { await prisma.$disconnect(); } catch (_) {}
  process.exit(1);
});
