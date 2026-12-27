# Disheera System Design — 1,000 Users

## Scope & Scale Estimates
- **Users:** 1,000 registered → **200–300 DAU** → **30–60 peak concurrent**.
- **Traffic:** ~0.12 avg RPS, **~15–30 peak RPS** (`85:15` read/write ratio).
- **Storage:** ~60–150 MB PostgreSQL (`1,000` users, `1,500` roadmaps, `45,000` tasks, `1,560` `YoutubeCache`, `~1,000` `Certificate`), `< 25 MB` Upstash Redis.
- **External Quotas:** `26 tracks × 30 days × 2 langs = 1,560` unique YouTube queries cached once; **0** runtime YouTube API calls per student.

## Implemented Hardening (2026-12-28)
1. **Database-level 1:1 GitHub Uniqueness:** Partial unique index `idx_user_github_id_unique` on `"User"("githubId") WHERE "githubId" IS NOT NULL AND "githubId" <> ''` (`npm run db:github-unique`).
2. **Voice Server Revocation Backstop:** `voice-server/middleware/authMiddleware.js` now treats missing/timed-out Upstash Redis as `'unavailable'`, bypasses local memory cache, and forces authoritative Main API DB verification (`isSuspended` / revocation).
3. **Edge Cache on Certificate Verification:** `GET /api/readiness/public-verify/:code` emits `Cache-Control: public, max-age=60, s-maxage=300` so Cloudflare Edge absorbs recruiter/QR traffic.
4. **Multi-Cloud Health Probe:** `npm run health:all` (`server/scripts/check_multicloud_health.js`) probes Render, Voice AI, Amplify Gen 3, and Lambda concurrently.
5. **30-Day Resumable YouTube Sync:** Fail-fast on Supabase `P1001`/`P1002`, clean stop on quota exhaustion, persistent report at `server/reports/video_sync_report_latest.{json,md}`.

## Architecture Decisions
| Decision | Solves | Worsens | Change it when… |
|---|---|---|---|
| Modular monolith (`server/`) | Low ops, single schema, fast deploys | Shared Node.js CPU/RAM ceiling | 3+ backend squads or route p95 > `1,500ms` |
| Static Cloudflare Pages + `Amplify → Lambda → Render` failover | Zero static cost, survives single-host outage | Serverless cold-start latency (~2.6–3.2s) | Peak > `150 RPS` or p95 login > `1.5s` |
| Upstash Redis HTTP REST | Zero TCP cold-start timeout | ~15–40ms HTTP call overhead | Auth QPS > `500 RPS` |
| Supabase Postgres via Supavisor (`:6543`) | Relational integrity (`Certificate`, 1:1 `githubId`) | Transient `P1001` network drops | Pool > `80%` or DB > `10 GB` |
| Pre-fetched `YoutubeCache` + `Coming Soon` fallback | 0 YouTube quota per student at runtime | ~7-day initial sync across 26×30×2 | > 10 new tracks/month |

## Remaining Operational Actions
- Move `api.disheera.site` (and ideally `voice-agent.disheera.site`) off Render free tier to always-on Starter instances (~$7/mo each).
- Clear the `35` GitHub Dependabot alerts (`1 critical, 26 high, 8 moderate`).
- Run `npm run youtube:sync30 -- --max-api-calls=250` daily after **1:30 PM IST** until `1,560 / 1,560` are cached.
