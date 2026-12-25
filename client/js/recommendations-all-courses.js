/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * js/recommendations-all-courses.js
 *
 * Adds a "View All Courses by Stream" toggle below the Top Career Matches list
 * on recommendations.html. Fetches live courses from GET /api/careers once and
 * groups/filters them cleanly by Stream (category).
 */
(function () {
  const STREAM_GROUPS = [
    { key: 'ai_data', label: 'AI & Data Science', icon: 'bi-cpu', categories: ['ai', 'data'] },
    { key: 'engineering', label: 'Software & Web Engineering', icon: 'bi-code-slash', categories: ['development', 'mobile', 'testing', 'web3', 'gaming', 'engineering'] },
    { key: 'cloud_security', label: 'Cloud & Cybersecurity', icon: 'bi-shield-check', categories: ['cloud', 'security'] },
    { key: 'product_business', label: 'Product, Finance & Business', icon: 'bi-briefcase', categories: ['product', 'finance', 'business'] },
    { key: 'design_creative', label: 'Design & Creative', icon: 'bi-palette', categories: ['design'] },
    { key: 'marketing_growth', label: 'Marketing & Growth', icon: 'bi-graph-up-arrow', categories: ['marketing'] },
  ];

  let allCareers = null;
  let userSkillsMap = null; // Map<normalizedSkillName, score>
  let userProfileData = null; // { skills, interests, education }
  let activeStream = 'all';
  let isOpen = false;

  function normKey(s) {
    return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
  }

  function getMonogram(displayName) {
    const clean = String(displayName || 'SK')
      .replace(/\(.*?\)/g, ' ') // strip "(JavaScript Library)" so React -> R, never "R("
      .replace(/[^a-zA-Z0-9\s.#+-]/g, ' ')
      .trim();
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return (words[0] || 'SK').slice(0, 2).toUpperCase();
  }

  function getSkillState(reqSkill) {
    if (!userSkillsMap || userSkillsMap.size === 0) return 'missing';
    const rawName = reqSkill?.skill?.name || reqSkill?.skillName || reqSkill?.skill?.displayName || '';
    const display = reqSkill?.skill?.displayName || rawName;
    const score =
      userSkillsMap.get(normKey(rawName)) ??
      userSkillsMap.get(normKey(display));
    if (score === undefined || score === null) return 'missing';
    const num = Number(score);
    if (num >= 70) return 'matched';
    if (num >= 35) return 'developing';
    return 'missing';
  }

  function computeCareerFit(career, matchedCount, developingCount, totalSkills) {
    const skillScore = totalSkills > 0
      ? Math.round(((matchedCount * 1.0 + developingCount * 0.5) / totalSkills) * 100)
      : 0;

    const uInterests = (userProfileData?.interests || []).map((i) => String(i || '').toLowerCase().trim());
    const cInterests = (career?.interestTags || []).map((i) => String(i || '').toLowerCase().trim());
    let interestHits = 0;
    for (const ct of cInterests) {
      if (uInterests.some((ui) => ui.includes(ct) || ct.includes(ui))) interestHits++;
    }
    const interestScore = cInterests.length > 0 && uInterests.length > 0
      ? Math.min(100, Math.round((interestHits / Math.min(cInterests.length, 3)) * 100))
      : 0;

    const uEdu = String(userProfileData?.education || '').toLowerCase();
    const cEdu = (career?.educationPreferences || []).map((e) => String(e || '').toLowerCase());
    const eduScore = !uEdu
      ? 0
      : cEdu.some((e) => e.includes('any') || uEdu.includes(e) || e.includes(uEdu))
      ? 100
      : 60;

    const finalScore = Math.round(skillScore * 0.6 + interestScore * 0.25 + eduScore * 0.15);
    return { finalScore, skillScore, interestScore, eduScore };
  }

  async function ensureUserSkillsLoaded() {
    if (userSkillsMap !== null) return;
    userSkillsMap = new Map();
    userProfileData = { skills: [], interests: [], education: '' };
    try {
      const res = await window.API.get('/users/me', { auth: true });
      const u = res?.data?.user || res?.data || {};
      const skills = u.skills || [];
      userProfileData = {
        skills,
        interests: Array.isArray(u.interests) ? u.interests : [],
        education: u.education || u.degree || '',
      };
      for (const s of skills) {
        const name = s?.skill?.name || s?.name || '';
        const disp = s?.skill?.displayName || s?.displayName || '';
        const score = s?.proficiencyScore ?? s?.score ?? (s?.proficiency === 'advanced' ? 85 : s?.proficiency === 'intermediate' ? 55 : 40);
        if (name) userSkillsMap.set(normKey(name), Number(score) || 40);
        if (disp) userSkillsMap.set(normKey(disp), Number(score) || 40);
      }
    } catch (_) {
      // Guest or unauthenticated — leave map empty so all tiles render cleanly
    }
  }

  function ensureSkillMapModal() {
    let modalEl = document.getElementById('courseSkillMapModal');
    if (modalEl) return modalEl;

    modalEl = document.createElement('div');
    modalEl.id = 'courseSkillMapModal';
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    modalEl.setAttribute('aria-labelledby', 'courseSkillMapModalLabel');
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML = `
      <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content border" style="background:#FFFFFF;border-color:#E2E8F0 !important;border-radius:16px;box-shadow:0 20px 45px -12px rgba(15,23,42,0.12);">
          <div class="modal-header border-bottom" style="background:#FFFFFF;border-color:#E2E8F0 !important;">
            <div>
              <div class="small fw-bold text-uppercase font-mono" style="color:#2563EB;font-size:0.72rem;letter-spacing:0.04em;">
                <i class="bi bi-compass me-1"></i>Career Route Preview &amp; Skill Map
              </div>
              <h5 class="modal-title fw-bold mb-0" id="courseSkillMapModalLabel" style="color:#0F172A;">Course Skill Map</h5>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body p-3 p-sm-4" id="courseSkillMapModalBody" style="background:#F8FAFC;"></div>
          <div class="modal-footer border-top d-flex flex-wrap justify-content-between align-items-center gap-2" style="background:#FFFFFF;border-color:#E2E8F0 !important;">
            <span class="small" id="courseSkillMapModalMeta" style="color:#475569;"></span>
            <div class="d-flex flex-wrap gap-2">
              <button type="button" class="btn btn-outline-secondary btn-sm px-3" data-bs-dismiss="modal">Close</button>
              <a href="jobs.html" class="btn btn-outline-primary btn-sm px-3">
                <i class="bi bi-briefcase me-1"></i>Live Market Jobs
              </a>
              <a href="roadmap.html" id="courseSkillMapOpenRoadmapBtn" class="btn btn-primary btn-sm px-4 fw-semibold">
                <i class="bi bi-map me-1"></i>Open Full Roadmap
              </a>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modalEl);
    return modalEl;
  }

  async function openCourseDetailModal(slug) {
    const career = (allCareers || []).find((c) => String(c.slug || '').trim() === slug);
    if (!career) return;

    await ensureUserSkillsLoaded();
    const modalEl = ensureSkillMapModal();
    const stream = resolveStream(career);
    const titleEl = document.getElementById('courseSkillMapModalLabel');
    const bodyEl = document.getElementById('courseSkillMapModalBody');
    const metaEl = document.getElementById('courseSkillMapModalMeta');
    const roadmapBtn = document.getElementById('courseSkillMapOpenRoadmapBtn');

    if (titleEl) titleEl.textContent = career.title;
    if (roadmapBtn) roadmapBtn.href = `roadmap.html?view=explorer&track=${encodeURIComponent(slug)}`;

    const reqSkills = Array.isArray(career.requiredSkills) ? career.requiredSkills : [];
    let matchedCount = 0;
    let developingCount = 0;
    let missingCount = 0;
    const missingNames = [];

    const tilesHtml = reqSkills.length > 0
      ? reqSkills
          .map((rs) => {
            const label = rs?.skill?.displayName || rs?.skill?.name || rs?.skillName || 'Skill';
            const cleanShort = String(label).replace(/\(.*?\)/g, '').trim() || label;
            const state = getSkillState(rs);
            if (state === 'matched') matchedCount++;
            else if (state === 'developing') developingCount++;
            else {
              missingCount++;
              missingNames.push(cleanShort);
            }

            const palette =
              state === 'matched'
                ? { border: '#10B981', bg: '#ECFDF5', text: '#047857', status: 'Matched' }
                : state === 'developing'
                ? { border: '#F59E0B', bg: '#FFFBEB', text: '#92400E', status: 'Developing' }
                : { border: '#EF4444', bg: '#FEF2F2', text: '#B91C1C', status: 'Missing' };

            return `
              <div class="col-12 col-sm-6 col-lg-3">
                <a href="roadmap.html?view=explorer&track=${encodeURIComponent(slug)}" class="text-decoration-none d-flex align-items-center justify-content-between gap-2 p-3 rounded-3 bg-white border h-100" style="border-color:#E2E8F0 !important;border-left:4px solid ${palette.border} !important;min-width:0;">
                  <div class="d-flex align-items-center gap-2" style="min-width:0;">
                    <div class="d-inline-flex align-items-center justify-content-center rounded-2 fw-bold flex-shrink-0" style="width:40px;height:40px;background:${palette.bg};color:${palette.text};font-size:0.85rem;">
                      ${esc(getMonogram(label))}
                    </div>
                    <div style="min-width:0;">
                      <div class="fw-bold text-truncate" style="color:#0F172A;font-size:0.9rem;" title="${esc(label)}">${esc(cleanShort)}</div>
                      <div class="small" style="color:#475569;font-size:0.76rem;">${palette.status}</div>
                    </div>
                  </div>
                  <i class="bi bi-arrow-up-right flex-shrink-0" style="color:#64748B;"></i>
                </a>
              </div>`;
          })
          .join('')
      : `<div class="col-12"><div class="p-3 bg-white border rounded-3 small text-secondary" style="border-color:#E2E8F0;">No skill breakdown attached yet.</div></div>`;

    const fit = computeCareerFit(career, matchedCount, developingCount, reqSkills.length);
    const topBottlenecks = missingNames.slice(0, 3);
    const bottleneckText = topBottlenecks.length > 0
      ? `Prioritize ${topBottlenecks.join(', ')} first to close the biggest gap between your current profile and ${career.title} readiness.`
      : `All listed core skills are currently matched or developing. Focus on milestone projects and mock interviews.`;

    if (metaEl) {
      metaEl.textContent = `${stream.label} · ${reqSkills.length} skills · ${matchedCount} Matched · ${developingCount} Developing · ${missingCount} Missing`;
    }

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="p-3 p-sm-4 bg-white border rounded-3 mb-3" style="border-color:#E2E8F0;">
          <div class="d-flex flex-column flex-md-row align-items-md-start justify-content-between gap-3 mb-3">
            <div style="max-width:680px;min-width:0;">
              <div class="small fw-bold text-uppercase font-mono mb-1" style="color:#475569;font-size:0.72rem;letter-spacing:0.04em;">
                ${esc(stream.label)} &middot; ${esc(String(career.category || 'track').replace(/-/g, ' '))}
              </div>
              <h4 class="h4 fw-bold mb-1" style="color:#0F172A;">${esc(career.title)}</h4>
              <p class="mb-0 small" style="color:#334155;line-height:1.55;">${esc(career.shortDescription || '')}</p>
            </div>
            <div class="p-3 rounded-3 text-center flex-shrink-0" style="min-width:168px;background:#FFFFFF;border:1px solid #BFDBFE;">
              <div class="fw-bold" style="color:#0F172A;font-size:2rem;line-height:1;">${fit.finalScore}%</div>
              <div class="small fw-bold text-uppercase mt-1" style="color:#475569;font-size:0.7rem;letter-spacing:0.05em;">Career Fit</div>
              <div class="small mt-1" style="color:#64748B;font-size:0.72rem;">Based on skills, interests, education</div>
            </div>
          </div>

          <div class="row g-2 py-2 border-top border-bottom small mb-3" style="border-color:#E2E8F0 !important;color:#334155;">
            <div class="col-12 col-sm-4 d-flex align-items-center justify-content-between px-3">
              <span><i class="bi bi-tools text-primary me-1"></i>Skills (60%)</span>
              <strong style="color:#0F172A;">${fit.skillScore}%</strong>
            </div>
            <div class="col-12 col-sm-4 d-flex align-items-center justify-content-between px-3">
              <span><i class="bi bi-heart text-primary me-1"></i>Interests (25%)</span>
              <strong style="color:#0F172A;">${fit.interestScore}%</strong>
            </div>
            <div class="col-12 col-sm-4 d-flex align-items-center justify-content-between px-3">
              <span><i class="bi bi-mortarboard text-warning-emphasis me-1"></i>Education (15%)</span>
              <strong style="color:#0F172A;">${fit.eduScore}%</strong>
            </div>
          </div>

          <div class="row g-3">
            <div class="col-lg-7">
              <div class="p-3 rounded-3 h-100" style="background:#EFF6FF;border:1px solid #BFDBFE;">
                <div class="small fw-bold text-uppercase font-mono mb-1" style="color:#2563EB;font-size:0.72rem;">
                  <i class="bi bi-journal-text me-1"></i>Role Overview
                </div>
                <p class="small mb-0" style="color:#334155;line-height:1.55;">${esc(career.longDescription || career.shortDescription || '')}</p>
              </div>
            </div>
            <div class="col-lg-5">
              <div class="p-3 rounded-3 h-100" style="background:#FEF2F2;border:1px solid #FECACA;">
                <div class="small fw-bold text-uppercase font-mono mb-1" style="color:#B91C1C;font-size:0.72rem;">
                  <i class="bi bi-exclamation-circle-fill me-1"></i>Key Bottleneck
                </div>
                <p class="small mb-0" style="color:#334155;line-height:1.55;">${esc(bottleneckText)}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <div class="fw-bold small text-uppercase font-mono" style="color:#0F172A;font-size:0.75rem;">
            ${esc(career.title)} &mdash; Skill Map
          </div>
          <div class="d-flex flex-wrap align-items-center gap-3 small fw-semibold">
            <span style="color:#047857;"><i class="bi bi-check2 me-1"></i>Matched (${matchedCount})</span>
            <span style="color:#92400E;"><i class="bi bi-arrow-up me-1"></i>Developing (${developingCount})</span>
            <span style="color:#B91C1C;"><i class="bi bi-plus me-1"></i>Missing (${missingCount})</span>
          </div>
        </div>
        <div class="row g-3">${tilesHtml}</div>`;
    }

    if (window.bootstrap?.Modal) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resolveStream(career) {
    const cat = String(career?.category || '').toLowerCase().trim();
    const match = STREAM_GROUPS.find((g) => g.categories.includes(cat));
    return match || { key: 'other', label: 'Other Streams', icon: 'bi-grid', categories: [cat] };
  }

  function renderStreamPills() {
    const bar = document.getElementById('allCoursesStreamPills');
    if (!bar || !Array.isArray(allCareers)) return;

    const counts = new Map();
    for (const c of allCareers) {
      const s = resolveStream(c);
      counts.set(s.key, (counts.get(s.key) || 0) + 1);
    }

    const pills = [
      { key: 'all', label: `All Streams (${allCareers.length})` },
      ...STREAM_GROUPS
        .filter((g) => (counts.get(g.key) || 0) > 0)
        .map((g) => ({ key: g.key, label: `${g.label} (${counts.get(g.key)})` })),
    ];
    if ((counts.get('other') || 0) > 0) {
      pills.push({ key: 'other', label: `Other Streams (${counts.get('other')})` });
    }

    bar.innerHTML = pills
      .map((p) => {
        const active = p.key === activeStream;
        return `<button type="button" data-stream-filter="${esc(p.key)}" class="btn btn-sm rounded-pill px-3 py-1.5 fw-semibold" style="${
          active
            ? 'background:#2563EB;color:#FFFFFF;border:1px solid #2563EB;'
            : 'background:#FFFFFF;color:#475569;border:1px solid #E2E8F0;'
        }">${esc(p.label)}</button>`;
      })
      .join('');

    bar.querySelectorAll('[data-stream-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStream = btn.getAttribute('data-stream-filter') || 'all';
        renderStreamPills();
        renderCoursesByStream();
      });
    });
  }

  function renderCoursesByStream() {
    const container = document.getElementById('allCoursesByStreamGrid');
    const summaryEl = document.getElementById('allCoursesSummaryText');
    if (!container || !Array.isArray(allCareers)) return;

    const grouped = new Map();
    for (const c of allCareers) {
      const s = resolveStream(c);
      if (activeStream !== 'all' && s.key !== activeStream) continue;
      if (!grouped.has(s.key)) grouped.set(s.key, { stream: s, items: [] });
      grouped.get(s.key).items.push(c);
    }

    const totalVisible = Array.from(grouped.values()).reduce((n, g) => n + g.items.length, 0);
    if (summaryEl) {
      summaryEl.textContent = `Showing ${totalVisible} ${totalVisible === 1 ? 'course' : 'courses'} across ${grouped.size} ${grouped.size === 1 ? 'stream' : 'streams'}`;
    }

    if (totalVisible === 0) {
      container.innerHTML = `<div class="p-4 text-center text-secondary small bg-white border rounded-xl" style="border-color:#E2E8F0;">No courses found in this stream.</div>`;
      return;
    }

    const orderedGroups = [
      ...STREAM_GROUPS.map((g) => grouped.get(g.key)).filter(Boolean),
      ...(grouped.has('other') ? [grouped.get('other')] : []),
    ];

    container.innerHTML = orderedGroups
      .map(
        ({ stream, items }) => `
        <div class="mb-4">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 pb-2 mb-3 border-bottom" style="border-color:#E2E8F0 !important;">
            <h3 class="h6 fw-bold mb-0 d-flex align-items-center gap-2" style="color:#0F172A;">
              <i class="bi ${esc(stream.icon)} text-primary"></i>
              <span>${esc(stream.label)}</span>
            </h3>
            <span class="small font-mono" style="color:#475569;">${items.length} ${items.length === 1 ? 'course' : 'courses'}</span>
          </div>
          <div class="row g-3">
            ${items
              .map((c) => {
                const skillCount = Array.isArray(c.requiredSkills) ? c.requiredSkills.length : 0;
                const slug = String(c.slug || '').trim();
                return `
                <div class="col-12 col-md-6 col-xl-4">
                  <div class="h-100 p-3 rounded-xl bg-white border shadow-sm d-flex flex-column justify-content-between" style="border-color:#E2E8F0;min-width:0;">
                    <div>
                      <div class="d-flex align-items-center gap-2 mb-2" style="min-width:0;">
                        <div class="d-inline-flex align-items-center justify-content-center rounded-3 flex-shrink-0" style="width:36px;height:36px;background:#EFF6FF;color:#2563EB;">
                          <i class="bi ${esc(c.icon || 'bi-compass')}"></i>
                        </div>
                        <div style="min-width:0;">
                          <div class="fw-bold text-truncate" style="color:#0F172A;font-size:0.95rem;">${esc(c.title)}</div>
                          <div class="small" style="color:#475569;font-size:0.75rem;">${esc(stream.label)}</div>
                        </div>
                      </div>
                      <p class="small mb-3" style="color:#334155;line-height:1.45;">${esc(c.shortDescription || '')}</p>
                    </div>
                    <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 pt-2 border-top" style="border-color:#F1F5F9 !important;">
                      <span class="small font-mono" style="color:#475569;font-size:0.74rem;">${skillCount} core ${skillCount === 1 ? 'skill' : 'skills'}</span>
                      <button type="button" data-open-course-detail="${esc(slug)}" class="btn btn-sm btn-outline-primary px-3 py-1 fw-semibold" style="font-size:0.78rem;">
                        View Roadmap <i class="bi bi-arrow-right ms-1"></i>
                      </button>
                    </div>
                  </div>
                </div>`;
              })
              .join('')}
          </div>
        </div>`
      )
      .join('');

    container.querySelectorAll('[data-open-course-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-open-course-detail') || '';
        openCourseDetailModal(slug);
      });
    });
  }

  async function loadAndRender() {
    const grid = document.getElementById('allCoursesByStreamGrid');
    if (!grid) return;

    if (allCareers === null) {
      grid.innerHTML = `<div class="p-4 text-center small text-secondary bg-white border rounded-xl" style="border-color:#E2E8F0;"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading all courses by stream...</div>`;
      try {
        const res = await window.API.get('/careers', { auth: false });
        allCareers = res?.data?.careers || [];
      } catch (err) {
        allCareers = null;
        grid.innerHTML = `<div class="alert alert-warning mb-0">${esc(err.message || 'Unable to load course catalog right now.')}</div>`;
        return;
      }
    }

    renderStreamPills();
    renderCoursesByStream();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('btnToggleAllCoursesByStream');
    const section = document.getElementById('allCoursesByStreamSection');
    if (!toggleBtn || !section) return;

    toggleBtn.addEventListener('click', () => {
      isOpen = !isOpen;
      section.classList.toggle('d-none', !isOpen);
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      toggleBtn.innerHTML = isOpen
        ? `<i class="bi bi-chevron-up me-1"></i> Hide All Courses`
        : `<i class="bi bi-grid-3x3-gap me-1"></i> View All Courses by Stream`;
      if (isOpen) {
        loadAndRender();
        setTimeout(() => section.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    });
  });
})();
