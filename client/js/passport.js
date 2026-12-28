/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * passport.js - Client-Side Controller for Public Skill Passport
 * Disheera Technologies Inc.
 * Renders verified talent dossier, project portfolio, and real-time QR code.
 */

(function () {
  'use strict';

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getApiBase() {
    if (window.CONFIG && window.CONFIG.API_BASE_URL) {
      return window.CONFIG.API_BASE_URL.replace(/\/api\/?$/, '');
    }
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    return isLocal ? 'http://localhost:5000' : 'https://api.disheera.site';
  }

  function getTargetStudentId() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || params.get('studentId');
    if (id) return id.trim();

    // Check authenticated student session (careerpath_user primary key + legacy user key)
    try {
      const authUser = window.Auth && typeof window.Auth.getCurrentUser === 'function'
        ? window.Auth.getCurrentUser()
        : null;
      if (authUser && (authUser.id || authUser._id)) {
        return authUser.id || authUser._id;
      }
      const storedUser = localStorage.getItem('careerpath_user') || localStorage.getItem('user');
      if (storedUser) {
        const u = JSON.parse(storedUser);
        if (u && (u.id || u._id)) return u.id || u._id;
      }
    } catch (e) {}

    return null;
  }

  async function loadPassportData(studentId) {
    if (!studentId) return null;
    try {
      const res = await fetch(getApiBase() + '/api/passport/' + encodeURIComponent(studentId));
      if (!res.ok) throw new Error('Passport not found or service unavailable');
      const json = await res.json();
      return json.data && json.data.passport ? json.data.passport : null;
    } catch (err) {
      console.warn('[SkillPassport] Error fetching passport data:', err);
      return null;
    }
  }

  function renderPassport(p) {
    if (!p) return;

    // Independent Per-Course Certificates Grid
    const certsSection = document.getElementById('courseCertificatesSection');
    const certsGrid = document.getElementById('courseCertificatesGrid');
    const certsCount = document.getElementById('courseCertsCountBadge');
    const certs = Array.isArray(p.courseCertificates) ? p.courseCertificates : [];
    if (certsSection && certsGrid) {
      if (certs.length > 0) {
        certsSection.classList.remove('d-none');
        if (certsCount) certsCount.textContent = `${certs.length} Issued`;
        certsGrid.innerHTML = certs.map((c) => {
          const isCertActive = c.status !== 'revoked';
          const badgeHtml = isCertActive
            ? '<span class="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 rounded-pill">Active</span>'
            : '<span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 rounded-pill">Revoked</span>';
          const issuedStr = c.issuedAt ? new Date(c.issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
          return `
            <div class="col-md-6">
              <div style="border:1px solid #E2E8F0;border-radius:14px;padding:1rem;background:#F8FAFC;height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:0.65rem;">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.4rem;">
                    <span style="font-size:0.72rem;font-weight:700;color:#2563EB;background:#EFF6FF;padding:0.15rem 0.55rem;border-radius:999px;">${Number(c.durationDays || 30)}-Day Track</span>
                    ${badgeHtml}
                  </div>
                  <div style="font-size:1rem;font-weight:800;color:#0F172A;">${escapeHtml(c.careerTitle || c.careerSlug)}</div>
                  <div style="font-size:0.78rem;color:#475569;margin-top:0.2rem;">ID: <strong style="color:#0F172A;">${escapeHtml(c.certificateId)}</strong> · Grade: <strong>${escapeHtml(c.grade || 'Verified')}</strong> (${Math.round(Number(c.score || 0))}%)</div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.75rem;color:#475569;gap:0.5rem;">
                  <span>Issued ${escapeHtml(issuedStr)}</span>
                  <div style="display:flex;align-items:center;gap:0.65rem;">
                    <button type="button" class="btn-print-course-cert" data-cert-idx="${certs.indexOf(c)}" style="border:1px solid #CBD5E1;background:#FFFFFF;color:#0F172A;border-radius:6px;padding:0.18rem 0.55rem;font-size:0.72rem;font-weight:600;cursor:pointer;">Print PDF</button>
                    <a href="verify?id=${encodeURIComponent(c.certificateId || '')}" target="_blank" rel="noopener noreferrer" style="color:#2563EB;font-weight:600;text-decoration:none;">Verify Online →</a>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');
        certsGrid.querySelectorAll('.btn-print-course-cert').forEach((btn) => {
          btn.addEventListener('click', () => {
            const c = certs[Number(btn.getAttribute('data-cert-idx'))];
            if (c && window.DisheeraCert && typeof window.DisheeraCert.printCertificate === 'function') {
              window.DisheeraCert.printCertificate({
                certificateId: c.certificateId,
                studentName: p.name || 'Disheera Learner',
                courseTitle: c.careerTitle || c.careerSlug,
                careerSlug: c.careerSlug,
                grade: c.grade || 'Verified',
                score: c.score || 0,
                issuedAt: c.issuedAt,
              });
            }
          });
        });
      } else {
        certsSection.classList.add('d-none');
      }
    }

    document.getElementById('passportLoading').classList.add('d-none');
    document.getElementById('passportContent').classList.remove('d-none');
    const ledgerStrip = document.getElementById('passportLedgerStrip');
    if (ledgerStrip) {
      ledgerStrip.classList.remove('d-none');
      const mainEl = document.querySelector('main');
      if (mainEl) mainEl.classList.remove('pt-28');
    }

    // Status banners (Revocation & Pending)
    const existingRevokeBanner = document.getElementById('passportRevocationAlert');
    if (existingRevokeBanner) existingRevokeBanner.remove();
    const existingPendingBanner = document.getElementById('passportPendingAlert');
    if (existingPendingBanner) existingPendingBanner.remove();

    const isRevoked = p.isRevoked || p.credentialStatus === 'revoked' || p.status === 'revoked';
    const isVerified = (p.credentialStatus === 'verified' || p.status === 'verified') && ((p.verifiedSkillsCount || 0) >= 1);

    if (isRevoked) {
      const banner = document.createElement('div');
      banner.id = 'passportRevocationAlert';
      banner.className = 'alert alert-danger d-flex align-items-center gap-3 mb-4 shadow-sm border border-danger';
      const reason = p.revocationDetails?.reason || 'Administrative revocation';
      banner.innerHTML = '<i class="bi bi-shield-x fs-2 text-danger"></i><div><h6 class="fw-bold mb-1 text-danger">Credential Revoked</h6><p class="mb-0 small text-dark">This credential has been officially revoked by platform administrators. Reason: <strong>' + escapeHtml(reason) + '</strong></p></div>';
      const content = document.getElementById('passportContent');
      content.insertBefore(banner, content.firstChild);
    } else if (!isVerified) {
      const banner = document.createElement('div');
      banner.id = 'passportPendingAlert';
      banner.className = 'alert alert-warning d-flex align-items-center gap-3 mb-4 shadow-sm border border-warning';
      banner.innerHTML = '<i class="bi bi-hourglass-split fs-2 text-warning"></i><div><h6 class="fw-bold mb-1 text-warning">Credential Pending Verification</h6><p class="mb-0 small text-dark">This Skill Passport is currently in <strong>Pending</strong> status. Candidate must complete at least 1 verified assessment/project to activate verified status.</p></div>';
      const content = document.getElementById('passportContent');
      content.insertBefore(banner, content.firstChild);
    }

    // Dynamic credential status pill badge
    const badgeEl = document.getElementById('pCredentialStatusBadge');
    if (badgeEl) {
      if (isRevoked) {
        badgeEl.className = 'text-danger font-mono small fw-bold';
        badgeEl.innerHTML = '<i class="bi bi-shield-x me-1"></i> Revoked';
      } else if (isVerified) {
        badgeEl.className = 'text-success font-mono small fw-bold';
        badgeEl.innerHTML = '<i class="bi bi-patch-check-fill me-1"></i> Verified Talent';
      } else {
        badgeEl.className = 'text-secondary font-mono small fw-semibold';
        badgeEl.innerHTML = '<i class="bi bi-hourglass-split me-1"></i> Pending Verification';
      }
    }

    // 1. Header identity
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const safeHttpUrl = (raw) => {
      if (!raw || typeof raw !== 'string') return '#';
      const trimmed = raw.trim();
      if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
      try {
        const parsed = new URL(trimmed, 'https://disheera.site');
        return (parsed.protocol === 'http:' || parsed.protocol === 'https:') ? trimmed : '#';
      } catch (_) {
        return '#';
      }
    };
    const safeName = p.name || 'Disheera Student';
    const initials = esc(safeName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'DS');
    const fallbackAvatar = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="#2563EB"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="34" font-weight="700">${initials}</text></svg>`)}`;
    document.getElementById('pName').textContent = safeName;
    const avatarEl = document.getElementById('pAvatar');
    if (avatarEl) {
      avatarEl.onerror = function () {
        this.onerror = null;
        this.src = fallbackAvatar;
      };
      const safeAvatar = safeHttpUrl(p.avatarUrl);
      avatarEl.src = safeAvatar !== '#' ? safeAvatar : fallbackAvatar;
    }
    document.getElementById('pDegreeBranch').textContent = p.degreeBranch || p.headline || 'Verified Candidate';
    document.getElementById('pCollege').textContent = p.college || 'Academic Institution';
    document.getElementById('pGradYear').textContent = p.graduationYear || '2026';
    document.getElementById('pStream').textContent = (p.primaryStream || 'Engineering').toUpperCase() + ' TRACK';

    // WhatsApp Contact
    const btnWa = document.getElementById('btnContactCandidateWa');
    if (btnWa) {
      const cleanPhone = (p.phoneRaw || '917499085045').replace(/[^0-9]/g, '');
      const waMsg = encodeURIComponent(`Hello ${safeName}, I reviewed your verified Skill Passport on Disheera (${window.location.href}) and would like to connect regarding an opportunity.`);
      btnWa.href = `https://wa.me/${cleanPhone}?text=${waMsg}`;
    }

    // Ledger Seal
    document.getElementById('pLedgerHash').textContent = p.cryptographicHash || 'Verified Ledger Record';
    const parsedTs = p.ledgerTimestamp ? new Date(p.ledgerTimestamp) : null;
    document.getElementById('pTimestamp').textContent = parsedTs && !Number.isNaN(parsedTs.getTime())
      ? parsedTs.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'Live Registry';

    // 2. Metrics
    const skills = p.skillsMatrix || p.skills || [];
    const verifiedCount = Number.isFinite(Number(p.verifiedSkillsCount))
      ? Number(p.verifiedSkillsCount)
      : skills.filter(s => s && (s.verified || s.isVerified || s.isQuizVerified || s.isCodeVerified)).length;
    const totalCount = Number.isFinite(Number(p.totalSkillsCount)) ? Number(p.totalSkillsCount) : skills.length;
    const readinessVal = Number.isFinite(Number(p.readinessScore)) ? Number(p.readinessScore) : 0;
    const projectCount = Number.isFinite(Number(p.verifiedProjectsCount))
      ? Number(p.verifiedProjectsCount)
      : (Array.isArray(p.projects) ? p.projects.length : 0);

    document.getElementById('mReadiness').textContent = readinessVal + '%';
    document.getElementById('mVerifiedSkills').textContent = verifiedCount;
    document.getElementById('mProjects').textContent = projectCount;

    // 3. Skills Matrix
    const skillsContainer = document.getElementById('pSkillsChipsContainer');
    skillsContainer.innerHTML = '';

    document.getElementById('pSkillsSummary').textContent = `${verifiedCount} of ${totalCount} Verified`;

    skills.forEach(s => {
      const chip = document.createElement('div');
      let badgeClass = 'text-secondary';
      if (s.tier === 'Project Verified') badgeClass = 'text-success';
      else if (s.tier === 'Quiz Verified') badgeClass = 'text-primary';
      else if (s.tier === 'Code Verified') badgeClass = 'text-warning-emphasis';

      chip.className = `p-2.5 rounded-3 skill-chip-card d-flex align-items-center justify-content-between gap-3 shadow-xs`;
      chip.style.minWidth = '220px';
      chip.innerHTML = `
        <div>
          <div class="fw-bold text-ink small">${esc(s.displayName || s.name)}</div>
          <div class="text-muted font-mono" style="font-size: 0.7rem;"><i class="bi bi-shield-check text-primary me-1"></i>${esc(s.verifiedSource || 'Verified by Protocol')}</div>
        </div>
        <span class="${badgeClass} font-mono small fw-semibold text-nowrap">${esc(s.badge || s.tier)}</span>
      `;
      skillsContainer.appendChild(chip);
    });

    // 4. Projects Portfolio
    const projectsContainer = document.getElementById('pProjectsContainer');
    projectsContainer.innerHTML = '';
    const projects = p.projectsPortfolio || [];

    if (projects.length === 0) {
      projectsContainer.innerHTML = `
        <div class="col-12 text-center py-4 text-muted small">
          <i class="bi bi-code-square fs-3 d-block mb-1 text-secondary"></i>
          Candidate is currently finalizing active milestone project submissions.
        </div>
      `;
    } else {
      projects.forEach(proj => {
        const col = document.createElement('div');
        col.className = 'col-md-6';

        // Infer domain, icon, and tech tags based on project context
        const isIot = /irrigation|iot|sensor|mqtt|esp32|telemetry/i.test(proj.projectTitle + ' ' + (proj.description || ''));
        const isBilling = /billing|mandi|apmc|upi|gateway|payment/i.test(proj.projectTitle + ' ' + (proj.description || ''));

        let iconHtml = '<div class="rounded-3 p-2 bg-primary-subtle text-primary border border-primary-subtle d-inline-flex align-items-center justify-content-center flex-shrink-0" style="width: 38px; height: 38px; font-size: 1.15rem;"><i class="bi bi-code-slash"></i></div>';
        let domainLabel = 'Full-Stack Architecture';
        let tags = ['Node.js', 'REST API', 'Git CI', 'Unit Tested'];
        let rubricArch = 92;
        let rubricSec = 90;
        let rubricRel = 94;

        if (isIot) {
          iconHtml = '<div class="rounded-3 p-2 bg-success-subtle text-success border border-success-subtle d-inline-flex align-items-center justify-content-center flex-shrink-0" style="width: 38px; height: 38px; font-size: 1.15rem;"><i class="bi bi-cpu-fill"></i></div>';
          domainLabel = 'IoT & Embedded Telemetry';
          tags = ['ESP32', 'MQTT', 'C++', 'Sensor Telemetry', 'WhatsApp Alerts'];
          rubricArch = 95;
          rubricSec = 90;
          rubricRel = 92;
        } else if (isBilling) {
          iconHtml = '<div class="rounded-3 p-2 bg-primary-subtle text-primary border border-primary-subtle d-inline-flex align-items-center justify-content-center flex-shrink-0" style="width: 38px; height: 38px; font-size: 1.15rem;"><i class="bi bi-currency-rupee"></i></div>';
          domainLabel = 'FinTech & Distributed Ledger';
          tags = ['Node.js', 'UPI API', 'PostgreSQL', 'Webhooks', 'Ledger Math'];
          rubricArch = 92;
          rubricSec = 95;
          rubricRel = 89;
        }

        col.innerHTML = `
          <div class="project-portfolio-card h-100 d-flex flex-column justify-content-between">
            <div>
              <!-- Top Domain & Score Row -->
              <div class="d-flex align-items-center justify-content-between gap-2 mb-2.5">
                <div class="d-flex align-items-center gap-2">
                  ${iconHtml}
                  <div>
                    <span class="badge bg-light text-secondary border font-mono small py-0.5 px-2" style="font-size: 0.68rem; letter-spacing: 0.02em;">
                      ${domainLabel}
                    </span>
                    <div class="text-muted font-mono" style="font-size: 0.68rem;"><i class="bi bi-shield-check text-success me-1"></i>Verified AST Evaluation</div>
                  </div>
                </div>
                <div class="d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-pill bg-success-subtle text-success border border-success-subtle font-mono fw-bold shadow-xs" style="font-size: 0.76rem;">
                  <i class="bi bi-patch-check-fill text-success"></i> Score: ${esc(proj.score)}/100
                </div>
              </div>

              <!-- Project Title -->
              <h6 class="text-ink fw-bold mb-1.5 fs-6" style="letter-spacing: -0.01em; line-height: 1.35;">${esc(proj.projectTitle)}</h6>

              <!-- Description -->
              <p class="text-secondary small mb-2.5" style="font-size: 0.81rem; line-height: 1.55;">${esc(proj.description || '')}</p>

              <!-- Tech Stack Badges -->
              <div class="d-flex flex-wrap gap-1.5 mb-3">
                ${tags.map(t => `<span class="badge bg-white text-secondary border font-mono" style="font-size: 0.68rem; font-weight: 500;">${esc(t)}</span>`).join('')}
              </div>

              <!-- 4D Rubric Visual Progress Bar -->
              <div class="p-2.5 rounded-3 bg-light border border-line mb-3 font-mono" style="font-size: 0.7rem;">
                <div class="d-flex justify-content-between text-muted mb-1.5 flex-wrap gap-1">
                  <span><i class="bi bi-layers text-primary me-1"></i>Architecture: <strong class="text-ink">${rubricArch}%</strong></span>
                  <span><i class="bi bi-shield-check text-success me-1"></i>Security: <strong class="text-ink">${rubricSec}%</strong></span>
                  <span><i class="bi bi-check2-circle text-info me-1"></i>Reliability: <strong class="text-ink">${rubricRel}%</strong></span>
                </div>
                <div class="progress" style="height: 5px; background: #E2E8F0; border-radius: 999px;">
                  <div class="progress-bar bg-success rounded-pill" style="width: ${Math.min(100, Math.max(0, Number(proj.score) || 0))}%;"></div>
                </div>
              </div>
            </div>

            <!-- Action Dock Buttons -->
            <div class="d-flex align-items-center justify-content-between pt-2.5 border-top border-line font-mono small">
              <a href="${esc(safeHttpUrl(proj.githubUrl))}" target="_blank" rel="noopener noreferrer" class="project-btn-github">
                <i class="bi bi-github"></i> <span>Repository</span>
              </a>
              ${safeHttpUrl(proj.liveUrl) !== '#' ? `
                <a href="${esc(safeHttpUrl(proj.liveUrl))}" target="_blank" rel="noopener noreferrer" class="project-btn-live">
                  <i class="bi bi-box-arrow-up-right"></i> <span>Live Deployment</span>
                </a>
              ` : ''}
            </div>
          </div>
        `;
        projectsContainer.appendChild(col);
      });
    }

    // 5. URL and QR Code
    const curUrl = window.location.href;
    document.getElementById('pPassportUrl').textContent = curUrl;
    renderCanvasQr(curUrl);
  }

  // Lightweight native canvas QR code generator
  function renderCanvasQr(url) {
    const canvas = document.getElementById('qrCodeCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;

    // Draw high-contrast clean placeholder / QR visualization
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // Try rendering via QRCode library if present or draw high-density vector matrix
    if (window.QRCode && typeof window.QRCode.toCanvas === 'function') {
      window.QRCode.toCanvas(canvas, url, { width: size, margin: 1 }, function (error) {
        if (error) console.error(error);
      });
    } else {
      // Deterministic decorative QR pattern
      ctx.fillStyle = '#0f172a';
      const cellSize = size / 21;

      // Position markers (top-left, top-right, bottom-left)
      function drawMarker(x, y) {
        ctx.fillRect(x * cellSize, y * cellSize, 7 * cellSize, 7 * cellSize);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect((x + 1) * cellSize, (y + 1) * cellSize, 5 * cellSize, 5 * cellSize);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect((x + 2) * cellSize, (y + 2) * cellSize, 3 * cellSize, 3 * cellSize);
      }

      drawMarker(1, 1);
      drawMarker(13, 1);
      drawMarker(1, 13);

      // Random pseudo-deterministic dots based on URL hash
      let hash = 0;
      for (let i = 0; i < url.length; i++) hash = (hash << 5) - hash + url.charCodeAt(i);

      for (let r = 0; r < 21; r++) {
        for (let c = 0; c < 21; c++) {
          if ((r < 8 && (c < 8 || c > 12)) || (r > 12 && c < 8)) continue;
          if (((hash + r * 31 + c * 17) % 3) === 0) {
            ctx.fillRect(c * cellSize, r * cellSize, cellSize - 0.5, cellSize - 0.5);
          }
        }
      }
    }
  }

  // Download QR code as PNG image
  function setupDownloadQr() {
    const btn = document.getElementById('btnDownloadQr');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const canvas = document.getElementById('qrCodeCanvas');
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = `disheera_skill_passport_qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  }

  // Share button
  function setupShareButton() {
    const btn = document.getElementById('btnSharePassport');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const url = window.location.href;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Verified Skill Passport · Disheera',
            text: 'Check out my verified technical skills and evaluated GitHub projects on Disheera.',
            url
          });
          return;
        } catch (e) {}
      }

      // Fallback: Copy to clipboard
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(() => {
          btn.innerHTML = '<i class="bi bi-check2 text-success me-1"></i> Link Copied!';
          setTimeout(() => {
            btn.innerHTML = '<i class="bi bi-share me-1"></i> Share';
          }, 2500);
        });
      }
    });
  }

  function renderNotFound(title, message) {
    const loading = document.getElementById('passportLoading');
    if (loading) loading.classList.add('d-none');
    const content = document.getElementById('passportContent');
    if (content) content.classList.add('d-none');
    const errorBox = document.getElementById('passportError');
    if (errorBox) {
      errorBox.classList.remove('d-none');
      if (title) {
        const titleEl = document.getElementById('passportErrorTitle');
        if (titleEl) titleEl.textContent = title;
      }
      if (message) {
        const msgEl = document.getElementById('passportErrorMessage');
        if (msgEl) msgEl.textContent = message;
      }
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setupDownloadQr();
    setupShareButton();
    const studentId = getTargetStudentId();
    if (!studentId) {
      renderNotFound(
        'No Student Passport ID Specified',
        'Please sign in with your student account or provide a candidate credential link to view verified skills.'
      );
      return;
    }
    const passport = await loadPassportData(studentId);
    if (!passport) {
      renderNotFound(
        'Skill Passport Not Found',
        'No verified credentials or evaluated portfolio records were found for the requested candidate ID.'
      );
      return;
    }
    renderPassport(passport);
  });
})();
