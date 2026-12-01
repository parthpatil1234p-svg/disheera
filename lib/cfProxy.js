/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * lib/cfProxy.js — Shared Cloudflare Pages Function Reverse Proxy
 *
 * Proxies same-origin /api/* and /socket.io/* traffic to the persistent Render
 * backend (https://api.disheera.site) while preserving host headers, Origin,
 * Referer, and Set-Cookie (critical for SameSite=Strict admin cookies).
 */

const BACKEND_ORIGIN = 'https://api.disheera.site';

/**
 * Forwards an incoming Cloudflare Pages Function request to the Disheera backend.
 * @param {object} context - Cloudflare Pages EventContext
 * @returns {Promise<Response>}
 */
export async function proxyToBackend(context) {
  const { request } = context;
  const incomingUrl = new URL(request.url);
  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, BACKEND_ORIGIN);

  const proxiedRequest = new Request(targetUrl.toString(), request);
  proxiedRequest.headers.set('X-Forwarded-Host', incomingUrl.host);
  proxiedRequest.headers.set('X-Forwarded-Proto', incomingUrl.protocol.replace(':', ''));

  return fetch(proxiedRequest);
}
