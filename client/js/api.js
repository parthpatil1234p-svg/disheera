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

const API = {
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
    return this._fetchWithFailover(endpoint, fetchConfig);
  },

  /**
   * Generic request dispatcher
   *
   * @param {string} endpoint - e.g. '/careers', '/assessment', '/auth/login'
   * @param {Object} options - { method, body, auth, query }
   * @returns {Promise<Object>} API JSON payload
   */
  async request(endpoint, { method = 'GET', body = null, auth = false, query = null } = {}) {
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

    const fetchConfig = {
      method: method.toUpperCase(),
      headers,
    };

    if (body && ['POST', 'PUT', 'PATCH'].includes(fetchConfig.method)) {
      fetchConfig.body = JSON.stringify(body);
    }

    try {
      const response = await this._fetchWithFailover(cleanEp, fetchConfig);

      const data = await response.json().catch(() => ({
        success: false,
        message: `HTTP ${response.status} ${response.statusText || ''}`.trim(),
      }));

      // Handle 401 Unauthorized globally
      if (response.status === 401) {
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
      return data;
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
