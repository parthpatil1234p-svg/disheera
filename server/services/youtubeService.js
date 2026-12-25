/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * services/youtubeService.js — YouTube Data API v3 & Curated Masterclass Service
 *
 * Provides real embeddable YouTube video masterclasses for the "Enter Focus Video Chamber".
 * Implements:
 *   1. 30-day MongoDB TTL caching via YoutubeCache model.
 *   2. Real-time YouTube Data API v3 integration with strict embeddability filters.
 *   3. Curated zero-quota fallback registry spanning 30+ top technical competencies.
 *   4. Multi-instructor alternative switching for personalized learning.
 */

const YoutubeCache = require('../models/YoutubeCache');
const { cacheManager } = require('../utils/cacheManager');
const { callGroq } = require('./groqService');
const { callGemini } = require('./geminiService');

const BROKEN_VIDEO_IDS = new Set(['dGcsHMXbSOA', '8JJ1Mx1Dy3A', 'ulprqHHWlng']);
const YOUTUBE_QUOTA_CACHE_KEY = 'yt:quota:exhausted:v3';
const YOUTUBE_EXHAUSTED_KEYS_CACHE = 'yt:quota:keys:v3';
let youtubeQuotaExhaustedUntil = 0;
let youtubeQuotaReason = '';
const exhaustedApiKeyUntil = new Map();

function normalizeVideoLanguage(lang) {
  const clean = String(lang || '').trim().toLowerCase();
  return clean === 'hi' || clean === 'hindi' || clean.startsWith('hi-') ? 'hi' : 'en';
}

function getConfiguredYoutubeApiKeys() {
  const stripQuotes = (s) => String(s || '').trim().replace(/^["']|["']$/g, '').trim();
  const multi = String(process.env.YOUTUBE_API_KEYS || '')
    .split(',')
    .map(stripQuotes)
    .filter(Boolean);
  const single = stripQuotes(process.env.YOUTUBE_API_KEY || '');
  const ordered = [...multi];
  if (single && !ordered.includes(single)) ordered.push(single);
  return [...new Set(ordered)];
}

async function getExhaustedKeysSnapshot() {
  const now = Date.now();
  try {
    const cached = await cacheManager.get(YOUTUBE_EXHAUSTED_KEYS_CACHE);
    if (cached && typeof cached === 'object') {
      for (const [k, until] of Object.entries(cached)) {
        if (Number(until) > now) exhaustedApiKeyUntil.set(k, Number(until));
      }
    }
  } catch (_) {}
  for (const [k, until] of exhaustedApiKeyUntil.entries()) {
    if (until <= now) exhaustedApiKeyUntil.delete(k);
  }
  return exhaustedApiKeyUntil;
}

async function markApiKeyExhausted(apiKey, ttlSeconds = 3600) {
  if (!apiKey) return;
  const suffix = apiKey.slice(-6);
  const until = Date.now() + ttlSeconds * 1000;
  exhaustedApiKeyUntil.set(suffix, until);
  try {
    const obj = {};
    for (const [k, v] of exhaustedApiKeyUntil.entries()) {
      if (v > Date.now()) obj[k] = v;
    }
    await cacheManager.set(YOUTUBE_EXHAUSTED_KEYS_CACHE, obj, ttlSeconds);
  } catch (_) {}
}

async function isYoutubeQuotaExhausted() {
  const keys = getConfiguredYoutubeApiKeys();
  if (keys.length === 0) return true;
  if (youtubeQuotaExhaustedUntil > Date.now()) {
    const exMap = await getExhaustedKeysSnapshot();
    if (keys.every((k) => exMap.has(k.slice(-6)))) return true;
    youtubeQuotaExhaustedUntil = 0;
  }
  const exMap = await getExhaustedKeysSnapshot();
  if (keys.every((k) => exMap.has(k.slice(-6)))) {
    youtubeQuotaExhaustedUntil = Date.now() + 3600 * 1000;
    return true;
  }
  return false;
}

async function markYoutubeQuotaExhausted(reason = 'quotaExceeded', ttlSeconds = 3600) {
  const until = Date.now() + ttlSeconds * 1000;
  youtubeQuotaExhaustedUntil = until;
  youtubeQuotaReason = reason;
  for (const k of getConfiguredYoutubeApiKeys()) {
    exhaustedApiKeyUntil.set(k.slice(-6), until);
  }
  try {
    await cacheManager.set(YOUTUBE_QUOTA_CACHE_KEY, { reason, until, at: new Date().toISOString() }, ttlSeconds);
  } catch (_) {}
}

async function resetYoutubeQuotaState() {
  youtubeQuotaExhaustedUntil = 0;
  youtubeQuotaReason = '';
  exhaustedApiKeyUntil.clear();
  try {
    if (typeof cacheManager.del === 'function') {
      await cacheManager.del(YOUTUBE_QUOTA_CACHE_KEY);
      await cacheManager.del(YOUTUBE_EXHAUSTED_KEYS_CACHE);
    } else {
      await cacheManager.set(YOUTUBE_QUOTA_CACHE_KEY, { reason: '', until: 0 }, 1);
      await cacheManager.set(YOUTUBE_EXHAUSTED_KEYS_CACHE, {}, 1);
    }
  } catch (_) {}
}

function decodeHtmlEntities(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function slugPart(val, maxLen = 48) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

function buildTopicCacheKey({ skillName = '', topic = '', courseTitle = '', weekNumber = '', query = '', language = 'en' }) {
  const cleanLang = normalizeVideoLanguage(language);
  const cleanSkill = slugPart(skillName, 32);
  const cleanTopic = slugPart(topic, 56);
  const cleanCourse = slugPart(courseTitle, 32);
  const wk = weekNumber ? `w${parseInt(weekNumber, 10) || 0}` : '';

  if (cleanTopic || cleanCourse || wk) {
    return ['lesson', cleanLang, cleanCourse || 'all', wk || 'w0', cleanSkill || 'core', cleanTopic || slugPart(query, 40) || 'topic'].join(':');
  }
  return cleanSkill ? `skill:${cleanLang}:${cleanSkill}` : `q:${cleanLang}:${String(query).trim().toLowerCase()}`;
}

function safeExtractJson(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : cleaned).trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

async function runStructuredJsonPrompt(systemPrompt, userPrompt, maxTokens = 900) {
  try {
    const raw = await callGroq(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      AbortSignal.timeout(7000),
      maxTokens
    );
    const parsed = safeExtractJson(raw);
    if (parsed) return parsed;
  } catch (_) {}

  try {
    const rawGem = await callGemini(
      [{ role: 'user', parts: [{ text: userPrompt }] }],
      null,
      AbortSignal.timeout(8000),
      systemPrompt
    );
    const parsed = safeExtractJson(rawGem);
    if (parsed) return parsed;
  } catch (_) {}

  return null;
}

/**
 * Curated Fallback Registry
 * Verified, embeddable, long-form courses from world-renowned educators.
 * Used whenever YOUTUBE_API_KEY is omitted, when daily quota is exhausted,
 * or for instant zero-latency resolution.
 */
const CURATED_FALLBACK_REGISTRY = {
  react: [
    {
      videoId: 'bMknfKXIFA8',
      title: 'React Course 2024 — Full Course for Beginners',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/bMknfKXIFA8/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/bMknfKXIFA8',
      watchUrl: 'https://www.youtube.com/watch?v=bMknfKXIFA8',
    },
    {
      videoId: 'SqcY0GlETPk',
      title: 'React Tutorial for Beginners [2024]',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/SqcY0GlETPk/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/SqcY0GlETPk',
      watchUrl: 'https://www.youtube.com/watch?v=SqcY0GlETPk',
    },
    {
      videoId: 'w7ejDZ8SWv8',
      title: 'React JS Crash Course 2024',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/w7ejDZ8SWv8/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/w7ejDZ8SWv8',
      watchUrl: 'https://www.youtube.com/watch?v=w7ejDZ8SWv8',
    },
    {
      videoId: 'x4rFhThSX04',
      title: 'Learn React JS — Full Beginner’s Tutorial & Practice Projects',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/x4rFhThSX04/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/x4rFhThSX04',
      watchUrl: 'https://www.youtube.com/watch?v=x4rFhThSX04',
    },
    {
      videoId: 'LDB4uaJ87e0',
      title: 'React Crash Course',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/LDB4uaJ87e0/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/LDB4uaJ87e0',
      watchUrl: 'https://www.youtube.com/watch?v=LDB4uaJ87e0',
    },
  ],

  javascript: [
    {
      videoId: 'jS4aFq5-91M',
      title: 'JavaScript Programming — Full Course for Beginners',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/jS4aFq5-91M/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/jS4aFq5-91M',
      watchUrl: 'https://www.youtube.com/watch?v=jS4aFq5-91M',
    },
    {
      videoId: 'W6NZfCO5SIk',
      title: 'JavaScript Tutorial for Beginners: Learn JavaScript in 1 Hour',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/W6NZfCO5SIk/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/W6NZfCO5SIk',
      watchUrl: 'https://www.youtube.com/watch?v=W6NZfCO5SIk',
    },
    {
      videoId: 'hdI2bqOjy3c',
      title: 'JavaScript Crash Course For Beginners',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/hdI2bqOjy3c/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/hdI2bqOjy3c',
      watchUrl: 'https://www.youtube.com/watch?v=hdI2bqOjy3c',
    },
  ],

  typescript: [
    {
      videoId: 'BwuLxPH8IDs',
      title: 'TypeScript Course for Beginners 2024',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/BwuLxPH8IDs/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/BwuLxPH8IDs',
      watchUrl: 'https://www.youtube.com/watch?v=BwuLxPH8IDs',
    },
    {
      videoId: 'd56mG7DezGs',
      title: 'TypeScript Tutorial for Beginners',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/d56mG7DezGs/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/d56mG7DezGs',
      watchUrl: 'https://www.youtube.com/watch?v=d56mG7DezGs',
    },
    {
      videoId: 'BCg4U1FzODs',
      title: 'TypeScript Crash Course',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/BCg4U1FzODs/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/BCg4U1FzODs',
      watchUrl: 'https://www.youtube.com/watch?v=BCg4U1FzODs',
    },
  ],

  python: [
    {
      videoId: '_uQrJ0TkZlc',
      title: 'Python Tutorial for Beginners [Full Course]',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/_uQrJ0TkZlc/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/_uQrJ0TkZlc',
      watchUrl: 'https://www.youtube.com/watch?v=_uQrJ0TkZlc',
    },
    {
      videoId: 'rfscVS0vtbw',
      title: 'Learn Python — Full Course for Beginners [Tutorial]',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/rfscVS0vtbw/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/rfscVS0vtbw',
      watchUrl: 'https://www.youtube.com/watch?v=rfscVS0vtbw',
    },
    {
      videoId: 'JJmcL1N2KQs',
      title: 'Python Crash Course for Beginners',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/JJmcL1N2KQs/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/JJmcL1N2KQs',
      watchUrl: 'https://www.youtube.com/watch?v=JJmcL1N2KQs',
    },
  ],

  nodejs: [
    {
      videoId: 'Oe421EPjeBE',
      title: 'Node.js and Express.js — Full Course',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/Oe421EPjeBE/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/Oe421EPjeBE',
      watchUrl: 'https://www.youtube.com/watch?v=Oe421EPjeBE',
    },
    {
      videoId: 'TlB_eWDSMt4',
      title: 'Node.js Tutorial for Beginners: Learn Node in 1 Hour',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/TlB_eWDSMt4/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/TlB_eWDSMt4',
      watchUrl: 'https://www.youtube.com/watch?v=TlB_eWDSMt4',
    },
    {
      videoId: 'fBNz5xF-Kx4',
      title: 'Node.js Crash Course Tutorial',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/fBNz5xF-Kx4/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/fBNz5xF-Kx4',
      watchUrl: 'https://www.youtube.com/watch?v=fBNz5xF-Kx4',
    },
  ],

  html: [
    {
      videoId: 'kUMe1FH4CHE',
      title: 'HTML & CSS Full Course — Beginner to Pro',
      channelTitle: 'SuperSimpleDev',
      channelId: 'UC5JbO3H1A56kQ6t632X4V_A',
      thumbnailUrl: 'https://i.ytimg.com/vi/kUMe1FH4CHE/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/kUMe1FH4CHE',
      watchUrl: 'https://www.youtube.com/watch?v=kUMe1FH4CHE',
    },
    {
      videoId: 'mU6anWqZJcc',
      title: 'HTML Full Course — Build a Website Tutorial',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/mU6anWqZJcc/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/mU6anWqZJcc',
      watchUrl: 'https://www.youtube.com/watch?v=mU6anWqZJcc',
    },
  ],

  css: [
    {
      videoId: '1PnVor36_40',
      title: 'Learn CSS in 20 Minutes',
      channelTitle: 'Web Dev Simplified',
      channelId: 'UCFbNIlppjAuEX4znoulh-Fg',
      thumbnailUrl: 'https://i.ytimg.com/vi/1PnVor36_40/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/1PnVor36_40',
      watchUrl: 'https://www.youtube.com/watch?v=1PnVor36_40',
    },
    {
      videoId: 'OXGznpKZ_sA',
      title: 'CSS Tutorial — Zero to Hero (Complete Course)',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/OXGznpKZ_sA/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/OXGznpKZ_sA',
      watchUrl: 'https://www.youtube.com/watch?v=OXGznpKZ_sA',
    },
  ],

  mongodb: [
    {
      videoId: 'ofme2o29ngU',
      title: 'MongoDB Full Tutorial — Beginner to Advanced',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/ofme2o29ngU/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/ofme2o29ngU',
      watchUrl: 'https://www.youtube.com/watch?v=ofme2o29ngU',
    },
    {
      videoId: 'ExcRbA7fy_A',
      title: 'MongoDB Crash Course',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/ExcRbA7fy_A/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/ExcRbA7fy_A',
      watchUrl: 'https://www.youtube.com/watch?v=ExcRbA7fy_A',
    },
    {
      videoId: 'c2M-rlkkT5o',
      title: 'Learn MongoDB in 1 Hour',
      channelTitle: 'Bro Code',
      channelId: 'UC4SVo0Ue36XCfOyb5Lh1viQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/c2M-rlkkT5o/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/c2M-rlkkT5o',
      watchUrl: 'https://www.youtube.com/watch?v=c2M-rlkkT5o',
    },
  ],

  sql: [
    {
      videoId: 'HXV3zeQKqGY',
      title: 'SQL Tutorial — Full Database Course for Beginners',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/HXV3zeQKqGY/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/HXV3zeQKqGY',
      watchUrl: 'https://www.youtube.com/watch?v=HXV3zeQKqGY',
    },
    {
      videoId: '7S_tz1z_5bA',
      title: 'MySQL Tutorial for Beginners [Full Course]',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/7S_tz1z_5bA/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/7S_tz1z_5bA',
      watchUrl: 'https://www.youtube.com/watch?v=7S_tz1z_5bA',
    },
    {
      videoId: '5OdVJbNCSso',
      title: 'SQL Full Course for Beginners',
      channelTitle: 'Bro Code',
      channelId: 'UC4SVo0Ue36XCfOyb5Lh1viQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/5OdVJbNCSso/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/5OdVJbNCSso',
      watchUrl: 'https://www.youtube.com/watch?v=5OdVJbNCSso',
    },
  ],

  docker: [
    {
      videoId: 'fqMOX6JJhGo',
      title: 'Docker Tutorial for Beginners — Full Course',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/fqMOX6JJhGo/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/fqMOX6JJhGo',
      watchUrl: 'https://www.youtube.com/watch?v=fqMOX6JJhGo',
    },
    {
      videoId: 'pTFZFxd4hOI',
      title: 'Docker Tutorial for Beginners [2024]',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/pTFZFxd4hOI/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/pTFZFxd4hOI',
      watchUrl: 'https://www.youtube.com/watch?v=pTFZFxd4hOI',
    },
    {
      videoId: '3c-iBn73dDE',
      title: 'Docker Tutorial for Beginners [FULL COURSE in 3 Hours]',
      channelTitle: 'TechWorld with Nana',
      channelId: 'UCdngmbVKX1Tgre699-XLlUA',
      thumbnailUrl: 'https://i.ytimg.com/vi/3c-iBn73dDE/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/3c-iBn73dDE',
      watchUrl: 'https://www.youtube.com/watch?v=3c-iBn73dDE',
    },
    {
      videoId: 'pg19Z8LL06w',
      title: 'Docker Crash Course for Absolute Beginners',
      channelTitle: 'TechWorld with Nana',
      channelId: 'UCdngmbVKX1Tgre699-XLlUA',
      thumbnailUrl: 'https://i.ytimg.com/vi/pg19Z8LL06w/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/pg19Z8LL06w',
      watchUrl: 'https://www.youtube.com/watch?v=pg19Z8LL06w',
    },
  ],

  git: [
    {
      videoId: 'RGOj5yH7evk',
      title: 'Git and GitHub for Beginners — Crash Course',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/RGOj5yH7evk/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/RGOj5yH7evk',
      watchUrl: 'https://www.youtube.com/watch?v=RGOj5yH7evk',
    },
    {
      videoId: 'USjZcfj8yxE',
      title: 'Learn Git In 15 Minutes',
      channelTitle: 'Colt Steele',
      channelId: 'UCrqAGUPPMOdo0jfQ6grikZw',
      thumbnailUrl: 'https://i.ytimg.com/vi/USjZcfj8yxE/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/USjZcfj8yxE',
      watchUrl: 'https://www.youtube.com/watch?v=USjZcfj8yxE',
    },
    {
      videoId: 'HVsySz-h9r4',
      title: 'Git Tutorial for Beginners: Command-Line Fundamentals',
      channelTitle: 'Corey Schafer',
      channelId: 'UCCezIgC97PvUuR4_gbFUs5g',
      thumbnailUrl: 'https://i.ytimg.com/vi/HVsySz-h9r4/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/HVsySz-h9r4',
      watchUrl: 'https://www.youtube.com/watch?v=HVsySz-h9r4',
    },
  ],

  django: [
    {
      videoId: 'F5mRW0jo-U4',
      title: 'Python Django 7-Hour Course — Build a Full Project',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/F5mRW0jo-U4/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/F5mRW0jo-U4',
      watchUrl: 'https://www.youtube.com/watch?v=F5mRW0jo-U4',
    },
    {
      videoId: 'jBzwzrDvZ18',
      title: 'Python Backend Web Development Course (with Django)',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/jBzwzrDvZ18/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/jBzwzrDvZ18',
      watchUrl: 'https://www.youtube.com/watch?v=jBzwzrDvZ18',
    },
    {
      videoId: 'PtQiiknWUcI',
      title: 'Python Django 7 Hour Course',
      channelTitle: 'Traversy Media',
      channelId: 'UC29ju8bIPH5as8OGnQzwJyA',
      thumbnailUrl: 'https://i.ytimg.com/vi/PtQiiknWUcI/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/PtQiiknWUcI',
      watchUrl: 'https://www.youtube.com/watch?v=PtQiiknWUcI',
    },
  ],

  aws: [
    {
      videoId: 'SOTamWNgDKc',
      title: 'AWS Certified Cloud Practitioner Certification Course (CLF-C01)',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/SOTamWNgDKc/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/SOTamWNgDKc',
      watchUrl: 'https://www.youtube.com/watch?v=SOTamWNgDKc',
    },
    {
      videoId: 'NhDYbskXRgc',
      title: 'AWS Certified Cloud Practitioner Certification Course (CLF-C02)',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/NhDYbskXRgc/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/NhDYbskXRgc',
      watchUrl: 'https://www.youtube.com/watch?v=NhDYbskXRgc',
    },
    {
      videoId: '3hLmDS179YE',
      title: 'AWS Certified Cloud Practitioner Training — Full Course',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/3hLmDS179YE/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/3hLmDS179YE',
      watchUrl: 'https://www.youtube.com/watch?v=3hLmDS179YE',
    },
  ],

  'machine-learning': [
    {
      videoId: 'i_LwzRVP7bg',
      title: 'Machine Learning Course for Beginners',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/i_LwzRVP7bg/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/i_LwzRVP7bg',
      watchUrl: 'https://www.youtube.com/watch?v=i_LwzRVP7bg',
    },
    {
      videoId: '7eh4d6sabA0',
      title: 'Python Machine Learning Tutorial (Data Science)',
      channelTitle: 'Programming with Mosh',
      channelId: 'UCWv7vMbMWH4-V0ZXdm8crnw',
      thumbnailUrl: 'https://i.ytimg.com/vi/7eh4d6sabA0/hqdefault.jpg',
      durationCategory: 'medium',
      embedUrl: 'https://www.youtube.com/embed/7eh4d6sabA0',
      watchUrl: 'https://www.youtube.com/watch?v=7eh4d6sabA0',
    },
  ],

  cybersecurity: [
    {
      videoId: 'inWWhr5tnEA',
      title: 'Introduction to Cybersecurity — Full Course',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/inWWhr5tnEA/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/inWWhr5tnEA',
      watchUrl: 'https://www.youtube.com/watch?v=inWWhr5tnEA',
    },
    {
      videoId: 'U_P23SqJaDc',
      title: 'Cyber Security Full Course for Beginners',
      channelTitle: 'My CS',
      channelId: 'UC2x49J8v3P0X1fK3r8q0oVQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/U_P23SqJaDc/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/U_P23SqJaDc',
      watchUrl: 'https://www.youtube.com/watch?v=U_P23SqJaDc',
    },
    {
      videoId: '3Kq1MIfTWCE',
      title: 'Full Ethical Hacking Course — Network Penetration Testing',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/3Kq1MIfTWCE/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/3Kq1MIfTWCE',
      watchUrl: 'https://www.youtube.com/watch?v=3Kq1MIfTWCE',
    },
  ],

  'general-cs': [
    {
      videoId: 'zOjov-2OZ0E',
      title: 'Harvard CS50 – Full Computer Science University Course',
      channelTitle: 'freeCodeCamp.org',
      channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
      thumbnailUrl: 'https://i.ytimg.com/vi/zOjov-2OZ0E/hqdefault.jpg',
      durationCategory: 'long',
      embedUrl: 'https://www.youtube.com/embed/zOjov-2OZ0E',
      watchUrl: 'https://www.youtube.com/watch?v=zOjov-2OZ0E',
    },
  ],
};

// Aliases mapping common skill variations to canonical registry keys
const SKILL_ALIASES = {
  'react.js': 'react',
  reactjs: 'react',
  'react-native': 'react',
  'node.js': 'nodejs',
  node: 'nodejs',
  express: 'nodejs',
  'express.js': 'nodejs',
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  html5: 'html',
  css3: 'css',
  tailwind: 'css',
  'tailwind-css': 'css',
  postgres: 'sql',
  postgresql: 'sql',
  mysql: 'sql',
  sqlite: 'sql',
  mongo: 'mongodb',
  k8s: 'docker',
  kubernetes: 'docker',
  github: 'git',
  ml: 'machine-learning',
  ai: 'machine-learning',
  'data-science': 'machine-learning',
  security: 'cybersecurity',
};

/**
 * Normalize skill name to canonical registry key
 */
function normalizeSkillKey(raw) {
  if (!raw) return 'general-cs';
  const clean = String(raw).toLowerCase().trim().replace(/\s+/g, '-');
  if (SKILL_ALIASES[clean]) return SKILL_ALIASES[clean];
  if (CURATED_FALLBACK_REGISTRY[clean]) return clean;

  // Word-token match check (prevents e.g. 'github-actions' matching 'git')
  const tokens = new Set(clean.split('-').filter(Boolean));
  for (const key of Object.keys(CURATED_FALLBACK_REGISTRY)) {
    const keyTokens = key.split('-');
    if (keyTokens.every((kt) => tokens.has(kt))) return key;
  }
  return 'general-cs';
}

function hasSpecificCuratedMatch(rawSkill, rawQuery = '') {
  const candidates = [rawSkill, rawQuery].filter(Boolean);
  for (const raw of candidates) {
    const clean = String(raw).toLowerCase().trim().replace(/\s+/g, '-');
    if (!clean) continue;
    if (clean === 'general-cs' || clean === 'computer-science' || clean === 'cs50') return true;
    if (normalizeSkillKey(clean) !== 'general-cs') return true;
  }
  return false;
}

/**
 * Synchronous curated video lookup — returns verified fallback masterclass
 */
function resolveCuratedSync(skillName) {
  const key = normalizeSkillKey(skillName);
  const list = CURATED_FALLBACK_REGISTRY[key] || CURATED_FALLBACK_REGISTRY['general-cs'];
  return {
    video: list[0],
    alternatives: list.slice(1),
    all: list,
    source: 'curated_registry',
  };
}

function cleanSearchTopic(raw = '') {
  return String(raw || '')
    .replace(/^(lecture|lab|workshop|project|quiz|sprint)\s*[:\-–—]\s*/i, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[—–|/&,+:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 7)
    .join(' ');
}

async function generateLessonSearchPlan({ skillName = '', topic = '', taskDescription = '', courseTitle = '', weekNumber = '', language = 'en' }) {
  const lang = normalizeVideoLanguage(language);
  const focusLabel = topic || skillName || 'Core Competency';
  const cleanFocus = cleanSearchTopic(focusLabel) || cleanSearchTopic(skillName) || 'Programming';
  const wkNum = parseInt(weekNumber, 10) || 1;
  const levelLabel = wkNum <= 1 ? 'Beginner Foundation' : wkNum === 2 ? 'Beginner to Intermediate' : 'Intermediate Applied';
  const baseQuery = `${skillName && !cleanFocus.toLowerCase().includes(skillName.toLowerCase()) ? cleanSearchTopic(skillName) + ' ' : ''}${cleanFocus}`
    .trim()
    .split(/\s+/)
    .slice(0, 8)
    .join(' ');
  const deterministicQuery = lang === 'hi'
    ? `${baseQuery} tutorial in hindi`.trim()
    : `${baseQuery} ${wkNum <= 1 ? 'for beginners' : 'tutorial'}`.trim();
  const deterministicPlan = {
    searchQuery: deterministicQuery,
    lessonOverview: lang === 'hi'
      ? `[${levelLabel} · Hindi Track] Step-by-step explanation of ${focusLabel} for ${courseTitle || 'your career track'} (Week ${wkNum}), covering beginner basics through practical implementation.`
      : `[${levelLabel}] Structured step-by-step explanation of ${focusLabel} for ${courseTitle || 'your career track'} (Week ${wkNum}). Starts from clear beginner fundamentals and builds cleanly into practical intermediate application.`,
    partFocuses: [
      `Beginner Foundation: Core concepts & why ${focusLabel} matters`,
      `Intermediate Walkthrough: Step-by-step workflow & real examples for ${focusLabel}`,
      `Applied Best Practices: Common beginner pitfalls & production tips for ${focusLabel}`,
    ],
  };

  const sysPrompt = 'You are an expert curriculum designer teaching students step-by-step from Beginner to Intermediate level. Output strictly valid JSON with no markdown commentary.';
  const langInstruction = lang === 'hi'
    ? 'broad, popular 3 to 5 word YouTube search query finding clear educational tutorials IN HINDI (include "in hindi", never write "shorts" or obscure academic jargon)'
    : 'broad, popular 3 to 5 word YouTube search query finding clear educational tutorials IN ENGLISH on this core skill (never write "shorts" or obscure academic jargon)';
  const usrPrompt = `Course: ${courseTitle || 'Career Roadmap'}
Week: ${wkNum} (${levelLabel})
Target Video Language: ${lang === 'hi' ? 'Hindi' : 'English'}
Canonical Skill: ${cleanSearchTopic(skillName) || 'General'}
Core Topic: ${cleanFocus}
Task Context: ${cleanSearchTopic(taskDescription) || 'Beginner to intermediate practical tutorial.'}

Return JSON strictly in this schema:
{
  "searchQuery": "${langInstruction}",
  "lessonOverview": "2-3 clear sentences explaining this topic in plain language from beginner foundation to practical intermediate usage in ${courseTitle || 'real work'}",
  "partFocuses": [
    "Part 1 short focus: Beginner mental model & core concepts",
    "Part 2 short focus: Intermediate step-by-step walkthrough & real example",
    "Part 3 short focus: Applied best practices & common mistakes to avoid"
  ]
}`;

  const ai = await runStructuredJsonPrompt(sysPrompt, usrPrompt, 450);
  if (!ai || typeof ai.searchQuery !== 'string' || ai.searchQuery.trim().length < 4) {
    return deterministicPlan;
  }
  let sq = ai.searchQuery.trim().slice(0, 120);
  if (lang === 'hi' && !/\bhindi\b|हिन्दी|हिंदी/i.test(sq)) {
    sq = `${sq} in hindi`.slice(0, 120);
  }
  return {
    searchQuery: sq,
    lessonOverview: typeof ai.lessonOverview === 'string' && ai.lessonOverview.trim() ? ai.lessonOverview.trim() : deterministicPlan.lessonOverview,
    partFocuses: Array.isArray(ai.partFocuses) && ai.partFocuses.length >= 2 ? ai.partFocuses.slice(0, 3) : deterministicPlan.partFocuses,
  };
}

async function assignAndAnnotateVideoParts(candidates, { skillName, topic, taskDescription, courseTitle, weekNumber, lessonPlan, language = 'en' }) {
  const lang = normalizeVideoLanguage(language);
  const OFF_TOPIC_NOISE_RE = /\b(valorant|bgmi|pubg|free\s*fire|fortnite|minecraft|afk\s+ban|jio\s+family|recharge\s+kaise|mother[-\s]?in[-\s]?law|dinning\s+table|dining\s+table|hindi\s+vlog|page\s+borders?|dream\s+life|life['’]?s\s+direction|getonepercent|free\s+for\s+\d+\s+years|iphone\s+ipad\s+hack|8k\s+hdr|immunodiffusion|standard\s+curve|unknown\s+conc|झूठी\s+पहचान|सच्चा\s+बदला)\b/i;
  const filtered = (candidates || []).filter((v) => {
    const t = String(v.title || '');
    const tl = t.toLowerCase();
    const combined = `${t} ${v.snippetDescription || ''}`;
    return (
      v.videoId &&
      !BROKEN_VIDEO_IDS.has(v.videoId) &&
      !tl.includes('#shorts') &&
      !tl.includes('#short') &&
      !/\bshorts\b/i.test(t) &&
      !OFF_TOPIC_NOISE_RE.test(combined)
    );
  });
  const OTHER_REGIONAL_RE = /\b(in\s+telugu|in\s+tamil|in\s+marathi|in\s+bengali|in\s+bangla|in\s+urdu|in\s+kannada|in\s+malayalam|in\s+punjabi|in\s+gujarati|in\s+odia|telugu|tamil|kannada|malayalam|bengali|bangla|marathi|punjabi|gujarati|odia|oriya|assamese|nasıl\s+yapılır|optimizasyon)\b/i;
  const HINDI_RE = /\b(in\s+hindi|hindi|hinglish)\b|\(hindi\)|हिंदी|हिन्दी|अध्याय|में/i;
  let orderedFiltered = filtered;
  if (lang === 'hi') {
    const cleanNonOther = filtered.filter((v) => !OTHER_REGIONAL_RE.test(`${v.title || ''} ${v.snippetDescription || ''}`));
    const hindiMatches = cleanNonOther.filter((v) => HINDI_RE.test(`${v.title || ''} ${v.snippetDescription || ''}`));
    const remaining = cleanNonOther.filter((v) => !HINDI_RE.test(`${v.title || ''} ${v.snippetDescription || ''}`));
    orderedFiltered = hindiMatches.length > 0 ? [...hindiMatches, ...remaining] : cleanNonOther;
  } else {
    const REG_LANG_RE = /\b(in\s+hindi|in\s+telugu|in\s+tamil|in\s+marathi|in\s+bengali|in\s+bangla|in\s+urdu|in\s+kannada|in\s+malayalam|in\s+punjabi|in\s+gujarati|hindi|hinglish|bangla|bengali|telugu|tamil|kannada|malayalam|nasıl\s+yapılır)\b|\(hindi\)|हिंदी|हिन्दी/i;
    const englishOnly = filtered.filter((v) => !REG_LANG_RE.test(v.title || ''));
    orderedFiltered = englishOnly.length > 0
      ? englishOnly
      : filtered;
  }
  const pool = orderedFiltered;
  const topCandidates = pool.slice(0, 10);
  if (topCandidates.length === 0) return [];

  const ROLE_DEFAULTS = [
    { role: 'concept', label: 'Part 1 · Beginner Foundation & Concept' },
    { role: 'practice', label: 'Part 2 · Intermediate Walkthrough & Examples' },
    { role: 'pitfalls', label: 'Part 3 · Applied Best Practices & Pitfalls' },
  ];

  const compactCandidates = topCandidates.map((v, idx) => ({
    idx,
    videoId: v.videoId,
    title: v.title,
    channel: v.channelTitle,
    snippet: (v.snippetDescription || '').slice(0, 140),
  }));

  const sysPrompt = 'You are a strict senior technical instructor curating exact-topic tutorials for a student weekly lesson. Reject off-topic, clickbait, gaming, drama, salary-gossip, vlog, and wrong-language videos. Return ONLY valid JSON.';
  const usrPrompt = `Select the best 1, 2, or 3 DISTINCT videos from the candidates below to teach:
Course: ${courseTitle || 'Career Track'} | Week ${weekNumber || 1}
Skill: ${skillName || 'Core'}
Task Topic: ${topic || skillName}
Task Goal: ${taskDescription || 'Learn and apply this weekly topic accurately.'}
Required Audio Language: ${lang === 'hi' ? 'Hindi / Hinglish (or clear English technical fallback ONLY if directly on-topic; NEVER Bangla/Malayalam/Tamil/Telugu/Turkish)' : 'English ONLY (reject Hindi/regional-language videos)'}

Candidates:
${JSON.stringify(compactCandidates)}

Rules:
- STRICT RELEVANCE: Only select videos that genuinely teach "${topic || skillName}" (or a very closely related core prerequisite). NEVER pick lifestyle vlogs, gaming/Valorant clips, telecom recharges, dramas, motivational speeches, salary videos, or unrelated subjects (biology, chemistry, etc.).
- If NO candidates are genuinely relevant, return { "selected": [] }.
- Choose up to 3 DISTINCT idx values ordered progressively from Beginner to Intermediate: [Part 1: Beginner Foundation & Concept, Part 2: Intermediate Walkthrough & Real Examples, Part 3: Applied Best Practices & Pitfalls].
- For each chosen part, write a clear, detailed 2-3 sentence beginner-to-intermediate explanation connecting the video to "${topic || skillName}" and 3 crisp actionable takeaways.

Return JSON strictly:
{
  "selected": [
    {
      "idx": 0,
      "partNumber": 1,
      "lessonRoleLabel": "Part 1 · Concept & Mental Model",
      "explanationNotes": "2 sentences explaining how this video covers this week's topic.",
      "keyTakeaways": ["Takeaway 1", "Takeaway 2", "Takeaway 3"]
    }
  ]
}`;

  const aiRank = await runStructuredJsonPrompt(sysPrompt, usrPrompt, 900);
  const chosenIndices = new Set();
  const parts = [];

  if (aiRank && Array.isArray(aiRank.selected)) {
    for (const item of aiRank.selected) {
      const i = Number(item?.idx);
      if (!Number.isInteger(i) || i < 0 || i >= topCandidates.length || chosenIndices.has(i)) continue;
      chosenIndices.add(i);
      const base = topCandidates[i];
      const partIdx = parts.length;
      const def = ROLE_DEFAULTS[partIdx] || ROLE_DEFAULTS[ROLE_DEFAULTS.length - 1];
      parts.push({
        ...base,
        partNumber: partIdx + 1,
        lessonRole: def.role,
        lessonRoleLabel: item.lessonRoleLabel || def.label,
        lessonOverview: lessonPlan.lessonOverview,
        explanationNotes: item.explanationNotes || `Explains ${topic || skillName} cleanly for Week ${weekNumber || 1}.`,
        keyTakeaways: Array.isArray(item.keyTakeaways) && item.keyTakeaways.length > 0
          ? item.keyTakeaways.slice(0, 4)
          : lessonPlan.partFocuses,
      });
      if (parts.length >= 3) break;
    }
  }

  // Only use deterministic fallback when AI itself failed to respond (not when AI intentionally rejected all candidates with [])
  if (parts.length === 0 && !(aiRank && Array.isArray(aiRank.selected))) {
    const count = Math.min(3, topCandidates.length);
    for (let i = 0; i < count; i++) {
      const def = ROLE_DEFAULTS[i] || ROLE_DEFAULTS[ROLE_DEFAULTS.length - 1];
      parts.push({
        ...topCandidates[i],
        partNumber: i + 1,
        lessonRole: def.role,
        lessonRoleLabel: def.label,
        lessonOverview: lessonPlan.lessonOverview,
        explanationNotes: `${lessonPlan.partFocuses[i] || lessonPlan.lessonOverview}`,
        keyTakeaways: lessonPlan.partFocuses,
      });
    }
  }

  return parts;
}

/**
 * Search YouTube Data API v3 or return cached / curated videos
 *
 * @param {string} query Search terms (e.g. "React Hooks Tutorial")
 * @param {object} options
 * @param {string} [options.skillName] Associated skill identifier
 * @param {string} [options.topic] Specific task/week topic
 * @param {string} [options.taskDescription] Specific weekly learning goal
 * @param {string} [options.courseTitle] Career course title
 * @param {number|string} [options.weekNumber] Roadmap week number
 * @param {number} [options.maxResults=5] Number of results requested (1-10)
 * @returns {Promise<{videos: Array, parts?: Array, alternatives?: Array, lessonOverview?: string, source: string, isCached: boolean}>}
 */
async function searchYouTubeVideos(query, options = {}) {
  const language = normalizeVideoLanguage(options.language);
  const skillName = options.skillName ? String(options.skillName).trim().toLowerCase() : '';
  const topic = options.topic ? String(options.topic).trim() : '';
  const courseTitle = options.courseTitle ? String(options.courseTitle).trim() : '';
  const weekNumber = options.weekNumber || '';
  const taskDescription = options.taskDescription ? String(options.taskDescription).trim() : '';
  const maxResults = Math.min(Math.max(parseInt(options.maxResults, 10) || 5, 1), 10);
  const hasTopicContext = Boolean(topic || courseTitle || weekNumber);
  const cacheKey = buildTopicCacheKey({ skillName, topic, courseTitle, weekNumber, query, language });

  return await cacheManager.wrap(`yt:v3:${cacheKey}:${maxResults}`, 3600, async () => {
    // 1. Try to read live API results from DB cache (never return old static curated_registry records)
    try {
      const cached = await YoutubeCache.findOne({ queryKey: cacheKey });
      if (cached && cached.source !== 'curated_registry' && cached.videos && cached.videos.length > 0) {
        const activeVideos = cached.videos.filter((v) => v && v.isActive !== false && v.videoId && !BROKEN_VIDEO_IDS.has(v.videoId));
        if (activeVideos.length > 0) {
          const cachedParts = activeVideos.filter((v) => v.partNumber);
          const parts = cachedParts.length > 0 ? cachedParts : activeVideos.slice(0, 3);
          const partIds = new Set(parts.map((p) => p.videoId));
          const cachedAlts = activeVideos.filter((v) => !partIds.has(v.videoId));
          return {
            videos: activeVideos.slice(0, maxResults),
            parts,
            alternatives: cachedAlts,
            language,
            lessonOverview: activeVideos[0]?.lessonOverview || '',
            source: cached.source || 'cache',
            isCached: true,
          };
        }
      }
    } catch (dbErr) {
      console.warn('[YouTubeService] Cache lookup error:', dbErr.message);
    }

    const lessonPlan = hasTopicContext
      ? await generateLessonSearchPlan({
          skillName,
          topic: topic || query,
          taskDescription,
          courseTitle,
          weekNumber,
          language,
        })
      : {
          searchQuery: `${query || skillName} ${language === 'hi' ? 'tutorial in hindi' : 'tutorial explained'}`.trim(),
          lessonOverview: `Focused ${language === 'hi' ? 'Hindi' : 'English'} explanation for ${query || skillName}.`,
          partFocuses: [
            `Core fundamentals of ${query || skillName}`,
            `Practical walkthrough of ${query || skillName}`,
            `Best practices & common errors`,
          ],
        };

    const comingSoonResponse = (reason = 'coming_soon') => ({
      videos: [],
      parts: [],
      alternatives: [],
      language,
      comingSoon: true,
      comingSoonReason: reason,
      comingSoonLabel: 'Coming Soon',
      comingSoonMessage: reason === 'quota_exceeded'
        ? `${language === 'hi' ? 'Hindi' : 'English'} video lessons for "${topic || skillName || query || 'this weekly topic'}" are coming soon once daily YouTube sync refreshes.`
        : `${language === 'hi' ? 'Hindi' : 'English'} video lessons for "${topic || skillName || query || 'this weekly topic'}" are coming soon.`,
      lessonOverview: lessonPlan.lessonOverview,
      searchQueryUsed: lessonPlan.searchQuery,
      source: 'coming_soon',
      isCached: false,
    });

    // 2. Query YouTube Data API v3 with automatic multi-key failover (strict Coming Soon if all keys exhausted)
    const apiKeys = getConfiguredYoutubeApiKeys();
    if (apiKeys.length === 0) {
      return comingSoonResponse('api_key_missing');
    }
    if (await isYoutubeQuotaExhausted()) {
      return comingSoonResponse('quota_exceeded');
    }

    const exMap = await getExhaustedKeysSnapshot();
    const availableKeys = apiKeys.filter((k) => !exMap.has(k.slice(-6)));
    if (availableKeys.length === 0) {
      await markYoutubeQuotaExhausted('all_keys_exhausted');
      return comingSoonResponse('quota_exceeded');
    }

    const fetchLimit = hasTopicContext ? 10 : maxResults;
    const mapYtItems = (items = []) => items
      .filter((item) => item.id && item.id.videoId && !BROKEN_VIDEO_IDS.has(item.id.videoId))
      .map((item) => {
        const vid = item.id.videoId;
        return {
          videoId: vid,
          title: decodeHtmlEntities(item.snippet.title),
          channelTitle: decodeHtmlEntities(item.snippet.channelTitle || 'Verified Educator'),
          channelId: item.snippet.channelId || '',
          language,
          snippetDescription: decodeHtmlEntities(item.snippet.description || ''),
          thumbnailUrl:
            item.snippet.thumbnails?.high?.url ||
            item.snippet.thumbnails?.medium?.url ||
            `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          durationCategory: 'medium',
          embedUrl: `https://www.youtube.com/embed/${vid}`,
          watchUrl: `https://www.youtube.com/watch?v=${vid}`,
          publishedAt: item.snippet.publishedAt ? new Date(item.snippet.publishedAt) : null,
        };
      });

    const buildSearchUrl = (qStr, key) => {
      const p = new URLSearchParams({
        part: 'snippet',
        q: qStr,
        type: 'video',
        videoEmbeddable: 'true',
        order: 'relevance',
        relevanceLanguage: language,
        safeSearch: 'moderate',
        maxResults: String(fetchLimit),
        key,
      });
      if (!hasTopicContext) {
        p.set('videoDuration', 'medium');
      }
      return `https://www.googleapis.com/youtube/v3/search?${p.toString()}`;
    };

    for (const activeKey of availableKeys) {
      try {
        const response = await fetch(buildSearchUrl(lessonPlan.searchQuery, activeKey));
        if (response.ok) {
          const json = await response.json();
          let rawCandidates = mapYtItems(json.items || []);

          if (rawCandidates.length === 0 && hasTopicContext) {
            const broadSkill = cleanSearchTopic(skillName) || cleanSearchTopic(courseTitle) || cleanSearchTopic(topic || query);
            const fallbackQ = `${broadSkill} ${language === 'hi' ? 'tutorial in hindi' : 'tutorial'}`.trim();
            if (fallbackQ && fallbackQ.toLowerCase() !== lessonPlan.searchQuery.toLowerCase()) {
              const fbRes = await fetch(buildSearchUrl(fallbackQ, activeKey));
              if (fbRes.ok) {
                const fbJson = await fbRes.json();
                rawCandidates = mapYtItems(fbJson.items || []);
              }
            }
          }

          if (rawCandidates.length > 0) {
            const parts = await assignAndAnnotateVideoParts(rawCandidates, {
              skillName,
              topic: topic || query,
              taskDescription,
              courseTitle,
              weekNumber,
              lessonPlan,
              language,
            });
            if (parts.length > 0) {
              const usedIds = new Set(parts.map((p) => p.videoId));
              const remainingAlts = rawCandidates.filter((c) => !usedIds.has(c.videoId));
              const combined = [...parts, ...remainingAlts];

              YoutubeCache.findOneAndUpdate(
                { queryKey: cacheKey },
                {
                  queryKey: cacheKey,
                  skillName: skillName || slugPart(topic || query, 40),
                  videos: combined,
                  source: `youtube_ai_multipart_${language}`,
                  createdAt: new Date(),
                },
                { upsert: true, new: true }
              ).catch((saveErr) => console.warn('[YouTubeService] Failed to cache API results:', saveErr.message));

              return {
                videos: combined.slice(0, maxResults),
                parts,
                alternatives: remainingAlts,
                language,
                lessonOverview: lessonPlan.lessonOverview,
                searchQueryUsed: lessonPlan.searchQuery,
                source: `youtube_ai_multipart_${language}`,
                isCached: false,
              };
            }
          }
          return comingSoonResponse('no_embeddable_match');
        } else {
          const errText = await response.text();
          console.warn(`[YouTubeService] YouTube API key ...${activeKey.slice(-4)} responded ${response.status}: ${errText.slice(0, 140)}`);
          if (
            response.status === 400 ||
            response.status === 403 ||
            response.status === 429 ||
            /quotaExceeded|dailyLimitExceeded|rateLimitExceeded|keyInvalid|API key not valid/i.test(errText)
          ) {
            await markApiKeyExhausted(activeKey);
            continue;
          }
          return comingSoonResponse('api_error');
        }
      } catch (apiErr) {
        console.warn('[YouTubeService] YouTube Data API request failed:', apiErr.message);
        return comingSoonResponse('network_error');
      }
    }

    await markYoutubeQuotaExhausted('all_keys_exhausted');
    return comingSoonResponse('quota_exceeded');
  });
}

/**
 * Resolve the top multi-part video playlist and alternatives for a roadmap task
 *
 * @param {string} skillName Competency name (e.g. "React", "Docker", "Python")
 * @param {string} [topic] Specific sub-topic (e.g. "Hooks", "State", "CI/CD")
 * @param {object} [context] Optional { courseTitle, weekNumber, taskDescription }
 * @returns {Promise<{video: object, parts: Array, alternatives: Array, lessonOverview: string, source: string, isCached: boolean}>}
 */
async function resolveVideoForTask(skillName, topic = '', context = {}) {
  const language = normalizeVideoLanguage(context.language);
  const query = topic ? `${skillName || ''} ${topic}`.trim() : (skillName || '');
  const result = await searchYouTubeVideos(query, {
    skillName,
    topic,
    courseTitle: context.courseTitle || '',
    weekNumber: context.weekNumber || '',
    taskDescription: context.taskDescription || '',
    language,
    maxResults: 8,
  });

  if (!result.comingSoon && result.videos && result.videos.length > 0) {
    const parts = (result.parts && result.parts.length > 0) ? result.parts : result.videos.slice(0, 3);
    const primary = parts[0] || result.videos[0];
    const partIds = new Set(parts.map((p) => p.videoId));
    const alts = (result.alternatives && result.alternatives.length > 0)
      ? result.alternatives
      : result.videos.filter((v) => v.videoId !== primary.videoId && !partIds.has(v.videoId));

    const resObj = {
      video: primary,
      parts,
      alternatives: alts,
      language,
      comingSoon: false,
      lessonOverview: result.lessonOverview || primary.lessonOverview || '',
      searchQueryUsed: result.searchQueryUsed || query,
      source: result.source,
      isCached: result.isCached || false,
    };
    return context.excludeVideoIds ? deduplicateResolvedForCourse(resObj, context.excludeVideoIds) : resObj;
  }

  return {
    video: null,
    parts: [],
    alternatives: [],
    language,
    comingSoon: true,
    comingSoonReason: result.comingSoonReason || 'coming_soon',
    comingSoonLabel: 'Coming Soon',
    comingSoonMessage: result.comingSoonMessage || `${language === 'hi' ? 'Hindi' : 'English'} video lessons for "${topic || skillName || 'this weekly topic'}" are coming soon.`,
    lessonOverview: result.lessonOverview || `Focused explanation for ${topic || skillName || 'this weekly topic'}. Video walkthroughs are coming soon.`,
    searchQueryUsed: result.searchQueryUsed || query,
    source: 'coming_soon',
    isCached: false,
  };
}

/**
 * Promote an unused videoId to primary (Part 1) when an earlier task in the same course already used parts[0]
 */
function deduplicateResolvedForCourse(resolved, excludeVideoIds) {
  if (!resolved || resolved.comingSoon || !excludeVideoIds) return resolved;
  const used = excludeVideoIds instanceof Set
    ? excludeVideoIds
    : (excludeVideoIds instanceof Map ? new Set(excludeVideoIds.keys()) : new Set(excludeVideoIds));
  const rawPool = [...(resolved.parts || []), ...(resolved.alternatives || [])];
  if (resolved.video && !rawPool.some((v) => v?.videoId === resolved.video.videoId)) {
    rawPool.unshift(resolved.video);
  }

  const seen = new Set();
  const uniquePool = [];
  for (const v of rawPool) {
    if (!v || !v.videoId || BROKEN_VIDEO_IDS.has(v.videoId) || seen.has(v.videoId)) continue;
    seen.add(v.videoId);
    uniquePool.push(v);
  }
  if (uniquePool.length === 0) return resolved;

  const firstUnusedIdx = uniquePool.findIndex((v) => !used.has(v.videoId));
  if (firstUnusedIdx > 0) {
    const [picked] = uniquePool.splice(firstUnusedIdx, 1);
    uniquePool.unshift(picked);
  }

  const ROLE_DEFAULTS = [
    { role: 'concept', label: 'Part 1 · Beginner Foundation & Concept' },
    { role: 'practice', label: 'Part 2 · Intermediate Walkthrough & Examples' },
    { role: 'pitfalls', label: 'Part 3 · Applied Best Practices & Pitfalls' },
  ];
  const parts = uniquePool.slice(0, 3).map((v, idx) => ({
    ...v,
    partNumber: idx + 1,
    lessonRole: ROLE_DEFAULTS[idx]?.role || 'pitfalls',
    lessonRoleLabel: ROLE_DEFAULTS[idx]?.label || `Part ${idx + 1}`,
    lessonOverview: v.lessonOverview || resolved.lessonOverview || '',
    explanationNotes: v.explanationNotes || resolved.lessonOverview || '',
    keyTakeaways: Array.isArray(v.keyTakeaways) ? v.keyTakeaways : [],
  }));

  return {
    ...resolved,
    video: parts[0],
    parts,
    alternatives: uniquePool.slice(parts.length),
  };
}

/**
 * Attach resolved multi-part video metadata (or Coming Soon status) onto a RoadmapTask object
 */
function applyResolvedVideoToTask(task, resolved) {
  if (!task) return task;
  const language = normalizeVideoLanguage(resolved?.language || task.resource?.videoLanguage);
  const existingResource =
    task.resource && typeof task.resource === 'object' && !Array.isArray(task.resource)
      ? { ...task.resource }
      : {};

  if (!resolved || resolved.comingSoon || !resolved.video || !resolved.video.videoId) {
    task.isVideoTask = false;
    delete existingResource.videoId;
    delete existingResource.videoUrl;
    delete existingResource.embedUrl;
    delete existingResource.videoTitle;
    delete existingResource.parts;
    delete existingResource.partsCount;
    delete existingResource.alternatives;
    task.resource = {
      ...existingResource,
      videoLanguage: language,
      videoStatus: 'coming_soon',
      comingSoonReason: resolved?.comingSoonReason || 'quota_exceeded',
      comingSoonMessage:
        resolved?.comingSoonMessage ||
        `${language === 'hi' ? 'Hindi' : 'English'} video lessons for "${task.title || 'this weekly topic'}" are coming soon.`,
      lessonOverview: resolved?.lessonOverview || existingResource.lessonOverview || task.description || '',
    };
    return task;
  }

  const primary = resolved.video;
  const parts = (Array.isArray(resolved.parts) && resolved.parts.length > 0 ? resolved.parts : [primary]).slice(0, 3);
  const alts = Array.isArray(resolved.alternatives) ? resolved.alternatives.slice(0, 4) : [];

  task.isVideoTask = true;
  task.resource = {
    ...existingResource,
    videoLanguage: language,
    videoStatus: 'ready',
    videoId: primary.videoId,
    videoUrl: primary.watchUrl || `https://www.youtube.com/watch?v=${primary.videoId}`,
    embedUrl: primary.embedUrl || `https://www.youtube.com/embed/${primary.videoId}`,
    videoTitle: primary.title,
    channelTitle: primary.channelTitle || 'Verified Educator',
    thumbnailUrl: primary.thumbnailUrl || `https://i.ytimg.com/vi/${primary.videoId}/hqdefault.jpg`,
    partsCount: parts.length,
    parts,
    alternatives: alts,
    lessonOverview: resolved.lessonOverview || primary.lessonOverview || existingResource.lessonOverview || '',
    searchQueryUsed: resolved.searchQueryUsed || '',
    source: resolved.source || `youtube_ai_multipart_${language}`,
  };
  return task;
}

/**
 * Automatically pre-assign topic-matched YouTube videos (or Coming Soon status) across roadmap tasks
 */
async function autoAssignVideosForTasks(tasks = [], { courseTitle = '', language = 'en', concurrency = 3, onlyMissing = true, persistFn = null } = {}) {
  if (!Array.isArray(tasks) || tasks.length === 0) return tasks;
  const normLang = normalizeVideoLanguage(language);

  const queue = tasks.filter((t) => {
    if (!t) return false;
    if (!onlyMissing) return true;
    const st = t.resource?.videoStatus;
    const langMatch = !t.resource?.videoLanguage || t.resource.videoLanguage === normLang;
    return (!langMatch) || (st !== 'ready' && st !== 'coming_soon' && !t.resource?.videoId);
  });

  if (queue.length === 0) return tasks;

  const usedCourseVideoIds = new Set(
    tasks.filter((t) => t?.resource?.videoLanguage === normLang).map((t) => t?.resource?.videoId).filter(Boolean)
  );

  let cursor = 0;
  const workerCount = Math.min(Math.max(concurrency, 1), queue.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < queue.length) {
      const idx = cursor++;
      const task = queue[idx];
      try {
        const skillParam = task.skillName || task.skill?.name || task.title || '';
        let resolved = await resolveVideoForTask(skillParam, task.title || '', {
          courseTitle,
          weekNumber: task.weekNumber || '',
          taskDescription: task.description || '',
          language: normLang,
          excludeVideoIds: usedCourseVideoIds,
        });
        resolved = deduplicateResolvedForCourse(resolved, usedCourseVideoIds);
        if (resolved?.video?.videoId) {
          usedCourseVideoIds.add(resolved.video.videoId);
        }
        applyResolvedVideoToTask(task, resolved);
        if (typeof persistFn === 'function') {
          await persistFn(task);
        }
      } catch (err) {
        console.warn(`[YouTubeService] Auto-assign warning for "${task.title}":`, err.message);
      }
    }
  });

  await Promise.all(workers);
  return tasks;
}

module.exports = {
  searchYouTubeVideos,
  resolveVideoForTask,
  resolveCuratedSync,
  assignAndAnnotateVideoParts,
  normalizeSkillKey,
  normalizeVideoLanguage,
  isYoutubeQuotaExhausted,
  markYoutubeQuotaExhausted,
  resetYoutubeQuotaState,
  applyResolvedVideoToTask,
  autoAssignVideosForTasks,
  deduplicateResolvedForCourse,
  buildTopicCacheKey,
  CURATED_FALLBACK_REGISTRY,
};
