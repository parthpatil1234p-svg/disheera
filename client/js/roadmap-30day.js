/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * roadmap-30day.js — Primary Interactive 30-Day IIT-Caliber Learning Workspace
 * Replaces the legacy Week accordion with a clean Day 1..30 experience:
 *  - Loads live student tasks from GET /api/roadmaps/current (toggleable via PATCH /tasks/:id/toggle)
 *  - Falls back to GET /api/roadmaps/30day/:slug for read-only track previews
 *  - Displays 4 progressive stage tabs + All 30 Days view
 *  - Shows "Video: Coming Soon" until YouTube sync populates a videoId
 *  - Unlocks "Claim Course Certificate" once 30/30 days are complete
 */
(function () {
  'use strict';

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getApiBase() {
    if (window.CONFIG && window.CONFIG.API_BASE_URL) {
      return window.CONFIG.API_BASE_URL.replace(/\/api\/?$/, '');
    }
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return isLocal ? 'http://localhost:5000' : 'https://api.disheera.site';
  }

  function getToken() {
    try {
      if (window.Auth && typeof window.Auth.getToken === 'function') return window.Auth.getToken();
      return localStorage.getItem('careerpath_token') || localStorage.getItem('token') || '';
    } catch (_) {
      return '';
    }
  }

  const STAGES = [
    { key: 'all', label: 'All 30 Days', range: 'Day 1–30', desc: 'Complete syllabus', color: '#0F172A' },
    { key: 'foundation', label: 'Foundation · Basic', range: 'Days 1–7', desc: 'First principles & audit', color: '#2563EB' },
    { key: 'core', label: 'Core Systems', range: 'Days 8–16', desc: 'Labs & Day 15 check', color: '#059669' },
    { key: 'advanced', label: 'Scale & Mastery', range: 'Days 17–24', desc: 'Scale & security', color: '#D97706' },
    { key: 'capstone', label: 'Capstone & Viva', range: 'Days 25–30', desc: 'Build & certificate', color: '#7C3AED' },
  ];

  let state = {
    title: 'Career Track',
    slug: 'full-stack-developer',
    roadmapId: null,
    isLive: false,
    days: [],
    activeStage: 'all',
    certMessage: '',
  };

  function syncHeaderBadges() {
    const dur = document.getElementById('roadmapDurationBadge');
    const pace = document.getElementById('roadmapPaceBadge');
    const pctEl = document.getElementById('roadmapPercentage');
    const barEl = document.getElementById('roadmapProgressBar');
    const counterEl = document.getElementById('roadmapTasksCounter');
    const total = state.days.length || 30;
    const done = state.days.filter((d) => Boolean(d.completed)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    if (dur) dur.innerHTML = `<i class="bi bi-calendar3 me-1"></i> ${total}-Day Track`;
    if (pace) pace.innerHTML = `<i class="bi bi-lightning-charge me-1"></i> Day-by-Day Mastery`;
    if (state.isLive) {
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (barEl) {
        barEl.style.width = `${pct}%`;
        barEl.setAttribute('aria-valuenow', String(pct));
      }
      if (counterEl) counterEl.textContent = `${done} / ${total} days completed`;
    }

    // Always ensure legacy week accordion & week route map stay hidden
    const legacyWeeks = document.getElementById('weeksContainer');
    if (legacyWeeks) {
      legacyWeeks.classList.add('d-none');
      legacyWeeks.style.display = 'none';
    }
    const legacyRouteMap = document.getElementById('studentRouteMapCard');
    if (legacyRouteMap) {
      legacyRouteMap.classList.add('d-none');
      legacyRouteMap.style.display = 'none';
    }
  }

  function renderWorkspace(mount) {
    syncHeaderBadges();
    const total = state.days.length || 30;
    const done = state.days.filter((d) => Boolean(d.completed)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const filtered = state.activeStage === 'all'
      ? state.days
      : state.days.filter((d) => d.stageTag === state.activeStage);

    const pillsHtml = STAGES.map((st) => {
      const isActive = st.key === state.activeStage;
      const stageCount = st.key === 'all' ? state.days.length : state.days.filter((d) => d.stageTag === st.key).length;
      const stageDone = st.key === 'all' ? done : state.days.filter((d) => d.stageTag === st.key && d.completed).length;
      return `
        <button type="button" data-stage-key="${st.key}"
          style="text-align:left;padding:0.7rem 0.85rem;border-radius:12px;border:1px solid ${isActive ? '#2563EB' : '#E2E8F0'};background:${isActive ? '#2563EB' : '#FFFFFF'};color:${isActive ? '#FFFFFF' : '#0F172A'};cursor:pointer;transition:all .15s ease;">
          <div style="font-size:0.68rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:${isActive ? '#DBEAFE' : st.color};">${esc(st.range)}</div>
          <div style="font-size:0.86rem;font-weight:700;margin-top:0.15rem;">${esc(st.label)}</div>
          <div style="font-size:0.72rem;margin-top:0.15rem;color:${isActive ? '#EFF6FF' : '#475569'};">${state.isLive ? `${stageDone}/${stageCount} done` : esc(st.desc)}</div>
        </button>
      `;
    }).join('');

    const dayCardsHtml = filtered.map((d) => {
      const isDone = Boolean(d.completed);
      const res = d.resource && typeof d.resource === 'object' ? d.resource : {};
      const safeDocUrl = /^https?:\/\//i.test(res.url || '') ? res.url : '';
      const hasVideo = Boolean(res.videoId && res.videoStatus === 'ready');
      const videoBadge = hasVideo
        ? `<a href="https://www.youtube.com/watch?v=${encodeURIComponent(res.videoId)}" target="_blank" rel="noopener noreferrer" style="font-size:0.72rem;font-weight:700;color:#059669;background:#ECFDF5;border:1px solid #A7F3D0;padding:0.15rem 0.5rem;border-radius:999px;text-decoration:none;">▶ Watch Video</a>`
        : `<span style="font-size:0.7rem;font-weight:600;color:#475569;background:#FFFFFF;border:1px solid #E2E8F0;padding:0.12rem 0.5rem;border-radius:999px;">Video: Coming Soon</span>`;

      const stageLabel = d.stageTag === 'foundation' ? 'Foundation'
        : d.stageTag === 'core' ? 'Core Systems'
          : d.stageTag === 'advanced' ? 'Advanced' : 'Capstone';

      const toggleBtn = (state.isLive && d.id)
        ? `<button type="button" data-toggle-task-id="${esc(d.id)}"
             style="padding:0.4rem 0.8rem;border-radius:8px;font-size:0.75rem;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;border:1px solid ${isDone ? '#059669' : '#2563EB'};background:${isDone ? '#ECFDF5' : '#2563EB'};color:${isDone ? '#059669' : '#FFFFFF'};">
             ${isDone ? '✓ Completed' : 'Mark Day Done'}
           </button>`
        : '';

      return `
        <div style="height:100%;padding:1rem 1.05rem;border-radius:14px;border:1px solid ${isDone ? '#A7F3D0' : '#E2E8F0'};background:${isDone ? '#F0FDF4' : '#FFFFFF'};display:flex;flex-direction:column;gap:0.45rem;box-shadow:0 4px 12px -6px rgba(15,23,42,0.06);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
            <div style="display:flex;align-items:center;gap:0.4rem;min-width:0;">
              <span style="font-size:0.72rem;font-weight:800;color:#2563EB;background:#EFF6FF;padding:0.16rem 0.58rem;border-radius:999px;white-space:nowrap;">Day ${Number(d.dayNumber)}</span>
              <span style="font-size:0.68rem;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.03em;white-space:nowrap;">${stageLabel}</span>
            </div>
            ${videoBadge}
          </div>
          <div style="font-size:0.95rem;font-weight:800;color:#0F172A;line-height:1.3;">${esc(d.title)}</div>
          ${d.learningObjective ? `<div style="font-size:0.8rem;color:#334155;line-height:1.45;">${esc(d.learningObjective)}</div>` : ''}
          <div style="font-size:0.78rem;color:#475569;line-height:1.45;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:0.55rem 0.7rem;">${esc(d.description)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:nowrap;gap:0.65rem;margin-top:auto;padding-top:0.6rem;border-top:1px solid #F1F5F9;">
            <div style="display:flex;flex-direction:column;gap:0.12rem;min-width:0;font-size:0.74rem;color:#475569;">
              <span style="white-space:nowrap;">~${Number(d.estimatedHours || 3)}h · ${esc(d.type || 'learn')}</span>
              ${safeDocUrl ? `<a href="${esc(safeDocUrl)}" target="_blank" rel="noopener noreferrer" style="color:#2563EB;font-weight:600;text-decoration:none;white-space:nowrap;">Reference Docs →</a>` : ''}
            </div>
            ${toggleBtn}
          </div>
        </div>
      `;
    }).join('');

    const certBanner = (state.isLive && state.roadmapId)
      ? `<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.8rem 1rem;border-radius:12px;background:${done >= total ? '#ECFDF5' : '#F8FAFC'};border:1px solid ${done >= total ? '#A7F3D0' : '#E2E8F0'};margin-bottom:1rem;">
           <div style="font-size:0.82rem;color:#0F172A;">
             <strong>Course Certificate (${esc(state.title)}):</strong>
             ${done >= total ? 'All 30 days completed — ready to issue your independent credential!' : `${done}/${total} days complete (${pct}%). Finish all 30 days to unlock this course's certificate.`}
             ${state.certMessage ? `<div style="color:#2563EB;font-weight:600;margin-top:0.2rem;">${esc(state.certMessage)}</div>` : ''}
           </div>
           <button type="button" id="btnClaimCourseCert" ${done >= total ? '' : 'disabled'}
             style="padding:0.45rem 0.9rem;border-radius:10px;font-size:0.8rem;font-weight:700;border:none;cursor:${done >= total ? 'pointer' : 'not-allowed'};background:${done >= total ? '#059669' : '#CBD5E1'};color:${done >= total ? '#FFFFFF' : '#475569'};">
             <i class="bi bi-award"></i> Claim Certificate
           </button>
         </div>`
      : '';

    mount.innerHTML = `
      <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:1.25rem;box-shadow:0 20px 45px -12px rgba(15,23,42,0.08);margin-bottom:1.5rem;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;margin-bottom:0.9rem;">
          <div>
            <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#2563EB;">30-Day Day-by-Day Curriculum</div>
            <h4 style="margin:0.15rem 0 0;font-size:1.15rem;font-weight:800;color:#0F172A;">${esc(state.title)} — Day 1 to Day ${total}</h4>
          </div>
          <span style="font-size:0.75rem;font-weight:600;color:#475569;background:#F1F5F9;border:1px solid #E2E8F0;padding:0.35rem 0.7rem;border-radius:999px;">
            ${state.isLive ? `${done} / ${total} days done (${pct}%)` : 'Preview Mode · 30 Days'}
          </span>
        </div>
        ${certBanner}
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.6rem;margin-bottom:1rem;">
          ${pillsHtml}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:0.85rem;">
          ${dayCardsHtml}
        </div>
      </div>
    `;

    mount.querySelectorAll('button[data-stage-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeStage = btn.getAttribute('data-stage-key');
        renderWorkspace(mount);
      });
    });

    mount.querySelectorAll('button[data-toggle-task-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const taskId = btn.getAttribute('data-toggle-task-id');
        btn.disabled = true;
        try {
          const token = getToken();
          const resp = await fetch(`${getApiBase()}/api/roadmaps/tasks/${encodeURIComponent(taskId)}/toggle`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
          const json = await resp.json().catch(() => ({}));
          if (resp.ok && json?.success) {
            const target = state.days.find((x) => String(x.id) === String(taskId));
            if (target) target.completed = !target.completed;
          } else {
            alert(json?.message || 'Could not update day status.');
          }
        } catch (err) {
          alert('Network error updating day status.');
        } finally {
          renderWorkspace(mount);
        }
      });
    });

    const certBtn = document.getElementById('btnClaimCourseCert');
    if (certBtn && !certBtn.disabled) {
      certBtn.addEventListener('click', async () => {
        certBtn.disabled = true;
        try {
          const token = getToken();
          const resp = await fetch(`${getApiBase()}/api/readiness/certificates/issue`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ roadmapId: state.roadmapId }),
          });
          const json = await resp.json().catch(() => ({}));
          if (resp.ok && json?.success && json?.data?.certificate) {
            const c = json.data.certificate;
            state.certMessage = `Issued! Certificate ID: ${c.certificateId} (View on Skill Passport)`;
          } else {
            state.certMessage = json?.message || 'Could not issue certificate yet.';
          }
        } catch (_) {
          state.certMessage = 'Network error issuing certificate.';
        }
        renderWorkspace(mount);
      });
    }
  }

  async function apiGetJson(endpoint, needsAuth = false) {
    if (window.API && typeof window.API.get === 'function') {
      try {
        return await window.API.get(endpoint, { auth: needsAuth });
      } catch (_) {}
    }
    const headers = {};
    if (needsAuth) {
      const token = getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${getApiBase()}/api${endpoint}`, { headers });
    if (!res.ok) return null;
    return await res.json();
  }

  function renderOfflineState(mount) {
    mount.innerHTML = `
      <div class="p-4 bg-white rounded-4 border text-center" style="border-color:#E2E8F0 !important;">
        <div class="mb-2 text-primary"><i class="bi bi-cloud-slash fs-2" aria-hidden="true"></i></div>
        <h3 class="h6 fw-bold mb-1" style="color:#0F172A;">Unable to load 30-day schedule right now</h3>
        <p class="small text-secondary mb-3">Please check your connection or retry. You can also browse all 44 tracks below.</p>
        <button type="button" class="btn cp-btn-primary btn-sm rounded-pill px-4" id="btnRetryThirtyDay">Retry Loading</button>
      </div>
    `;
    const btn = document.getElementById('btnRetryThirtyDay');
    if (btn) btn.addEventListener('click', () => initThirtyDayWorkspace());
  }

  async function initThirtyDayWorkspace() {
    const mount = document.getElementById('thirtyDayStageBanner');
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const requestedSlug = (params.get('track') || params.get('slug') || params.get('career') || '').toLowerCase().trim();
    const token = getToken();

    // Hide legacy week container immediately
    const legacyWeeks = document.getElementById('weeksContainer');
    if (legacyWeeks) {
      legacyWeeks.classList.add('d-none');
      legacyWeeks.style.display = 'none';
    }

    // 1. If authenticated & no explicit preview slug requested, load student's live 30-day roadmap (with API failover)
    if (token && !requestedSlug) {
      try {
        const requestedRoadmapId = (params.get('roadmapId') || '').trim();
        const endpoint = requestedRoadmapId
          ? `/roadmaps/current?roadmapId=${encodeURIComponent(requestedRoadmapId)}`
          : '/roadmaps/current';
        let json = await apiGetJson(endpoint, true);
        let d = json?.data;

        // If default active roadmap is a shorter ITCL prerequisite track, auto-select the active 30-day career roadmap
        if (d?.hasRoadmap && Array.isArray(d.activeRoadmaps) && !requestedRoadmapId && (!Array.isArray(d.days) || d.days.length < 30)) {
          const careerMatch = d.activeRoadmaps.find((r) => {
            const s = String(r.career?.slug || r.careerSlug || r.slug || '').toLowerCase();
            const t = String(r.career?.title || r.careerTitle || r.title || '').toLowerCase();
            return (s && !s.startsWith('itcl')) && !t.includes('itcl');
          });
          if (careerMatch && (careerMatch.id || careerMatch._id)) {
            const j2 = await apiGetJson(`/roadmaps/current?roadmapId=${encodeURIComponent(careerMatch.id || careerMatch._id)}`, true);
            if (j2?.data?.hasRoadmap && Array.isArray(j2.data.days) && j2.data.days.length > 0) {
              json = j2;
              d = j2.data;
            }
          }
        }

        if (d?.hasRoadmap && Array.isArray(d.days) && d.days.length > 0) {
          state.isLive = true;
          state.roadmapId = d.roadmap?.id || d.roadmap?._id || d.id || null;
          const activeMeta = Array.isArray(d.activeRoadmaps)
            ? d.activeRoadmaps.find((r) => String(r.id || r._id) === String(state.roadmapId))
            : null;
          state.title = d.roadmap?.careerSnapshot?.title || d.career?.title || activeMeta?.career?.title || activeMeta?.careerTitle || 'Full-Stack Developer';
          state.slug = d.roadmap?.careerSnapshot?.slug || d.career?.slug || activeMeta?.career?.slug || activeMeta?.careerSlug || 'full-stack-developer';
          state.days = d.days;
          renderWorkspace(mount);
          return;
        }
      } catch (_) {}
    }

    // 2. Fallback: load public 30-day preview via API failover for requested slug (or full-stack-developer)
    const fallbackSlug = requestedSlug || 'full-stack-developer';
    try {
      const json = await apiGetJson(`/roadmaps/30day/${encodeURIComponent(fallbackSlug)}`, false);
      if (json?.success && json?.data?.track) {
        state.isLive = false;
        state.roadmapId = null;
        state.title = json.data.track.title;
        state.slug = json.data.track.slug;
        state.days = json.data.track.days;
        renderWorkspace(mount);
        return;
      }
    } catch (_) {}

    renderOfflineState(mount);
  }

  // Keep legacy week container & week route map hidden even if roadmap.js re-renders them after async load
  const observer = new MutationObserver(() => {
    const legacyWeeks = document.getElementById('weeksContainer');
    if (legacyWeeks && !legacyWeeks.classList.contains('d-none')) {
      legacyWeeks.classList.add('d-none');
      legacyWeeks.style.display = 'none';
    }
    const legacyRouteMap = document.getElementById('studentRouteMapCard');
    if (legacyRouteMap && !legacyRouteMap.classList.contains('d-none')) {
      legacyRouteMap.classList.add('d-none');
      legacyRouteMap.style.display = 'none';
    }
    if (state.days.length > 0) {
      const dur = document.getElementById('roadmapDurationBadge');
      if (dur && /week/i.test(dur.textContent || '')) {
        dur.innerHTML = `<i class="bi bi-calendar3 me-1"></i> ${state.days.length}-Day Track`;
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initThirtyDayWorkspace();
      observer.observe(document.body, { childList: true, subtree: true });
    });
  } else {
    initThirtyDayWorkspace();
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
