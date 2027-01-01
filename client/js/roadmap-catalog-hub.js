/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * roadmap-catalog-hub.js
 * Light-theme Active Roadmap Discovery Hub (inspired by modular learning cockpit):
 * - Recommended 3-card row
 * - Browse All 44 Career Tracks (live search, category filter pills, pagination)
 * - Right sticky rail: real week streak calendar + quick actions / live leaderboard trigger
 *
 * Strictly zero fake leaderboard users, zero fake watch hours, zero dark/purple slop.
 */
(function () {
  'use strict';

  const FALLBACK_TRACKS = [
    { slug: 'front-end-developer', title: 'Front-End Developer', category: 'development', icon: 'bi-window-fullscreen' },
    { slug: 'full-stack-developer', title: 'Full-Stack Developer', category: 'development', icon: 'bi-stack' },
    { slug: 'backend-engineer', title: 'Backend Engineer', category: 'development', icon: 'bi-hdd-network' },
    { slug: 'mobile-app-developer', title: 'Mobile App Developer', category: 'development', icon: 'bi-phone' },
    { slug: 'qa-automation-engineer', title: 'QA Automation Engineer', category: 'development', icon: 'bi-check2-square' },
    { slug: 'devops-cloud-engineer', title: 'DevOps & Cloud Engineer', category: 'development', icon: 'bi-cloud-arrow-up' },
    { slug: 'game-developer', title: 'Game Developer', category: 'development', icon: 'bi-controller' },
    { slug: 'blockchain-web3-developer', title: 'Blockchain & Web3 Developer', category: 'development', icon: 'bi-hexagon' },
    { slug: 'system-design-architect', title: 'System Design Architect', category: 'development', icon: 'bi-diagram-3-fill' },
    { slug: 'python-developer', title: 'Python Programming & Automation', category: 'development', icon: 'bi-code-square' },
    { slug: 'dsa-competitive-programming', title: 'DSA & Competitive Programming', category: 'development', icon: 'bi-braces' },
    { slug: 'linux-sysadmin', title: 'Linux & Systems Administration', category: 'development', icon: 'bi-terminal-fill' },
    { slug: 'java-developer', title: 'Java & Spring Boot Engineering', category: 'development', icon: 'bi-cup-hot-fill' },
    { slug: 'wordpress-developer', title: 'WordPress & CMS Web Development', category: 'development', icon: 'bi-globe2' },
    { slug: 'ai-ml-engineer', title: 'AI / Machine Learning Engineer', category: 'ai', icon: 'bi-cpu' },
    { slug: 'prompt-engineer', title: 'Prompt Engineer', category: 'ai', icon: 'bi-chat-square-text' },
    { slug: 'genai-engineer', title: 'Generative AI Engineer', category: 'ai', icon: 'bi-stars' },
    { slug: 'ai-automation-n8n', title: 'AI Automation & Workflows (n8n)', category: 'ai', icon: 'bi-lightning-charge-fill' },
    { slug: 'data-analyst', title: 'Data Analyst', category: 'data', icon: 'bi-bar-chart-line-fill' },
    { slug: 'data-scientist', title: 'Data Scientist', category: 'data', icon: 'bi-graph-up' },
    { slug: 'dbms-sql-engineer', title: 'DBMS & SQL Engineering', category: 'data', icon: 'bi-database-fill' },
    { slug: 'data-engineer', title: 'Data Engineering & Pipelines', category: 'data', icon: 'bi-diagram-2-fill' },
    { slug: 'excel-powerbi-specialist', title: 'Advanced Excel, Power BI & Tableau', category: 'data', icon: 'bi-bar-chart-steps' },
    { slug: 'cybersecurity-analyst', title: 'Cybersecurity Analyst', category: 'security', icon: 'bi-shield-check' },
    { slug: 'cloud-security-engineer', title: 'Cloud Security & DevSecOps', category: 'security', icon: 'bi-shield-shaded' },
    { slug: 'ethical-hacker', title: 'Ethical Hacking & Pentesting', category: 'security', icon: 'bi-shield-lock-fill' },
    { slug: 'ui-ux-designer', title: 'UI/UX Designer', category: 'design', icon: 'bi-bezier2' },
    { slug: 'brand-identity-designer', title: 'Brand & Visual Identity Designer', category: 'design', icon: 'bi-award' },
    { slug: 'motion-3d-designer', title: 'Motion Graphics & 3D Designer', category: 'design', icon: 'bi-box' },
    { slug: 'copywriter-content-strategist', title: 'B2B Technical & Creative Copywriter', category: 'design', icon: 'bi-pen-fill' },
    { slug: 'video-editor', title: 'Video Editing & Post-Production', category: 'design', icon: 'bi-film' },
    { slug: 'ai-video-generator', title: 'AI Video Generation & Production', category: 'design', icon: 'bi-camera-reels-fill' },
    { slug: 'canva-designer', title: 'Canva Design & Visual Content', category: 'design', icon: 'bi-palette-fill' },
    { slug: 'graphic-designer', title: 'Graphic Design & Creative Suite', category: 'design', icon: 'bi-vector-pen' },
    { slug: 'ux-researcher', title: 'UX Research & Product Discovery', category: 'design', icon: 'bi-people-fill' },
    { slug: 'technical-product-manager', title: 'Technical Product Manager', category: 'business', icon: 'bi-kanban' },
    { slug: 'financial-analyst', title: 'Financial Analyst & Modeler', category: 'business', icon: 'bi-currency-rupee' },
    { slug: 'business-operations-manager', title: 'Business Operations Manager', category: 'business', icon: 'bi-gear-wide-connected' },
    { slug: 'management-consultant', title: 'Management Consultant', category: 'business', icon: 'bi-briefcase' },
    { slug: 'performance-marketer', title: 'Performance Marketer', category: 'business', icon: 'bi-bullseye' },
    { slug: 'seo-growth-strategist', title: 'SEO & Organic Growth Strategist', category: 'business', icon: 'bi-search' },
    { slug: 'social-media-growth-manager', title: 'Social Media Growth Manager', category: 'business', icon: 'bi-megaphone' },
    { slug: 'hr-manager', title: 'HR Management & Talent Ops', category: 'business', icon: 'bi-person-badge-fill' },
    { slug: 'stock-market-analyst', title: 'Stock Market & Technical Analysis', category: 'business', icon: 'bi-graph-up-arrow' },
  ];

  const CATEGORY_META = {
    all: { label: 'All', color: '#2563EB', bg: '#EFF6FF' },
    development: { label: 'Development', color: '#2563EB', bg: '#EFF6FF' },
    ai: { label: 'AI & Automation', color: '#7C3AED', bg: '#F5F3FF' },
    data: { label: 'Data & BI', color: '#0D9488', bg: '#F0FDFA' },
    security: { label: 'Cybersecurity', color: '#DC2626', bg: '#FEF2F2' },
    design: { label: 'Design & Video', color: '#DB2777', bg: '#FDF2F8' },
    business: { label: 'Business & Finance', color: '#D97706', bg: '#FFFBEB' },
  };

  const RECOMMENDED_SLUGS = ['system-design-architect', 'devops-cloud-engineer', 'genai-engineer'];
  const PAGE_SIZE = 12;

  let activeCategory = 'all';
  let searchQuery = '';
  let currentPage = 1;

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderWeekStrip() {
    const stripEl = document.getElementById('hubWeekStrip');
    const rangeEl = document.getElementById('hubWeekRange');
    const streakCountEl = document.getElementById('hubStreakCount');
    const longestCountEl = document.getElementById('hubLongestStreak');
    if (!stripEl) return;

    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(today);
    monday.setDate(today.getDate() - dayOfWeek);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const fmt = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    if (rangeEl) rangeEl.textContent = `This week · ${fmt(monday)} – ${fmt(sunday)}`;

    let streak = 0;
    let longest = 0;
    try {
      const user = JSON.parse(localStorage.getItem('careerpath_user') || '{}');
      streak = Number(user?.streak?.current || user?.currentStreak || 0) || 0;
      longest = Number(user?.streak?.longest || user?.longestStreak || streak) || 0;
    } catch (_) {}

    if (streakCountEl) streakCountEl.textContent = String(streak);
    if (longestCountEl) longestCountEl.textContent = `${longest} Days`;

    const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    stripEl.innerHTML = letters.map((lbl, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const isToday = idx === dayOfWeek;
      return `
        <div class="hub-day-cell${isToday ? ' is-today' : ''}">
          <span class="hub-day-letter">${lbl}</span>
          <span class="hub-day-num">${d.getDate()}</span>
        </div>
      `;
    }).join('');
  }

  function renderRecommended() {
    const container = document.getElementById('hubRecommendedGrid');
    if (!container) return;

    const picks = RECOMMENDED_SLUGS
      .map((s) => FALLBACK_TRACKS.find((t) => t.slug === s))
      .filter(Boolean);

    container.innerHTML = picks.map((track, idx) => {
      const meta = CATEGORY_META[track.category] || CATEGORY_META.development;
      const num = String(idx + 1).padStart(2, '0');
      return `
        <a href="course-learn?track=${encodeURIComponent(track.slug)}" class="hub-rec-card text-decoration-none">
          <div class="d-flex align-items-start justify-content-between gap-2 mb-3">
            <span class="hub-track-icon" style="background:${meta.bg}; color:${meta.color};">
              <i class="bi ${esc(track.icon)}" aria-hidden="true"></i>
            </span>
            <span class="hub-track-num">${num}</span>
          </div>
          <div class="hub-rec-title">${esc(track.title)}</div>
          <div class="hub-rec-meta">30-Day Roadmap &middot; ${esc(meta.label)}</div>
          <div class="hub-rec-foot">
            <span>Explore track</span>
            <i class="bi bi-arrow-up-right" aria-hidden="true"></i>
          </div>
        </a>
      `;
    }).join('');
  }

  function getFilteredTracks() {
    const q = searchQuery.trim().toLowerCase();
    return FALLBACK_TRACKS.filter((t) => {
      if (activeCategory !== 'all' && t.category !== activeCategory) return false;
      if (q && !`${t.title} ${t.slug} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderCategoryPills() {
    const pillsEl = document.getElementById('hubCategoryPills');
    if (!pillsEl) return;

    const counts = { all: FALLBACK_TRACKS.length };
    FALLBACK_TRACKS.forEach((t) => {
      counts[t.category] = (counts[t.category] || 0) + 1;
    });

    pillsEl.innerHTML = Object.keys(CATEGORY_META).map((key) => {
      const isActive = activeCategory === key;
      return `
        <button type="button" class="hub-cat-pill${isActive ? ' active' : ''}" data-cat="${esc(key)}">
          <span>${esc(CATEGORY_META[key].label)}</span>
          <span class="hub-cat-count">${counts[key] || 0}</span>
        </button>
      `;
    }).join('');

    pillsEl.querySelectorAll('.hub-cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat') || 'all';
        currentPage = 1;
        renderCategoryPills();
        renderBrowseGrid();
      });
    });
  }

  function renderBrowseGrid() {
    const grid = document.getElementById('hubBrowseGrid');
    const summary = document.getElementById('hubBrowseSummary');
    const pager = document.getElementById('hubPagination');
    if (!grid) return;

    const filtered = getFilteredTracks();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    if (summary) {
      summary.textContent = filtered.length === 0
        ? 'No matching courses found'
        : `Showing ${startIdx + 1}–${startIdx + pageItems.length} of ${filtered.length} courses`;
    }

    if (pageItems.length === 0) {
      grid.innerHTML = `
        <div class="hub-empty-msg">
          <p class="mb-2 fw-semibold" style="color:#0F172A;">No tracks match "${esc(searchQuery)}"</p>
          <button type="button" class="btn cp-btn-outline btn-sm" id="hubResetSearchBtn">Clear search</button>
        </div>
      `;
      const resetBtn = document.getElementById('hubResetSearchBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          searchQuery = '';
          activeCategory = 'all';
          currentPage = 1;
          const input = document.getElementById('hubCourseSearch');
          if (input) input.value = '';
          renderCategoryPills();
          renderBrowseGrid();
        });
      }
      if (pager) pager.innerHTML = '';
      return;
    }

    grid.innerHTML = pageItems.map((track, idx) => {
      const meta = CATEGORY_META[track.category] || CATEGORY_META.development;
      const num = String(startIdx + idx + 1).padStart(2, '0');
      return `
        <a href="course-learn?track=${encodeURIComponent(track.slug)}" class="hub-course-card text-decoration-none">
          <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
            <span class="hub-track-icon" style="background:${meta.bg}; color:${meta.color};">
              <i class="bi ${esc(track.icon)}" aria-hidden="true"></i>
            </span>
            <span class="hub-track-num">${num}</span>
          </div>
          <div class="hub-course-title">${esc(track.title)}</div>
          <div class="hub-course-sub">${esc(meta.label)} &middot; 30 Days</div>
          <div class="hub-course-foot">
            <span>Curriculum</span>
            <i class="bi bi-arrow-up-right" aria-hidden="true"></i>
          </div>
        </a>
      `;
    }).join('');

    if (pager) {
      if (totalPages <= 1) {
        pager.innerHTML = '';
      } else {
        let html = `<button type="button" class="hub-page-btn" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''} aria-label="Previous page">&lsaquo;</button>`;
        for (let p = 1; p <= totalPages; p++) {
          html += `<button type="button" class="hub-page-btn${p === currentPage ? ' active' : ''}" data-page="${p}">${p}</button>`;
        }
        html += `<button type="button" class="hub-page-btn" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''} aria-label="Next page">&rsaquo;</button>`;
        pager.innerHTML = html;

        pager.querySelectorAll('.hub-page-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = Number(btn.getAttribute('data-page'));
            if (p >= 1 && p <= totalPages && p !== currentPage) {
              currentPage = p;
              renderBrowseGrid();
            }
          });
        });
      }
    }
  }

  async function syncEnrolledCard() {
    const gridEl = document.getElementById('hubEnrolledGrid');
    if (!gridEl) return;

    try {
      if (window.API && typeof window.API.get === 'function' && window.Auth?.isAuthenticated?.()) {
        const json = await window.API.get('/roadmaps/current', { auth: true });
        const d = json?.data;
        const activeList = Array.isArray(d?.activeRoadmaps) ? d.activeRoadmaps : [];

        if (activeList.length > 0) {
          gridEl.innerHTML = activeList.map((r, idx) => {
            const title = r.career?.title || r.careerTitle || r.title || `Track ${idx + 1}`;
            const slug = r.career?.slug || r.careerSlug || r.slug || '';
            const id = r.id || r._id || '';
            const pct = Number.isFinite(Number(r.progressPercent ?? r.percentage ?? r.progress))
              ? Math.round(Number(r.progressPercent ?? r.percentage ?? r.progress))
              : (String(id) === String(d.roadmap?.id || d.roadmap?._id) && Array.isArray(d.days) && d.days.length > 0
                ? Math.round((d.days.filter((x) => Boolean(x.completed)).length / d.days.length) * 100)
                : 0);
            const isCurrent = String(id) === String(d.roadmap?.id || d.roadmap?._id);
            const sub = isCurrent && Array.isArray(d.days) && d.days.length > 0
              ? `${d.days.filter((x) => Boolean(x.completed)).length} of ${d.days.length} days completed · Track ${idx + 1}`
              : `Track ${idx + 1} · Active 30-Day Track`;
            const match = FALLBACK_TRACKS.find((t) => t.slug === String(slug).toLowerCase());
            const meta = CATEGORY_META[match?.category || 'development'] || CATEGORY_META.development;
            const icon = match?.icon || 'bi-compass';
            const href = id
              ? `course-learn?roadmapId=${encodeURIComponent(id)}${slug ? `&track=${encodeURIComponent(slug)}` : ''}`
              : (slug ? `course-learn?track=${encodeURIComponent(slug)}` : 'course-learn');

            return `
              <div class="col-md-6 hub-enrolled-reveal" style="animation-delay:${idx * 70}ms;">
                <div class="p-3 rounded-4 border h-100 d-flex flex-column justify-content-between" style="background:#F8FAFC; border-color:#E2E8F0 !important;">
                  <div>
                    <div class="d-flex align-items-center gap-3 mb-3">
                      <span class="hub-track-icon" style="background:${meta.bg}; color:${meta.color};">
                        <i class="bi ${esc(icon)}" aria-hidden="true"></i>
                      </span>
                      <div style="min-width:0;">
                        <div class="fw-bold text-truncate" style="color:#0F172A; font-family:'Outfit',sans-serif; font-size:1rem;">${esc(title)}</div>
                        <div class="small text-secondary">${esc(sub)}</div>
                      </div>
                    </div>
                    <div class="d-flex align-items-center justify-content-between small mb-1">
                      <span class="text-secondary">Course Progress</span>
                      <span class="fw-bold text-primary">${pct}%</span>
                    </div>
                    <div class="progress mb-3" style="height:6px; background:#E2E8F0;">
                      <div class="progress-bar" style="width:${pct}%; background:#2563EB;"></div>
                    </div>
                  </div>
                  <a href="${esc(href)}" class="btn cp-btn-primary btn-sm w-100 rounded-pill py-2 fw-semibold">
                    <i class="bi bi-play-fill me-1" aria-hidden="true"></i> Resume
                  </a>
                </div>
              </div>
            `;
          }).join('');
          gridEl.setAttribute('aria-busy', 'false');
          return;
        }

        if (d?.hasRoadmap && Array.isArray(d.days) && d.days.length > 0) {
          const title = d.roadmap?.careerSnapshot?.title || d.career?.title || 'Active Track';
          const done = d.days.filter((x) => Boolean(x.completed)).length;
          const total = d.days.length;
          const pct = Math.round((done / total) * 100);
          gridEl.innerHTML = `
            <div class="col-md-6 hub-enrolled-reveal">
              <div class="p-3 rounded-4 border h-100 d-flex flex-column justify-content-between" style="background:#F8FAFC; border-color:#E2E8F0 !important;">
                <div>
                  <div class="d-flex align-items-center gap-3 mb-3">
                    <span class="hub-track-icon" style="background:#EFF6FF; color:#2563EB;"><i class="bi bi-stack" aria-hidden="true"></i></span>
                    <div style="min-width:0;">
                      <div class="fw-bold text-truncate" style="color:#0F172A; font-family:'Outfit',sans-serif; font-size:1rem;">${esc(title)}</div>
                      <div class="small text-secondary">${done} of ${total} days completed · Active 30-Day Track</div>
                    </div>
                  </div>
                  <div class="d-flex align-items-center justify-content-between small mb-1">
                    <span class="text-secondary">Course Progress</span>
                    <span class="fw-bold text-primary">${pct}%</span>
                  </div>
                  <div class="progress mb-3" style="height:6px; background:#E2E8F0;">
                    <div class="progress-bar" style="width:${pct}%; background:#2563EB;"></div>
                  </div>
                </div>
                <a href="course-learn" class="btn cp-btn-primary btn-sm w-100 rounded-pill py-2 fw-semibold">
                  <i class="bi bi-play-fill me-1" aria-hidden="true"></i> Resume
                </a>
              </div>
            </div>
          `;
          gridEl.setAttribute('aria-busy', 'false');
          return;
        }
      }
      gridEl.innerHTML = `
        <div class="col-12">
          <div class="p-3 rounded-4 border text-center" style="background:#F8FAFC; border-color:#E2E8F0 !important;">
            <p class="small text-secondary mb-2">Pick any track below to start your 30-day roadmap.</p>
            <a href="recommendations.html" class="btn cp-btn-primary btn-sm rounded-pill px-4 fw-semibold">Explore Career Matches &rarr;</a>
          </div>
        </div>
      `;
      gridEl.setAttribute('aria-busy', 'false');
    } catch (_) {
      gridEl.setAttribute('aria-busy', 'false');
    }
  }

  function initHub() {
    if (!document.getElementById('roadmapDiscoveryHub')) return;
    renderWeekStrip();
    renderRecommended();
    renderCategoryPills();
    renderBrowseGrid();
    syncEnrolledCard();

    const searchInput = document.getElementById('hubCourseSearch');
    if (searchInput) {
      let timer;
      searchInput.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          searchQuery = searchInput.value || '';
          currentPage = 1;
          renderBrowseGrid();
        }, 120);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHub);
  } else {
    initHub();
  }
})();
