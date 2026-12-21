/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * utils/jwtRevocation.js — Distributed JWT Revocation via Upstash Redis
 *
 * Shares revoked token hashes and per-user revocation timestamps across
 * Render, AWS Amplify Gen 3, and AWS Lambda via cacheManager (L1 + L2 Redis).
 */

const crypto = require('crypto');
const { cacheManager } = require('./cacheManager');

const DEFAULT_JWT_TTL_SEC = 86400; // 24 hours
const REST_TIMEOUT_MS = 1200;

function getUpstashRestConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

async function upstashRestGet(fullKey) {
  const cfg = getUpstashRestConfig();
  if (!cfg || typeof fetch !== 'function') return undefined;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), REST_TIMEOUT_MS) : null;
  try {
    const resp = await fetch(`${cfg.url}/get/${encodeURIComponent(fullKey)}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: ctrl ? ctrl.signal : undefined,
    });
    if (!resp.ok) return undefined;
    const data = await resp.json();
    if (!data || data.result === null || data.result === undefined) return null;
    return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
  } catch (_) {
    return undefined;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function upstashRestSet(fullKey, payload, ttlSec) {
  const cfg = getUpstashRestConfig();
  if (!cfg || typeof fetch !== 'function') return false;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), REST_TIMEOUT_MS) : null;
  try {
    const val = encodeURIComponent(JSON.stringify(payload));
    const resp = await fetch(`${cfg.url}/set/${encodeURIComponent(fullKey)}/${val}/EX/${ttlSec}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: ctrl ? ctrl.signal : undefined,
    });
    return resp.ok;
  } catch (_) {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex').slice(0, 32);
}

async function persistRevocation(key, payload, ttlSec) {
  // Populate L1 immediately
  cacheManager.set(key, payload, ttlSec);
  const fullKey = `disheera:${key}`;
  // Prefer zero-handshake Upstash HTTP REST when configured (critical for serverless cold starts)
  if (await upstashRestSet(fullKey, payload, ttlSec)) {
    return;
  }
  // Fallback to awaiting L2 TCP Redis write
  if (cacheManager.redisConnected && cacheManager.redis) {
    try {
      await cacheManager.redis.set(fullKey, JSON.stringify(payload), 'EX', ttlSec);
    } catch (err) {
      console.warn('[JWTRevocation] Redis set warning:', err.message);
    }
  }
}

/**
 * Revoke a single JWT until its natural expiration.
 * @param {string} token
 * @param {number} [expUnixSec]
 */
async function revokeToken(token, expUnixSec) {
  if (!token || typeof token !== 'string') return false;
  const nowSec = Math.floor(Date.now() / 1000);
  const remaining = expUnixSec && Number.isFinite(expUnixSec)
    ? Math.max(60, Math.min(DEFAULT_JWT_TTL_SEC, Math.ceil(expUnixSec - nowSec)))
    : DEFAULT_JWT_TTL_SEC;
  await persistRevocation(`jwt:revoked:${hashToken(token)}`, { revokedAt: Date.now() }, remaining);
  return true;
}

/**
 * Invalidate all previously issued JWTs for a user (e.g. on password reset).
 * @param {string} userId
 */
async function revokeAllUserTokens(userId) {
  if (!userId) return false;
  const tsSec = Math.floor(Date.now() / 1000);
  await persistRevocation(`jwt:user_revoked_before:${String(userId)}`, { tsSec }, DEFAULT_JWT_TTL_SEC);
  return true;
}

async function withRedisTimeout(promise, ms = 1200) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readRevocation(key) {
  const l1 = cacheManager.get(key);
  if (l1 !== null) return l1;
  // Prefer zero-handshake Upstash HTTP REST on serverless cold starts
  const restVal = await upstashRestGet(`disheera:${key}`);
  if (restVal !== undefined) return restVal;
  return await cacheManager.getAsync(key);
}

/**
 * Check whether a verified JWT has been explicitly revoked or superseded by password reset.
 * Checks L1 first, then Upstash HTTP REST (zero TCP/TLS cold-start lag), then TCP Redis.
 * @param {string} token
 * @param {object} decoded
 * @returns {Promise<boolean>}
 */
async function isTokenRevoked(token, decoded) {
  if (!token || !decoded) return false;
  try {
    const check = (async () => {
      const tokenEntry = await readRevocation(`jwt:revoked:${hashToken(token)}`);
      if (tokenEntry) return true;

      if (decoded.id && decoded.iat) {
        const userEntry = await readRevocation(`jwt:user_revoked_before:${String(decoded.id)}`);
        if (userEntry && typeof userEntry.tsSec === 'number' && decoded.iat <= userEntry.tsSec) {
          return true;
        }
      }
      return false;
    })();
    return await withRedisTimeout(check, 1200);
  } catch (err) {
    console.warn('[JWTRevocation] Redis check warning:', err.message);
  }
  return false;
}

module.exports = {
  revokeToken,
  revokeAllUserTokens,
  isTokenRevoked,
};
