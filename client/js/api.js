/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * api.js — Reusable API Client Helper
 *
 * Wraps browser fetch() to automatically attach Bearer token, handle JSON
 * payloads, parse standardised API responses, and handle HTTP errors.
 */

const CLIENT_CACHE_PREFIX = 'disheera_api_cache_v1:';

const API = {
  _memCache: new Map(),
  _inFlight: new Map(),

  _getCachePolicy(endpointWithQuery, method, token) {
    const verb = String(method || 'GET').toUpperCase();
    if (verb !== 'GET') return null;

    const ep = String(endpointWithQuery || '').split('?')[0].toLowerCase();
    // Never cache auth, interviews, exams, payments, voice, live status, or IP detection
    if (
      ep.includes('/auth') ||
      ep.includes('/interview') ||
      ep.includes('/viva') ||
      ep.includes('/assignments') ||
      ep.includes('/payment') ||
      ep.includes('/create-order') ||
      ep.includes('/verify-payment') ||
      ep.includes('/voice') ||
      ep.includes('/whatsapp') ||
      ep.includes('/system/maintenance') ||
      ep.includes('/health') ||
      ep.includes('/regional/detect-location') ||
      ep.includes('/admin')
    ) {
      return null;
    }

    const tokenScope = token ? `u_${String(token).slice(-12)}` : 'anon';

    // Public catalogs: 5 min L0 RAM + sessionStorage
    if (
      ep.startsWith('/careers') ||
      ep.startsWith('/skills') ||
      ep.startsWith('/roadmaps/developer-explorer') ||
      ep.startsWith('/quiz/code-challenges')
    ) {
      return { key: `pub:${endpointWithQuery}`, ttlMs: 300000, persist: true, scope: 'public' };
    }

    // Semi-live public telemetry / leaderboard / verify: 45s
    if (ep.startsWith('/leaderboard') || ep.startsWith('/readiness/public-verify')) {
      return { key: `${tokenScope}:${endpointWithQuery}`, ttlMs: 45000, persist: !token, scope: token ? 'user' : 'public' };
    }

    // Authenticated workspace reads: 25s RAM-only cache, purged automatically on any mutation
    if (
      token && (
        ep.startsWith('/dashboard') ||
        ep.startsWith('/roadmaps') ||
        ep.startsWith('/users/me') ||
        ep.startsWith('/recommendations') ||
        ep.startsWith('/jobs') ||
        ep.startsWith('/readiness')
      )
    ) {
      return { key: `${tokenScope}:${endpointWithQuery}`, ttlMs: 25000, persist: false, scope: 'user' };
    }

    return null;
  },

  _readClientCache(policy) {
    if (!policy) return null;
    const now = Date.now();
    const memEntry = this._memCache.get(policy.key);
    if (memEntry && now < memEntry.expiresAt) {
      return memEntry;
    }
    if (memEntry) this._memCache.delete(policy.key);

    if (policy.persist && typeof sessionStorage !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(CLIENT_CACHE_PREFIX + policy.key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && now < parsed.expiresAt) {
            this._memCache.set(policy.key, parsed);
            return parsed;
          }
          sessionStorage.removeItem(CLIENT_CACHE_PREFIX + policy.key);
        }
      } catch (_) {}
    }
    return null;
  },

  _writeClientCache(policy, data) {
    if (!policy || data === undefined || data === null) return;
    if (typeof data === 'object' && data.success === false) return;
    const entry = {
      data,
      scope: policy.scope,
      expiresAt: Date.now() + policy.ttlMs
    };
    if (this._memCache.size > 200) {
      const oldestKey = this._memCache.keys().next().value;
      if (oldestKey) this._memCache.delete(oldestKey);
    }
    this._memCache.set(policy.key, entry);

    if (policy.persist && typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(CLIENT_CACHE_PREFIX + policy.key, JSON.stringify(entry));
      } catch (_) {}
    }
  },

  invalidateUserCache() {
    for (const [k, entry] of this._memCache.entries()) {
      if (entry?.scope === 'user' || String(k).startsWith('u_')) {
        this._memCache.delete(k);
      }
    }
  },

  clearCache() {
    this._memCache.clear();
    this._inFlight.clear();
    if (typeof sessionStorage !== 'undefined') {
      try {
        Object.keys(sessionStorage)
          .filter(k => k.startsWith(CLIENT_CACHE_PREFIX))
          .forEach(k => sessionStorage.removeItem(k));
      } catch (_) {}
    }
  },

  getBaseUrl(endpoint = '', method = 'GET') {
    if (window.CONFIG?.getApiBase) {
      return window.CONFIG.getApiBase(endpoint, method);
    }
    return window.CONFIG?.API_BASE_URL || 'http://localhost:5000/api';
  },

  getToken() {
    return window.Auth?.getToken() || localStorage.getItem('token') || sessionStorage.getItem('token') || '';
  },

  /**
   * Dispatches a fetch request across workload-prioritized & latency-sorted cloud backends
   * (Render Persistent Worker, AWS Amplify Gen 3, AWS Lambda) with automatic failover.
   */
  async _fetchWithFailover(endpointWithQuery, fetchConfig = {}) {
    const cleanEp = String(endpointWithQuery || '').startsWith('/')
      ? endpointWithQuery
      : `/${endpointWithQuery || ''}`;
    const method = (fetchConfig.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      this.invalidateUserCache();
    }
    const candidates = window.CONFIG?.resolveApiUrls
      ? window.CONFIG.resolveApiUrls(cleanEp, method)
      : [`${this.getBaseUrl(cleanEp, method)}${cleanEp}`];

    let lastResponse = null;
    let lastError = null;

    for (let i = 0; i < candidates.length; i++) {
      const targetUrl = candidates[i];
      try {
        const res = await fetch(targetUrl, fetchConfig);
        lastResponse = res;
        // Retry next tier only on gateway/cold-start errors (502/503/504) or routing 404
        const shouldRetryStatus = [502, 503, 504, 404].includes(res.status) && i < candidates.length - 1;
        if (!shouldRetryStatus) {
          return res;
        }
        console.warn(`⚠️ [Router] ${targetUrl} returned ${res.status}; failing over to next tier...`);
      } catch (err) {
        lastError = err;
        if (i < candidates.length - 1) {
          console.warn(`⚠️ [Router] ${targetUrl} unreachable; failing over to next tier...`);
        }
      }
    }

    if (lastResponse) return lastResponse;
    throw lastError || new Error('All backend servers are unreachable.');
  },

  async fetch(endpoint, fetchConfig = {}) {
    const cleanEp = String(endpoint || '').startsWith('/') ? endpoint : `/${endpoint || ''}`;
    const method = (fetchConfig.method || 'GET').toUpperCase();
    const token = fetchConfig.headers?.Authorization?.replace(/^Bearer\s+/i, '') || this.getToken();
    const policy = !fetchConfig.noCache ? this._getCachePolicy(cleanEp, method, token) : null;

    const cached = this._readClientCache(policy);
    if (cached && typeof Response === 'function') {
      return new Response(JSON.stringify(cached.data), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Client-Cache': 'HIT' }
      });
    }

    const res = await this._fetchWithFailover(cleanEp, fetchConfig);
    if (policy && res && res.ok) {
      try {
        const cloned = res.clone();
        const json = await cloned.json();
        this._writeClientCache(policy, json);
      } catch (_) {}
    }
    return res;
  },

  /**
   * Generic request dispatcher with L0 Browser Cache & in-flight deduplication
   *
   * @param {string} endpoint - e.g. '/careers', '/assessment', '/auth/login'
   * @param {Object} options - { method, body, auth, query, noCache }
   * @returns {Promise<Object>} API JSON payload
   */
  async request(endpoint, { method = 'GET', body = null, auth = false, query = null, noCache = false } = {}) {
    let cleanEp = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    // Append query parameters if provided
    if (query && typeof query === 'object') {
      const searchParams = new URLSearchParams();
      Object.entries(query).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          searchParams.append(key, val);
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        cleanEp += (cleanEp.includes('?') ? '&' : '?') + queryString;
      }
    }

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    // Attach JWT Bearer token if required or available
    const token = window.Auth?.getToken();
    if (token && auth !== false) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const upperMethod = method.toUpperCase();
    const policy = !noCache ? this._getCachePolicy(cleanEp, upperMethod, token) : null;
    const cached = this._readClientCache(policy);
    if (cached) {
      window._serverIsWarm = true;
      return JSON.parse(JSON.stringify(cached.data));
    }

    if (policy && this._inFlight.has(policy.key)) {
      const sharedData = await this._inFlight.get(policy.key);
      return JSON.parse(JSON.stringify(sharedData));
    }

    const fetchConfig = {
      method: upperMethod,
      headers,
    };

    if (body && ['POST', 'PUT', 'PATCH'].includes(fetchConfig.method)) {
      fetchConfig.body = JSON.stringify(body);
    }

    const executeRequest = async () => {
      const response = await this._fetchWithFailover(cleanEp, fetchConfig);

      const data = await response.json().catch(() => ({
        success: false,
        message: `HTTP ${response.status} ${response.statusText || ''}`.trim(),
      }));

      // Handle 401 Unauthorized globally
      if (response.status === 401) {
        this.clearCache();
        if (auth && window.Auth?.isAuthenticated()) {
          console.warn('Session expired or invalid token — logging out');
          window.Auth.logout();
        }
      }

      if (!response.ok) {
        const errorMsg =
          data.message ||
          data.error?.message ||
          (typeof data.error === 'string' ? data.error : null) ||
          (response.status ? `HTTP ${response.status} Error` : 'API request failed');
        const error = new Error(errorMsg);
        error.status = response.status;
        error.errors = data.errors || [];
        error.data = data;
        throw error;
      }

      window._serverIsWarm = true;
      if (policy) {
        this._writeClientCache(policy, data);
      }
      return data;
    };

    try {
      if (policy) {
        const promise = executeRequest().finally(() => {
          this._inFlight.delete(policy.key);
        });
        this._inFlight.set(policy.key, promise);
        const result = await promise;
        return JSON.parse(JSON.stringify(result));
      }
      return await executeRequest();
    } catch (err) {
      // Re-throw structured error for catch blocks in UI scripts
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        const networkErr = new Error('Unable to connect to server. Please check your connection and try again.');
        networkErr.isNetworkError = true;
        throw networkErr;
      }
      throw err;
    }
  },

  /**
   * Pre-warm and benchmark multi-cloud backends (Render, AWS Amplify, AWS Lambda)
   */
  warmup() {
    try {
      if (window.CONFIG?.measureBackendLatencies) {
        window.CONFIG.measureBackendLatencies().then((latencies) => {
          if (latencies) {
            window._serverIsWarm = true;
            console.log('⚡ Multi-cloud latency telemetry ready:', latencies);
          }
        }).catch(() => {});
        return;
      }
      const baseUrl = window.CONFIG?.API_BASE_URL || 'http://localhost:5000/api';
      const rootUrl = baseUrl.replace(/\/api\/?$/, '');
      fetch(`${rootUrl}/health`, { method: 'GET', cache: 'no-store', mode: 'cors' })
        .then(res => res.json())
        .then(data => {
          if (data?.status === 'healthy') {
            window._serverIsWarm = true;
            console.log('⚡ Disheera backend is awake and ready.');
          }
        })
        .catch(() => {});
    } catch (_) {}
  },

  // Convenience verbs
  get(endpoint, { auth = false, query = null } = {}) {
    return this.request(endpoint, { method: 'GET', auth, query });
  },

  post(endpoint, body, { auth = false } = {}) {
    return this.request(endpoint, { method: 'POST', body, auth });
  },

  put(endpoint, body, { auth = false } = {}) {
    return this.request(endpoint, { method: 'PUT', body, auth });
  },

  patch(endpoint, body, { auth = false } = {}) {
    return this.request(endpoint, { method: 'PATCH', body, auth });
  },

  delete(endpoint, { auth = false } = {}) {
    return this.request(endpoint, { method: 'DELETE', auth });
  },
};

window.API = API;

// Trigger pre-warm only for remote/production cloud backends to avoid console noise offline
if (typeof window !== 'undefined' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
  API.warmup();
}
