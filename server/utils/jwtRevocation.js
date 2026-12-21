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

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex').slice(0, 32);
}

async function persistRevocation(key, payload, ttlSec) {
  // Populate L1 immediately
  cacheManager.set(key, payload, ttlSec);
  // Await L2 Redis write so logout/reset/suspend never returns 200 before Redis confirms
  if (cacheManager.redisConnected && cacheManager.redis) {
    try {
      await cacheManager.redis.set(`disheera:${key}`, JSON.stringify(payload), 'EX', ttlSec);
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

/**
 * Check whether a verified JWT has been explicitly revoked or superseded by password reset.
 * Checks L1 first and queries L2 Upstash Redis on miss, with a strict 1.2s fail-open timeout.
 * @param {string} token
 * @param {object} decoded
 * @returns {Promise<boolean>}
 */
async function isTokenRevoked(token, decoded) {
  if (!token || !decoded) return false;
  try {
    const check = (async () => {
      const tokenEntry = await cacheManager.getAsync(`jwt:revoked:${hashToken(token)}`);
      if (tokenEntry) return true;

      if (decoded.id && decoded.iat) {
        const userEntry = await cacheManager.getAsync(`jwt:user_revoked_before:${String(decoded.id)}`);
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
