/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Standalone Voice AI Support Microservice Authentication Guard
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Short-lived in-memory cache of validated tokens (5 minutes max)
const VERIFIED_TOKEN_CACHE = new Map();
const TOKEN_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_SIZE = 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getCachedUser(tokenKey) {
  const entry = VERIFIED_TOKEN_CACHE.get(tokenKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    VERIFIED_TOKEN_CACHE.delete(tokenKey);
    return null;
  }
  return entry.user;
}

function setCachedUser(tokenKey, user, jwtExpSeconds) {
  if (VERIFIED_TOKEN_CACHE.size >= MAX_CACHE_SIZE) {
    const oldestKey = VERIFIED_TOKEN_CACHE.keys().next().value;
    if (oldestKey) VERIFIED_TOKEN_CACHE.delete(oldestKey);
  }
  let expiresAt = Date.now() + TOKEN_CACHE_TTL_MS;
  if (jwtExpSeconds && Number.isFinite(jwtExpSeconds)) {
    expiresAt = Math.min(expiresAt, jwtExpSeconds * 1000);
  }
  VERIFIED_TOKEN_CACHE.set(tokenKey, { user, expiresAt });
}

function normalizeUserPayload(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const id = rawUser._id || rawUser.id || rawUser.userId;
  if (!id) return null;
  return {
    id: String(id),
    name: rawUser.name || 'Student',
    email: rawUser.email || '',
    phone: rawUser.phone || '',
    role: rawUser.role || 'student',
  };
}

/**
 * Validates token against Disheera Main Backend (/auth/me) so the standalone
 * voice service works seamlessly even when JWT_SECRET differs or to fetch
 * fresh student name/email/phone telemetry.
 */
async function verifyWithMainApi(token) {
  const configuredBase = (process.env.MAIN_API_URL || '').replace(/\/+$/, '');
  const candidates = [];
  const pushUnique = (u) => {
    if (u && !candidates.includes(u)) candidates.push(u);
  };

  // Prefer local/test MAIN_API_URL first when developing locally;
  // in production, prefer direct Render backend URL (bypasses Cloudflare Bot Fight Mode on custom domain)
  // before api.disheera.site and frontend proxy.
  if (configuredBase && /localhost|127\.0\.0\.1/i.test(configuredBase)) {
    pushUnique(configuredBase);
  }
  pushUnique('https://api.disheera.site/api');
  if (configuredBase && !/careerpath-ai-bdbt\.onrender\.com/i.test(configuredBase)) pushUnique(configuredBase);
  pushUnique('https://disheera.site/api');

  let lastAuthError = null;
  let lastInfraFailure = null;

  for (const base of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);

      const res = await fetch(`${base}/auth/me`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'User-Agent': 'Disheera-Voice-Service/1.0',
        },
        signal: controller.signal,
      });

      clearTimeout(timer);

      const data = await res.json().catch(() => null);
      if (res.ok && data && data.success && data.data && data.data.user) {
        return { ok: true, user: normalizeUserPayload(data.data.user) };
      }

      // Only treat as authoritative auth rejection when our Express API returned JSON { success: false, message }
      // Non-JSON 403s come from WAF/CDN edge proxies (e.g. Cloudflare on frontend domain) and should try the next candidate.
      if ((res.status === 401 || res.status === 403) && data && data.success === false && data.message) {
        lastAuthError = {
          status: res.status,
          message: data.message,
        };
        return { ok: false, error: lastAuthError };
      }
      lastInfraFailure = `HTTP ${res.status} from ${base}`;
      console.warn(`[VoiceAuth] Non-authoritative HTTP ${res.status} from ${base}/auth/me`);
    } catch (err) {
      // Network/timeout — try next candidate
      lastInfraFailure = `${err.message} (${base})`;
      console.warn(`[VoiceAuth] Main API verify failed (${base}):`, err.message);
    }
  }

  return { ok: false, error: lastAuthError, infraFailure: lastInfraFailure };
}

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable must be set in production on voice-server.');
}

async function checkUpstashRevocation(tokenKey, decoded) {
  const restUrl = process.env.UPSTASH_REDIS_REST_URL;
  const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!restUrl || !restToken) return { status: 'unavailable', revoked: false };

  const fetchKey = async (rawKey) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 1200) : null;
    try {
      const resp = await fetch(`${restUrl}/get/${encodeURIComponent(rawKey)}`, {
        headers: { Authorization: `Bearer ${restToken}` },
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (!resp.ok) return { ok: false, value: null };
      const data = await resp.json();
      return { ok: true, value: data && data.result ? data.result : null };
    } catch (_) {
      return { ok: false, value: null };
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  // 1. Single-token logout revocation (exact key prefix written by cacheManager.set)
  const tokRes = await fetchKey(`disheera:jwt:revoked:${tokenKey.slice(0, 32)}`);
  if (!tokRes.ok) return { status: 'unavailable', revoked: false };
  if (tokRes.value) return { status: 'revoked', revoked: true };

  // 2. Per-user password-reset / suspension revocation (revokeAllUserTokens)
  const uid = decoded && (decoded.id || decoded._id);
  if (uid && decoded.iat) {
    const userRes = await fetchKey(`disheera:jwt:user_revoked_before:${String(uid)}`);
    if (!userRes.ok) return { status: 'unavailable', revoked: false };
    if (userRes.value) {
      try {
        const parsed = typeof userRes.value === 'string' ? JSON.parse(userRes.value) : userRes.value;
        if (parsed && typeof parsed.tsSec === 'number' && decoded.iat <= parsed.tsSec) {
          return { status: 'revoked', revoked: true };
        }
      } catch (_) {}
    }
  }
  return { status: 'ok', revoked: false };
}

async function protect(req, res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied: Authentication token required for Voice Support.',
      });
    }

    const tokenKey = hashToken(token);
    const decodedUnverified = jwt.decode(token);

    // Check shared Upstash Redis revocation blocklist BEFORE trusting local memory cache.
    // If Redis is unavailable/timed out, bypass local cache & force authoritative Main API DB check (isSuspended/revoked).
    const revCheck = await checkUpstashRevocation(tokenKey, decodedUnverified);
    if (revCheck.revoked) {
      VERIFIED_TOKEN_CACHE.delete(tokenKey);
      return res.status(401).json({
        success: false,
        message: 'Session has been revoked. Please log in again.',
      });
    }

    const cached = revCheck.status === 'ok' ? getCachedUser(tokenKey) : null;
    if (cached) {
      req.user = cached;
      req.authToken = token;
      return next();
    }

    const secret = process.env.JWT_SECRET || '';
    let localDecoded = null;

    if (secret) {
      try {
        localDecoded = jwt.verify(token, secret);
      } catch (jwtErr) {
        if (jwtErr.name === 'TokenExpiredError') {
          return res.status(401).json({
            success: false,
            message: 'Session expired. Please log in again.',
          });
        }
        // If JsonWebTokenError (e.g. invalid signature from mismatched service secrets),
        // delegate validation to Main Disheera API below.
      }
    }

    // Fast path if local JWT already carries complete identity (e.g. direct service tests)
    if (localDecoded && (localDecoded.id || localDecoded._id) && localDecoded.name && localDecoded.email) {
      const userObj = normalizeUserPayload(localDecoded);
      setCachedUser(tokenKey, userObj, localDecoded.exp);
      req.user = userObj;
      req.authToken = token;
      return next();
    }

    // Authoritative verification & profile hydration via Main Disheera API
    const remoteResult = await verifyWithMainApi(token);
    if (remoteResult.ok && remoteResult.user) {
      const decodedUnverified = jwt.decode(token);
      setCachedUser(tokenKey, remoteResult.user, decodedUnverified && decodedUnverified.exp);
      req.user = remoteResult.user;
      req.authToken = token;
      return next();
    }

    if (remoteResult.error) {
      return res.status(remoteResult.error.status || 401).json({
        success: false,
        message: remoteResult.error.message,
      });
    }

    // Fallback: if local JWT verified cleanly (only lacking name/email) and Main API was unreachable
    if (localDecoded && (localDecoded.id || localDecoded._id)) {
      const fallbackUser = normalizeUserPayload(localDecoded);
      setCachedUser(tokenKey, fallbackUser, localDecoded.exp);
      req.user = fallbackUser;
      req.authToken = token;
      return next();
    }

    return res.status(503).json({
      success: false,
      message: `Auth verification upstream unavailable (${remoteResult.infraFailure || 'retry shortly'}).`,
    });
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session token. Please log in again.',
    });
  }
}

module.exports = { protect };
