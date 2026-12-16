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

  // Production Persistent Real-Time & WebSockets (Render 24/7 worker on api.disheera.site)
  const PRODUCTION_REALTIME_URL = 'https://api.disheera.site';

  // Production Serverless Failover API (AWS Lambda ap-southeast-2)
  const PRODUCTION_AWS_LAMBDA_API = 'https://xs6p7zme5rprf4coloxd2spd6e0mpuru.lambda-url.ap-southeast-2.on.aws/api';

  // Production Request-Driven API: Same-origin Vercel Gateway (/api) eliminates CORS preflight latency
  // Routes short-lived APIs to Vercel Serverless and heavy compute to Render via vercel.json rewrites
  // Primary Production API endpoint: Direct to high-performance verified cloud cluster
  const PRODUCTION_REST_API = 'https://api.disheera.site/api';

  const CONFIG = {
    // Stateless REST API (Vercel Serverless / Same-Origin in Prod, localhost:5000 in dev)
    API_BASE_URL: isLocal ? LOCAL_API_URL : PRODUCTION_REST_API,

    // Multi-cloud serverless backup backends (AWS Lambda + Firebase Cloud Functions)
    AWS_LAMBDA_API_URL: PRODUCTION_AWS_LAMBDA_API,
    FIREBASE_BACKEND_API_URL: 'https://asia-south1-disheera-a4935.cloudfunctions.net/api/api',

    // Dedicated Heavy Compute & Background Operations Endpoint
    HEAVY_API_BASE_URL: isLocal ? LOCAL_API_URL : 'https://api.disheera.site/api',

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

