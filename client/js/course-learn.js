/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * course-learn.js — Clean Tabular Course Player & Task Runner
 * Opens when a learner clicks "Resume" or any track card.
 * Uses window.API.get(...) failover across local/live endpoints.
 */
(function () {
  'use strict';

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    const s = String(url || '').trim();
    return /^https?:\/\//i.test(s) ? s : '#';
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

  async function apiGet(endpoint, auth = false) {
    if (window.API && typeof window.API.get === 'function') {
      try {
        return await window.API.get(endpoint, { auth });
      } catch (_) {}
    }
    const headers = {};
    if (auth) {
      const t = getToken();
      if (t) headers.Authorization = `Bearer ${t}`;
    }
    const r = await fetch(`${getApiBase()}/api${endpoint}`, { headers });
    if (!r.ok) return null;
    return await r.json();
  }

  const state = {
    title: 'Career Track',
    slug: 'full-stack-developer',
    roadmapId: null,
    isLive: false,
    lang: 'en',
    stage: 'all',
    days: [],
    activeDay: null,
  };

  let lessonModal = null;
  let activeYtPlayer = null;
  let ytPollTimer = null;
  let ytAllowedTime = 0;
  let ytLastTick = 0;

  function destroyYtPlayer() {
    if (ytPollTimer) {
      clearInterval(ytPollTimer);
      ytPollTimer = null;
    }
    if (activeYtPlayer && typeof activeYtPlayer.destroy === 'function') {
      try { activeYtPlayer.destroy(); } catch (_) {}
    }
    activeYtPlayer = null;
    ytAllowedTime = 0;
    ytLastTick = 0;
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function updatePlayerUi(isPlaying, cur, dur) {
    const playBtn = document.getElementById('learnPlayPauseBtn');
    const timeEl = document.getElementById('learnVideoTime');
    const fillEl = document.getElementById('learnVideoFill');
    if (playBtn) {
      playBtn.innerHTML = isPlaying
        ? '<i class="bi bi-pause-fill me-1" aria-hidden="true"></i>Pause'
        : '<i class="bi bi-play-fill me-1" aria-hidden="true"></i>Play';
    }
    if (timeEl) timeEl.textContent = `${formatSec(cur)} / ${formatSec(dur)}`;
    if (fillEl && dur > 0) {
      fillEl.style.width = `${Math.min(100, Math.max(0, (cur / dur) * 100)).toFixed(1)}%`;
    }
  }

  function mountLockedYouTubePlayer(vidWrap, vidId, titleText) {
    destroyYtPlayer();
    const playerDomId = `learnYtPlayer_${Date.now()}`;
    vidWrap.innerHTML = `
      <div class="learn-video-frame">
        <div id="${playerDomId}"></div>
        <div class="learn-video-shield" id="learnVideoShield" title="Click to Play / Pause (seeking disabled)" aria-label="Toggle play or pause"></div>
      </div>
      <div class="learn-video-controls">
        <button type="button" class="btn btn-sm cp-btn-primary rounded-pill px-3 fw-semibold" id="learnPlayPauseBtn" style="min-width:92px;">
          <i class="bi bi-play-fill me-1" aria-hidden="true"></i>Play
        </button>
        <div class="learn-video-track" aria-hidden="true">
          <div class="learn-video-track-fill" id="learnVideoFill"></div>
        </div>
        <span class="small font-mono text-secondary" id="learnVideoTime" style="font-size:0.76rem; white-space:nowrap;">0:00 / 0:00</span>
        <button type="button" class="btn btn-sm btn-outline-secondary rounded-circle d-inline-flex align-items-center justify-content-center" id="learnMuteBtn" style="width:32px;height:32px;" aria-label="Toggle mute">
          <i class="bi bi-volume-up-fill" aria-hidden="true"></i>
        </button>
        <span class="learn-seek-lock-pill d-none d-sm-inline-flex"><i class="bi bi-lock-fill" aria-hidden="true"></i>Play / Pause only</span>
      </div>
    `;

    const togglePlay = () => {
      if (!activeYtPlayer || typeof activeYtPlayer.getPlayerState !== 'function') return;
      const st = activeYtPlayer.getPlayerState();
      if (st === 1) activeYtPlayer.pauseVideo();
      else activeYtPlayer.playVideo();
    };

    const playBtn = document.getElementById('learnPlayPauseBtn');
    const shield = document.getElementById('learnVideoShield');
    const muteBtn = document.getElementById('learnMuteBtn');
    if (playBtn) playBtn.addEventListener('click', togglePlay);
    if (shield) {
      shield.addEventListener('click', togglePlay);
      shield.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        if (!activeYtPlayer) return;
        if (activeYtPlayer.isMuted()) {
          activeYtPlayer.unMute();
          muteBtn.innerHTML = '<i class="bi bi-volume-up-fill" aria-hidden="true"></i>';
        } else {
          activeYtPlayer.mute();
          muteBtn.innerHTML = '<i class="bi bi-volume-mute-fill" aria-hidden="true"></i>';
        }
      });
    }

    const initPlayer = () => {
      if (!window.YT || !window.YT.Player || !document.getElementById(playerDomId)) return false;
      activeYtPlayer = new window.YT.Player(playerDomId, {
        host: 'https://www.youtube-nocookie.com',
        videoId: vidId,
        playerVars: {
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            ytAllowedTime = 0;
            ytLastTick = Date.now();
            updatePlayerUi(false, 0, e.target.getDuration?.() || 0);
          },
          onStateChange: (e) => {
            const playing = e.data === window.YT.PlayerState.PLAYING;
            if (playing) ytLastTick = Date.now();
            const dur = e.target.getDuration?.() || 0;
            const cur = e.target.getCurrentTime?.() || 0;
            updatePlayerUi(playing, cur, dur);
          },
        },
      });

      ytPollTimer = setInterval(() => {
        if (!activeYtPlayer || typeof activeYtPlayer.getCurrentTime !== 'function') return;
        const st = activeYtPlayer.getPlayerState?.();
        const cur = Number(activeYtPlayer.getCurrentTime() || 0);
        const dur = Number(activeYtPlayer.getDuration?.() || 0);
        const now = Date.now();

        if (st === 1) {
          const dt = Math.max(0, (now - ytLastTick) / 1000);
          ytLastTick = now;
          const rate = Number(activeYtPlayer.getPlaybackRate?.() || 1);
          ytAllowedTime = Math.min(dur || (ytAllowedTime + dt * rate), ytAllowedTime + dt * rate);
          // Snap back if user attempts to seek forward or backward
          if (Math.abs(cur - ytAllowedTime) > 2.2) {
            activeYtPlayer.seekTo(ytAllowedTime, true);
            updatePlayerUi(true, ytAllowedTime, dur);
            return;
          }
          // Keep allowedTime synced within tiny drift
          if (Math.abs(cur - ytAllowedTime) <= 2.2) ytAllowedTime = Math.max(ytAllowedTime, cur);
          updatePlayerUi(true, cur, dur);
        } else {
          ytLastTick = now;
          if (st === 2 && Math.abs(cur - ytAllowedTime) > 2.2) {
            activeYtPlayer.seekTo(ytAllowedTime, true);
          }
          updatePlayerUi(false, ytAllowedTime, dur);
        }
      }, 400);
      return true;
    };

    if (!initPlayer()) {
      const waitTimer = setInterval(() => {
        if (initPlayer() || !document.getElementById(playerDomId)) {
          clearInterval(waitTimer);
        }
      }, 150);
    }
  }

  function showAlert(msg, type = 'info') {
    const el = document.getElementById('learnAlert');
    if (!el) return;
    el.innerHTML = `<div class="alert alert-${type} alert-dismissible fade show py-2 px-3 small mb-3" role="alert">${esc(msg)}<button type="button" class="btn-close p-2" data-bs-dismiss="alert" aria-label="Close"></button></div>`;
  }

  function getStageKey(dayNum) {
    if (dayNum <= 7) return 'foundation';
    if (dayNum <= 16) return 'core';
    if (dayNum <= 24) return 'advanced';
    return 'capstone';
  }

  function extractYtId(val) {
    if (!val) return null;
    if (typeof val === 'object') {
      return extractYtId(val.videoId || val.id || val.url);
    }
    const s = String(val).trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function getVideoId(day) {
    if (!day) return null;
    const langBucket = day.videosByLang?.[state.lang] || day.resource?.videosByLang?.[state.lang];
    return (
      extractYtId(langBucket?.[0]) ||
      extractYtId(day.videoId) ||
      extractYtId(day.resource?.videoId) ||
      extractYtId(day.resource?.videoUrl) ||
      extractYtId(day.resource?.video) ||
      extractYtId(day.video) ||
      extractYtId(Array.isArray(day.videos) ? day.videos[0] : null) ||
      null
    );
  }

  function updateSummary() {
    const total = state.days.length || 30;
    const done = state.days.filter((d) => Boolean(d.completed)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const titleEl = document.getElementById('learnTrackTitle');
    const heroTitleEl = document.getElementById('learnHeroTitle');
    const durMetaEl = document.getElementById('learnDurationMeta');
    const ringEl = document.getElementById('learnProgressRing');
    const pctEl = document.getElementById('learnProgressPct');
    const barEl = document.getElementById('learnLinearBar');
    const textEl = document.getElementById('learnProgressText');
    const modeEl = document.getElementById('learnModeBadge');
    const certBtn = document.getElementById('learnClaimCertBtn');

    if (titleEl) titleEl.textContent = state.title;
    if (heroTitleEl) heroTitleEl.textContent = state.title;
    if (durMetaEl) durMetaEl.innerHTML = `<i class="bi bi-calendar3 me-1" aria-hidden="true"></i>${total}-Day Track`;
    if (ringEl) ringEl.style.setProperty('--pct', `${pct}%`);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;
    if (textEl) textEl.textContent = `${done} / ${total} days completed`;
    if (modeEl) modeEl.textContent = state.isLive ? 'Active Enrolled Track' : 'Read-Only Curriculum Preview';
    if (certBtn) {
      const unlocked = state.isLive && total > 0 && done >= total;
      certBtn.disabled = !unlocked;
      certBtn.style.background = unlocked ? '#059669' : '#F1F5F9';
      certBtn.style.borderColor = unlocked ? '#059669' : '#CBD5E1';
      certBtn.style.color = unlocked ? '#FFFFFF' : '#475569';
    }
  }

  function renderTable() {
    const tbody = document.getElementById('learnTableBody');
    if (!tbody) return;

    const filtered = state.days.filter((d, idx) => {
      if (state.stage === 'all') return true;
      const num = Number(d.dayNumber || idx + 1);
      return getStageKey(num) === state.stage;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-5 text-secondary">No lessons found for this stage.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((day, idx) => {
      const num = Number(day.dayNumber || idx + 1);
      const stage = day.stageTag || getStageKey(num);
      const done = Boolean(day.completed);
      const vidId = getVideoId(day);
      const hasDoc = Boolean(day.resource?.url);
      const statusHtml = done
        ? '<span class="learn-status-done"><i class="bi bi-check-circle-fill" aria-hidden="true"></i>Completed</span>'
        : '<span class="learn-status-pending"><i class="bi bi-circle" aria-hidden="true"></i>Pending</span>';
      const resText = vidId
        ? '<span class="text-primary fw-semibold small"><i class="bi bi-play-circle-fill me-1" aria-hidden="true"></i>Video ready</span>'
        : (hasDoc ? '<span class="text-secondary small"><i class="bi bi-journal-text me-1" aria-hidden="true"></i>Docs ready</span>' : '<span class="text-muted small">&mdash;</span>');

      const delay = Math.min(idx * 22, 320);
      return `
        <tr class="learn-row-reveal" style="animation-delay:${delay}ms;">
          <td data-cell="no"><span class="learn-num-box">${num}</span></td>
          <td data-cell="task">
            <span class="fw-semibold">${esc(day.title || `Day ${num} Lesson`)}</span>
            <span class="learn-stage-pill">${esc(stage)}</span>
          </td>
          <td data-cell="status">${statusHtml}</td>
          <td data-cell="res">${resText}</td>
          <td data-cell="actions" style="text-align:right;">
            <button type="button" class="learn-action-btn${done ? ' is-done' : ''}" data-open-day="${num}">
              <span>${done ? 'Review task' : 'View task / lecture'}</span>
              <i class="bi ${done ? 'bi-check2' : 'bi-play-fill'}" aria-hidden="true"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
    tbody.setAttribute('aria-busy', 'false');

    tbody.querySelectorAll('[data-open-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dayNum = Number(btn.getAttribute('data-open-day'));
        const day = state.days.find((d, i) => Number(d.dayNumber || i + 1) === dayNum);
        if (day) openLessonModal(day, dayNum);
      });
    });
  }

  function openLessonModal(day, dayNum) {
    state.activeDay = day;
    const meta = document.getElementById('lessonModalMeta');
    const title = document.getElementById('lessonModalTitle');
    const desc = document.getElementById('lessonModalDesc');
    const task = document.getElementById('lessonModalTask');
    const vidWrap = document.getElementById('lessonVideoWrap');
    const docsLink = document.getElementById('lessonDocsLink');
    const toggleBtn = document.getElementById('lessonToggleDoneBtn');

    const stage = day.stageTag || getStageKey(dayNum);
    if (meta) meta.textContent = `Day ${dayNum} · ${stage.toUpperCase()} · ${state.lang === 'hi' ? 'हिंदी' : 'English'}`;
    if (title) title.textContent = day.title || `Day ${dayNum}`;
    if (desc) desc.textContent = day.learningObjective || day.description || 'Complete the guided reading and practice task below.';
    if (task) task.textContent = day.description && day.description !== desc?.textContent ? day.description : '';

    const vidId = getVideoId(day);
    if (vidWrap) {
      if (vidId) {
        mountLockedYouTubePlayer(vidWrap, vidId, day.title || 'Lecture video');
      } else {
        destroyYtPlayer();
        vidWrap.innerHTML = '<div class="p-3 bg-white rounded-3 border small text-secondary" style="border-color:#E2E8F0 !important;"><i class="bi bi-play-btn text-primary me-2" aria-hidden="true"></i>Video tutorial queued — use the reference docs below to complete this day right away.</div>';
      }
    }

    if (docsLink) {
      const url = safeUrl(day.resource?.url);
      if (url !== '#') {
        docsLink.href = url;
        docsLink.classList.remove('d-none');
      } else {
        docsLink.classList.add('d-none');
      }
    }

    if (toggleBtn) {
      if (!state.isLive || !day.id) {
        toggleBtn.disabled = true;
        toggleBtn.textContent = 'Enroll to track progress';
      } else {
        toggleBtn.disabled = false;
        toggleBtn.textContent = day.completed ? 'Completed (Undo)' : 'Mark Day Done';
      }
    }

    if (lessonModal) lessonModal.show();
  }

  async function toggleActiveDay() {
    const day = state.activeDay;
    if (!day || !state.isLive || !day.id) return;
    const btn = document.getElementById('lessonToggleDoneBtn');
    if (btn) btn.disabled = true;
    try {
      const res = await (window.API?.patch
        ? window.API.patch(`/roadmaps/tasks/${encodeURIComponent(day.id)}/toggle`, {}, { auth: true })
        : fetch(`${getApiBase()}/api/roadmaps/tasks/${encodeURIComponent(day.id)}/toggle`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' },
          }).then((r) => r.json()));
      if (res?.success !== false) {
        day.completed = !day.completed;
        updateSummary();
        renderTable();
        if (btn) {
          btn.disabled = false;
          btn.textContent = day.completed ? 'Completed (Undo)' : 'Mark Day Done';
        }
      }
    } catch (err) {
      showAlert(err.message || 'Could not update task status.', 'danger');
      if (btn) btn.disabled = false;
    }
  }

  async function loadCourse() {
    const params = new URLSearchParams(window.location.search);
    const requestedSlug = (params.get('track') || params.get('slug') || '').toLowerCase().trim();
    const requestedRoadmapId = (params.get('roadmapId') || '').trim();
    const token = getToken();

    if (token && (requestedRoadmapId || !requestedSlug)) {
      const endpoint = requestedRoadmapId
        ? `/roadmaps/current?roadmapId=${encodeURIComponent(requestedRoadmapId)}`
        : '/roadmaps/current';
      const json = await apiGet(endpoint, true);
      const d = json?.data;
      if (d?.hasRoadmap && Array.isArray(d.days) && d.days.length > 0) {
        const returnedId = String(d.roadmap?.id || d.roadmap?._id || d.id || '');
        const returnedSlug = String(d.roadmap?.careerSnapshot?.slug || d.career?.slug || '').toLowerCase();
        const matchesRequested = (!requestedRoadmapId || returnedId === requestedRoadmapId)
          && (!requestedSlug || !returnedSlug || returnedSlug === requestedSlug);
        if (matchesRequested) {
          state.isLive = true;
          state.roadmapId = returnedId || null;
          const activeMeta = Array.isArray(d.activeRoadmaps)
            ? d.activeRoadmaps.find((r) => String(r.id || r._id) === state.roadmapId)
            : null;
          state.title = d.roadmap?.careerSnapshot?.title || d.career?.title || activeMeta?.career?.title || activeMeta?.careerTitle || (requestedSlug || 'Course Track');
          state.slug = returnedSlug || activeMeta?.career?.slug || activeMeta?.careerSlug || requestedSlug || 'full-stack-developer';
          state.days = d.days;
          // Hydrate cached d30 videos if any live enrolled day is missing videoId
          const missingAnyVideo = state.days.some((dy) => !getVideoId(dy));
          if (missingAnyVideo && state.slug) {
            try {
              const previewJson = await apiGet(`/roadmaps/30day/${encodeURIComponent(state.slug)}?lang=${encodeURIComponent(state.lang)}`, false);
              const pDays = previewJson?.data?.track?.days;
              if (Array.isArray(pDays) && pDays.length > 0) {
                const byDay = new Map(pDays.map((pd) => [Number(pd.dayNumber), pd]));
                state.days = state.days.map((dy, i) => {
                  const num = Number(dy.dayNumber || i + 1);
                  const pd = byDay.get(num);
                  if (!pd) return dy;
                  return {
                    ...dy,
                    videos: Array.isArray(dy.videos) && dy.videos.length ? dy.videos : (pd.videos || []),
                    videosByLang: dy.videosByLang || pd.videosByLang,
                    resource: {
                      ...(pd.resource || {}),
                      ...(dy.resource || {}),
                      videoId: dy.resource?.videoId || pd.resource?.videoId || '',
                    },
                  };
                });
              }
            } catch (_) {}
          }
          updateSummary();
          renderTable();
          return;
        }
      }
    }

    const slug = requestedSlug || 'full-stack-developer';
    const json = await apiGet(`/roadmaps/30day/${encodeURIComponent(slug)}?lang=${encodeURIComponent(state.lang)}`, false);
    if (json?.success && json?.data?.track) {
      state.isLive = false;
      state.title = json.data.track.title;
      state.slug = json.data.track.slug;
      state.days = json.data.track.days || [];
      updateSummary();
      renderTable();
      return;
    }

    const tbody = document.getElementById('learnTableBody');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-5 text-secondary">Could not load this track right now. <a href="roadmap.html" class="fw-semibold text-primary">Back to Roadmap</a></td></tr>';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const modalEl = document.getElementById('lessonModal');
    if (modalEl && window.bootstrap) {
      lessonModal = new window.bootstrap.Modal(modalEl);
      modalEl.addEventListener('hidden.bs.modal', () => {
        destroyYtPlayer();
        const vw = document.getElementById('lessonVideoWrap');
        if (vw) vw.innerHTML = '';
      });
    }

    document.querySelectorAll('#learnStageFilters .learn-filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#learnStageFilters .learn-filter-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.stage = btn.getAttribute('data-stage') || 'all';
        renderTable();
      });
    });

    document.querySelectorAll('.learn-lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.learn-lang-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.lang = btn.getAttribute('data-lang') || 'en';
        try { localStorage.setItem('disheera_video_lang', state.lang); } catch (_) {}
        if (!state.isLive) {
          loadCourse();
        } else {
          renderTable();
        }
      });
    });

    const toggleBtn = document.getElementById('lessonToggleDoneBtn');
    if (toggleBtn) toggleBtn.addEventListener('click', toggleActiveDay);

    loadCourse();
  });
})();
