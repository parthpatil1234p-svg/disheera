/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * config.js — Frontend Global Configuration
 *
 * Provides centralized API endpoint and runtime settings for Disheera.
 * Automatically switches between local development and production Render backend.
 *
 * ⚠️ PRODUCTION DEPLOYMENT NOTE:
 * When deploying the frontend to Vercel and backend to Render:
 * 1. Replace "YOUR-RENDER-SERVICE" below with your actual deployed Render service slug.
 *    Example: "https://disheera-api.onrender.com/api"
 * 2. Do not include a trailing slash after "/api".
 */

(function () {
  // Detect environment
  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '';

  const isVercel =
    window.location.hostname.endsWith('vercel.app') ||
    window.location.hostname === 'disheera.vercel.app';

  const isCustomDomain =
    window.location.hostname === 'disheera.site' ||
    window.location.hostname === 'www.disheera.site' ||
    window.location.hostname.endsWith('disheera.site') ||
    window.location.hostname === 'disheera.site' ||
    window.location.hostname === 'www.disheera.site' ||
    window.location.hostname.endsWith('.is-local.org');

  // Local development backend URL
  const LOCAL_API_URL = 'http://localhost:5000/api';
  const LOCAL_REALTIME_URL = 'http://localhost:5000';

  // Production Multi-Cloud Backend Registry (capabilities & roles)
  const PRODUCTION_REALTIME_URL = 'https://api.disheera.site';
  const PRODUCTION_REST_API = 'https://api.disheera.site/api';
  const PRODUCTION_AWS_LAMBDA_API = 'https://xs6p7zme5rprf4coloxd2spd6e0mpuru.lambda-url.ap-southeast-2.on.aws/api';
  const PRODUCTION_AMPLIFY_API = 'https://preview-uacy--disheera-api.amplify.app/api';

  const BACKENDS = {
    render: {
      id: 'render',
      label: 'Render Persistent Worker',
      apiUrl: PRODUCTION_REST_API,
      rootUrl: PRODUCTION_REALTIME_URL,
      healthUrl: `${PRODUCTION_REALTIME_URL}/api/health`,
      role: 'heavy-realtime-worker',
      supportsHeavy: true,
      supportsStateful: true
    },
    amplify: {
      id: 'amplify',
      label: 'AWS Amplify Gen 3 (disheera-api)',
      apiUrl: PRODUCTION_AMPLIFY_API,
      rootUrl: 'https://preview-uacy--disheera-api.amplify.app',
      healthUrl: `${PRODUCTION_AMPLIFY_API}/health`,
      role: 'core-rest-api',
      supportsHeavy: false,
      supportsStateful: false
    },
    lambda: {
      id: 'lambda',
      label: 'AWS Lambda (disheera-backend)',
      apiUrl: PRODUCTION_AWS_LAMBDA_API,
      rootUrl: 'https://xs6p7zme5rprf4coloxd2spd6e0mpuru.lambda-url.ap-southeast-2.on.aws',
      healthUrl: `${PRODUCTION_AWS_LAMBDA_API}/health`,
      role: 'stateless-burst-read',
      supportsHeavy: false,
      supportsStateful: false
    }
  };

  const LATENCY_CACHE_KEY = 'disheera_backend_latencies_v1';
  const LATENCY_TTL_MS = 60000;

  function readLatencyCache() {
    try {
      if (typeof sessionStorage === 'undefined') return null;
      const raw = sessionStorage.getItem(LATENCY_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.updatedAt || (Date.now() - parsed.updatedAt) > LATENCY_TTL_MS) {
        return null;
      }
      return parsed.latencies || null;
    } catch (_) {
      return null;
    }
  }

  function writeLatencyCache(latencies) {
    try {
      if (typeof sessionStorage === 'undefined') return;
      sessionStorage.setItem(LATENCY_CACHE_KEY, JSON.stringify({ updatedAt: Date.now(), latencies }));
    } catch (_) {}
  }

  function classifyEndpoint(endpoint, method) {
    const ep = String(endpoint || '').split('?')[0].toLowerCase();
    const verb = String(method || 'GET').toUpperCase();

    // Strictly heavy/stateful/binary routes evaluated FIRST so sub-routes inside /tpo, /assignments, /admin stay protected
    const isHeavy =
      ep.includes('/socket.io') ||
      ep.includes('/resume') ||
      ep.includes('/projects') ||
      ep.includes('/whatsapp') ||
      ep.includes('/voice') ||
      ep.includes('/notes-pdf') ||
      ep.includes('/campus/export') ||
      ep.includes('/tpo/export') ||
      ep.includes('/export') ||
      (['POST', 'PUT', 'PATCH', 'DELETE'].includes(verb) && (ep.includes('/upload') || ep.includes('/submit')));

    if (isHeavy) return 'heavy';

    const isLightRead =
      verb === 'GET' && (
        ep.includes('/careers') ||
        ep.includes('/skills') ||
        ep.includes('/leaderboard') ||
        ep.includes('/readiness/public-verify') ||
        ep.includes('/quiz/code-challenges') ||
        ep.includes('/maintenance') ||
        ep.includes('/health') ||
        ep.includes('/roadmaps/developer-explorer')
      );

    return isLightRead ? 'light' : 'standard';
  }

  function getBackendOrder(workloadClass) {
    const latencies = readLatencyCache();
    const score = (id, fallbackRank) => {
      if (!latencies || typeof latencies[id] !== 'number') return fallbackRank * 10000;
      return latencies[id];
    };

    if (workloadClass === 'heavy') {
      // Heavy, stateful, WebSocket, PDF/export & multipart upload jobs anchor on Render Persistent Worker first
      return ['render', 'amplify', 'lambda'];
    }
    if (workloadClass === 'light') {
      // Stateless public reads spread across fastest serverless edge (Lambda <-> Amplify) with Render fallback
      const serverless = ['lambda', 'amplify'].sort((a, b) => score(a, a === 'lambda' ? 0 : 1) - score(b, b === 'lambda' ? 0 : 1));
      return [...serverless, 'render'];
    }
    // Standard REST traffic (auth, dashboard, roadmaps, admin, tpo, payment, chat, interview, viva)
    // prefers serverless (Amplify -> Lambda) before Render so a Render suspension never blocks stateless APIs
    return ['amplify', 'lambda', 'render'].sort((a, b) => {
      const rank = { amplify: 0, lambda: 1, render: 2 };
      return score(a, rank[a]) - score(b, rank[b]);
    });
  }

  function resolveApiUrls(endpoint, method) {
    const cleanEp = String(endpoint || '').startsWith('/') ? endpoint : `/${endpoint || ''}`;
    const workloadClass = classifyEndpoint(cleanEp, method);
    const cloudBases = getBackendOrder(workloadClass).map(id => BACKENDS[id].apiUrl);
    const bases = isLocal ? [LOCAL_API_URL, ...cloudBases] : cloudBases;
    return bases.map(base => `${base}${cleanEp}`);
  }

  function getApiBase(endpoint, method) {
    if (isLocal) return LOCAL_API_URL;
    const workloadClass = classifyEndpoint(endpoint || '', method || 'GET');
    const order = getBackendOrder(workloadClass);
    return BACKENDS[order[0]].apiUrl;
  }

  let _probeInFlight = null;
  function measureBackendLatencies(force) {
    if (_probeInFlight) return _probeInFlight;
    if (!force && readLatencyCache()) return Promise.resolve(readLatencyCache());
    if (typeof fetch !== 'function') return Promise.resolve(null);

    _probeInFlight = (async () => {
      const results = {};
      await Promise.all(Object.keys(BACKENDS).map(async (id) => {
        const t0 = Date.now();
        try {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 4500) : null;
          const resp = await fetch(BACKENDS[id].healthUrl, {
            method: 'GET',
            cache: 'no-store',
            mode: 'cors',
            signal: ctrl ? ctrl.signal : undefined
          });
          if (timer) clearTimeout(timer);
          results[id] = resp.ok ? (Date.now() - t0) : 999999;
        } catch (_) {
          results[id] = 999999;
        }
      }));
      writeLatencyCache(results);
      _probeInFlight = null;
      return results;
    })();
    return _probeInFlight;
  }

  const CONFIG = {
    // Primary REST API fallback base (dynamic routing uses getApiBase / resolveApiUrls)
    API_BASE_URL: isLocal ? LOCAL_API_URL : PRODUCTION_REST_API,

    // Multi-cloud backend registry & routing helpers
    BACKENDS,
    AWS_LAMBDA_API_URL: PRODUCTION_AWS_LAMBDA_API,
    AWS_AMPLIFY_API_URL: PRODUCTION_AMPLIFY_API,
    FIREBASE_BACKEND_API_URL: 'https://asia-south1-disheera-a4935.cloudfunctions.net/api/api',
    classifyEndpoint,
    getBackendOrder,
    resolveApiUrls,
    getApiBase,
    measureBackendLatencies,

    // Dedicated Heavy Compute & Background Operations Endpoint (Render Persistent Worker)
    HEAVY_API_BASE_URL: isLocal ? LOCAL_API_URL : PRODUCTION_REST_API,

    // Dedicated Standalone Voice AI Service (Isolated Microservice on Render)
    // Primary: https://voice-agent.disheera.site/api
    // Direct Fallback: https://disheera-voice-service.onrender.com/api
    VOICE_API_BASE_URL: isLocal
      ? (window.__VOICE_API_URL__ || LOCAL_API_URL)
      : (window.__VOICE_API_URL__ || 'https://voice-agent.disheera.site/api'),
    VOICE_API_FALLBACK_URL: isLocal
      ? 'http://localhost:5001/api'
      : 'https://disheera-voice-service.onrender.com/api',

    // Persistent Real-Time & WebSockets (Render in Prod, localhost:5000 in dev)
    REALTIME_BASE_URL: isLocal ? LOCAL_REALTIME_URL : PRODUCTION_REALTIME_URL,
    SOCKET_URL: isLocal ? LOCAL_REALTIME_URL : PRODUCTION_REALTIME_URL,

    // Canonical Domain
    CANONICAL_URL: isLocal ? 'http://localhost:5500' : 'https://disheera.site',

    // Storage keys in localStorage
    TOKEN_KEY: 'careerpath_token',
    USER_KEY: 'careerpath_user',

    // Google OAuth 2.0 Web Client ID
    GOOGLE_CLIENT_ID: '775964648976-uch5uo5ho5185b4sqsuaknkpc2r64g27.apps.googleusercontent.com',

    // GitHub OAuth 2.0 Web Client ID
    GITHUB_CLIENT_ID: 'Ov23liphgi9YF1lbYiUa',

    // App Metadata
    APP_NAME: 'Disheera',
    TAGLINE: 'Autonomous Career GPS & Verified Talent Operating System',
    PLATFORM_NAME: 'Disheera',
    COMPANY_NAME: 'Disheera Technologies Inc.',
    TEAM_NAME: 'Disheera Technologies Inc.',
    EDITION: 'Enterprise Edition 2026',
    VERSION: '2.5.0',
  };

    // Expose to window for vanilla JS scripts
    window.CONFIG = CONFIG;

    // Universal Safe HTML Entity Escaper
    window.escapeHtml = window.escapeHtml || function (str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    };

    // Vercel Web Analytics (@vercel/analytics) Universal Queue & Event Tracker
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.trackVercelEvent = function (name, data) {
      try {
        if (typeof window !== 'undefined' && window.va) {
          window.va('event', { name, data: data || {} });
        }
      } catch (err) {
        console.debug('[Vercel Analytics]', err);
      }
    };

    // Universal Notch Navbar Scroll Elevation
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', () => {
        const notch = document.querySelector('.cp-navbar-notch');
        if (notch) {
          if (window.scrollY > 25) {
            notch.classList.add('scrolled');
          } else {
            notch.classList.remove('scrolled');
          }
        }
      }, { passive: true });

      // Auto-inject Platform Maintenance Mode Guard for public client pages
      try {
        const isAlreadyLoaded = Array.from(document.querySelectorAll('script')).some(s => s.src && s.src.includes('maintenance-guard.js'));
        if (!isAlreadyLoaded) {
          const script = document.createElement('script');
          const configScript = document.querySelector('script[src*="config.js"]');
          let basePath = 'js/';
          if (configScript && configScript.src) {
            basePath = configScript.src.substring(0, configScript.src.lastIndexOf('/') + 1);
          }
          script.src = basePath + 'maintenance-guard.js';
          script.async = true;
          document.head.appendChild(script);
        }
      } catch (err) {
        console.debug('[Maintenance Guard Init]', err);
      }
    }
  })();

