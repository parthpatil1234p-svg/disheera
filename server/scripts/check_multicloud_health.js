/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/check_multicloud_health.js
 * Pings all production backend origins and reports HTTP status, latency, and Redis health.
 */

const TARGETS = [
  { name: 'Render Primary', url: 'https://api.disheera.site/api/health' },
  { name: 'Voice AI (Render)', url: 'https://voice-agent.disheera.site/health' },
  { name: 'AWS Amplify Gen 3', url: 'https://preview-uacy--disheera-api.amplify.app/api/health' },
  { name: 'AWS Lambda (ap-se-2)', url: 'https://xs6p7zme5rprf4coloxd2spd6e0mpuru.lambda-url.ap-southeast-2.on.aws/api/health' },
];

async function probe(target) {
  const start = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(target.url, { signal: ctrl.signal });
    const ms = Date.now() - start;
    const body = await res.json().catch(() => ({}));
    return {
      Service: target.name,
      Status: res.status,
      LatencyMs: ms,
      Redis: body.redisConnected ?? body.cache?.connected ?? 'n/a',
      OK: res.ok ? 'YES' : 'NO',
    };
  } catch (err) {
    return {
      Service: target.name,
      Status: 'ERR',
      LatencyMs: Date.now() - start,
      Redis: 'unknown',
      OK: `NO (${err.name === 'AbortError' ? 'timeout' : err.message.slice(0, 28)})`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const results = await Promise.all(TARGETS.map(probe));
  console.log('\n🌐 Disheera Multi-Cloud Health Report');
  console.table(results);
  const allOk = results.every((r) => r.OK === 'YES');
  process.exit(allOk ? 0 : 1);
}

main();
