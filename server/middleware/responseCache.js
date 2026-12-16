/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * middleware/responseCache.js — Multi-Cloud HTTP Response Cache Middleware
 *
 * Uses cacheManager (L1 In-Memory LRU + L2 Distributed Upstash Redis) so
 * responses cached on Render, AWS Lambda, AWS Amplify, or Firebase Cloud Functions
 * are shared across the cluster and emit CDN/browser Cache-Control headers.
 */
const { cacheManager } = require('../utils/cacheManager');

function buildHttpCacheKey(req) {
  const pathKey = `${req.baseUrl || ''}${req.path || ''}` || req.originalUrl.split('?')[0];
  const entries = Object.entries(req.query || {}).sort(([a], [b]) => a.localeCompare(b));
  const qs = entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : '';
  return `http:${pathKey}${qs}`;
}

/**
 * Express middleware caching successful 200 JSON responses in L1 + Redis L2.
 *
 * @param {number} ttlSec - Server L1/Redis TTL in seconds
 * @param {Object} options - { browserMaxAgeSec, swrSec }
 */
function responseCache(ttlSec = 300, options = {}) {
  const browserMaxAge = typeof options.browserMaxAgeSec === 'number'
    ? options.browserMaxAgeSec
    : Math.min(ttlSec, 120);
  const swrSec = typeof options.swrSec === 'number' ? options.swrSec : ttlSec;
  const cacheControlHeader = `public, max-age=${browserMaxAge}, stale-while-revalidate=${swrSec}`;

  return async function responseCacheMiddleware(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }
    if (req.headers.authorization || req.query?._nocache === '1') {
      return next();
    }

    const cacheKey = buildHttpCacheKey(req);

    try {
      const cached = await cacheManager.getAsync(cacheKey);
      if (cached !== null) {
        res.setHeader('X-Cache', 'HIT');
        res.setHeader('Cache-Control', cacheControlHeader);
        return res.status(200).json(cached);
      }
    } catch (_) {
      // Degrade cleanly to origin computation on cache read error
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode === 200 && body && body.success !== false) {
        cacheManager.set(cacheKey, body, ttlSec);
        if (!res.headersSent) {
          res.setHeader('X-Cache', 'MISS');
          res.setHeader('Cache-Control', cacheControlHeader);
        }
      }
      return originalJson(body);
    };

    return next();
  };
}

module.exports = {
  responseCache,
  buildHttpCacheKey,
};
