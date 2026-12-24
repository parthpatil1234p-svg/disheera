/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/sync_itcl_youtube_videos.js
 *
 * Fetches dedicated NEW YouTube videos for the 4-week ITCL coding-basics curriculum
 * (4 weeks x 3 lessons x 2 languages = 24 bilingual slots).
 *
 * Strictly stores under `itcl:<lang>:w<n>:<slug>` cache keys and EXCLUDES every
 * videoId already stored in career-track `lesson:` YoutubeCache rows so ITCL
 * never reuses videos from the 24 main career roadmaps.
 *
 * Usage:
 *   cd disheera/server
 *   node scripts/sync_itcl_youtube_videos.js
 */

const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { connectPrisma, prisma } = require('../config/prisma');
const { ITCL_WEEKS, buildItclCacheKey } = require('../data/itclCurriculum');
const { assignAndAnnotateVideoParts } = require('../services/youtubeService');

function getKeys() {
  const raw = [
    ...(process.env.YOUTUBE_API_KEYS ? process.env.YOUTUBE_API_KEYS.split(',') : []),
    process.env.YOUTUBE_API_KEY,
    process.env.YOUTUBE_API_KEY_2,
    process.env.YOUTUBE_API_KEY_3,
  ];
  return [...new Set(raw.map((k) => String(k || '').trim()).filter(Boolean))];
}

async function fetchYoutubeCandidates(query, language, keys, excludeIds) {
  for (const key of keys) {
    const params = new URLSearchParams({
      part: 'snippet',
      q: query,
      type: 'video',
      videoEmbeddable: 'true',
      order: 'relevance',
      relevanceLanguage: language,
      safeSearch: 'moderate',
      maxResults: '12',
      key,
    });
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
    if (res.status === 429 || res.status === 403 || res.status === 400) {
      continue;
    }
    if (!res.ok) return { error: `http_${res.status}`, candidates: [] };
    const json = await res.json();
    const candidates = (json.items || [])
      .filter((item) => item?.id?.videoId && !excludeIds.has(item.id.videoId))
      .map((item) => {
        const vid = item.id.videoId;
        return {
          videoId: vid,
          title: item.snippet?.title || '',
          channelTitle: item.snippet?.channelTitle || 'Verified Educator',
          channelId: item.snippet?.channelId || '',
          language,
          snippetDescription: item.snippet?.description || '',
          thumbnailUrl: item.snippet?.thumbnails?.high?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          embedUrl: `https://www.youtube.com/embed/${vid}`,
          watchUrl: `https://www.youtube.com/watch?v=${vid}`,
        };
      });
    return { error: null, candidates };
  }
  return { error: 'quota_exceeded', candidates: [] };
}

(async () => {
  await connectPrisma();
  const keys = getKeys();
  if (keys.length === 0) {
    console.error('No YouTube API keys configured in server/.env');
    process.exit(1);
  }

  // Collect EVERY videoId used in existing career-track `lesson:` rows to guarantee 100% NEW videos
  const allRows = await prisma.youtubeCache.findMany({ select: { queryKey: true, videos: true } });
  const existingCareerVideoIds = new Set();
  const existingItclKeys = new Set();
  for (const row of allRows) {
    if (row.queryKey && row.queryKey.startsWith('itcl:')) {
      if (Array.isArray(row.videos) && row.videos.length > 0) existingItclKeys.add(row.queryKey);
    } else if (Array.isArray(row.videos)) {
      for (const v of row.videos) {
        if (v && v.videoId) existingCareerVideoIds.add(v.videoId);
      }
    }
  }

  console.log(`ITCL Dedicated Sync: ${existingCareerVideoIds.size} career videoIds excluded, ${existingItclKeys.size}/24 ITCL slots already cached.`);

  let populated = 0;
  let skipped = 0;
  let quotaStopped = false;

  for (const wk of ITCL_WEEKS) {
    for (const lesson of wk.lessons) {
      for (const lang of ['en', 'hi']) {
        const key = buildItclCacheKey(lang, wk.weekNumber, lesson.title);
        if (existingItclKeys.has(key)) {
          skipped++;
          continue;
        }
        if (quotaStopped) continue;

        const q = lang === 'hi' ? lesson.searchQueryHi : lesson.searchQueryEn;
        const { error, candidates } = await fetchYoutubeCandidates(q, lang, keys, existingCareerVideoIds);
        if (error === 'quota_exceeded') {
          console.warn('YouTube API daily quota exhausted — remaining ITCL slots stay Coming Soon.');
          quotaStopped = true;
          continue;
        }
        if (candidates.length === 0) {
          console.log(`⏳ [Coming Soon] [${lang.toUpperCase()}] W${wk.weekNumber} ${lesson.title} (no_unique_match)`);
          continue;
        }

        const parts = await assignAndAnnotateVideoParts(candidates, {
          skillName: lesson.skillName,
          topic: lesson.title,
          taskDescription: lesson.description,
          courseTitle: 'ITCL — Coding Basics',
          weekNumber: wk.weekNumber,
          lessonPlan: { partFocuses: ['Core mental model', 'Practical walkthrough', 'Common pitfalls'] },
          language: lang,
        });

        const rawVideos = (parts.length > 0 ? parts : candidates).slice(0, 3);
        const finalVideos = JSON.parse(JSON.stringify(rawVideos));
        for (const v of finalVideos) existingCareerVideoIds.add(v.videoId);

        await prisma.youtubeCache.upsert({
          where: { queryKey: key },
          update: { skillName: lesson.skillName, videos: finalVideos, source: `itcl_youtube_${lang}`, createdAt: new Date() },
          create: { id: crypto.randomBytes(12).toString('hex'), queryKey: key, skillName: lesson.skillName, videos: finalVideos, source: `itcl_youtube_${lang}` },
        });
        populated++;
        console.log(`✅ [${lang.toUpperCase()}] W${wk.weekNumber} ${lesson.title} -> "${finalVideos[0].title.slice(0, 50)}" (${finalVideos.length} parts)`);
      }
    }
  }

  console.log(`\nITCL Sync Complete: skipped=${skipped}, newlyPopulated=${populated}, total=${skipped + populated}/24`);
  await prisma.$disconnect();
  process.exit(0);
})();
