/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * client/js/modules/leaderboardView.js — Cumulative Merit Score (CMS) & Dynamic Leaderboard HUD (Plan 46 Phase 4)
 *
 * EduTech Light Theme · Disheera Design System + VengeanceUI / 21st.dev Bento Architecture
 * Implements:
 * - Stepped 21st.dev Bento Podium (Gold #1 elevated center with Border-Beam, Silver #2, Bronze #3)
 * - 4D Composite CMS Leaderboard table with tabular telemetry breakdown (40% Assignments, 30% Quizzes, 20% Progress, 10% Consistency)
 * - Partner Tech Internship Rewards Bento Grid with live eligibility indicators
 * - Individual student standing HUD & animated CMS score counter
 *
 * Disheera Technologies Inc.
 */

(function () {
  'use strict';

  const MODAL_ID = 'leaderboardModal';

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getInitials(name, fallback = 'U') {
    if (!name || typeof name !== 'string') return fallback;
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function animateCmsValue(el, targetScore) {
    if (!el) return;
    const target = Number(targetScore) || 0;
    const suffix = '<span class="fs-6 fw-semibold text-muted ms-0.5">/100</span>';
    if (target <= 0) {
      el.innerHTML = `0.0${suffix}`;
      return;
    }
    const duration = 520;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.innerHTML = `${(target * eased).toFixed(1)}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
      else el.innerHTML = `${target.toFixed(1)}${suffix}`;
    };
    requestAnimationFrame(tick);
  }

  /**
   * Builds and injects the Leaderboard modal into DOM if absent.
   */
  function ensureLeaderboardMarkup() {
    if (document.getElementById(MODAL_ID)) return;

    const modalHtml = `
      <style>
        #leaderboardModal .modal-content {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 22px;
          box-shadow: 0 24px 54px -16px rgba(15, 23, 42, 0.16);
          overflow: hidden;
        }
        #leaderboardModal .modal-header .flex-grow-1 > div:last-child { min-width: 0; }
        #leaderboardModal .lb-tabular {
          font-family: 'Outfit', 'Inter', sans-serif;
          font-variant-numeric: tabular-nums;
          letter-spacing: -0.02em;
        }
        #leaderboardModal .lb-standing-card {
          position: relative;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          box-shadow: 0 4px 14px -4px rgba(15, 23, 42, 0.06);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        #leaderboardModal .lb-kpi-box {
          border-radius: 14px;
          padding: 0.7rem 1.05rem;
          min-width: 152px;
          white-space: nowrap;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        #leaderboardModal .lb-kpi-box:hover {
          transform: translateY(-1px);
        }
        #leaderboardModal .lb-podium-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr) minmax(0, 1fr);
          gap: 1rem;
          align-items: end;
          max-width: 880px;
          margin: 0 auto;
        }
        #leaderboardModal .lb-podium-card {
          position: relative;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 18px;
          padding: 1rem 0.95rem 0.9rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.22s ease;
        }
        #leaderboardModal .lb-podium-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 32px -12px rgba(15, 23, 42, 0.12);
        }
        #leaderboardModal .lb-podium-gold {
          min-height: 214px;
          border-color: #FDE68A;
          background: linear-gradient(180deg, #FFFDF5 0%, #FFFFFF 46%, #FFFBEB 100%);
          box-shadow: 0 14px 32px -12px rgba(217, 119, 6, 0.16);
        }
        #leaderboardModal .lb-podium-gold::before {
          content: "";
          position: absolute;
          top: 0; left: 16px; right: 16px;
          height: 3px;
          border-radius: 0 0 4px 4px;
          background: linear-gradient(90deg, #F59E0B, #FBBF24, #D97706);
        }
        #leaderboardModal .lb-podium-silver {
          min-height: 186px;
          border-color: #CBD5E1;
          background: linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 55%, #F8FAFC 100%);
          box-shadow: 0 8px 22px -10px rgba(71, 85, 105, 0.12);
        }
        #leaderboardModal .lb-podium-silver::before {
          content: "";
          position: absolute;
          top: 0; left: 16px; right: 16px;
          height: 3px;
          border-radius: 0 0 4px 4px;
          background: linear-gradient(90deg, #94A3B8, #64748B);
        }
        #leaderboardModal .lb-podium-bronze {
          min-height: 168px;
          border-color: #FED7AA;
          background: linear-gradient(180deg, #FFF9F5 0%, #FFFFFF 55%, #FFF7ED 100%);
          box-shadow: 0 8px 20px -10px rgba(194, 65, 12, 0.1);
        }
        #leaderboardModal .lb-podium-bronze::before {
          content: "";
          position: absolute;
          top: 0; left: 16px; right: 16px;
          height: 3px;
          border-radius: 0 0 4px 4px;
          background: linear-gradient(90deg, #FB923C, #C2410C);
        }
        #leaderboardModal .lb-tier-bar {
          margin-top: 0.75rem;
          padding: 0.42rem 0.65rem;
          border-radius: 10px;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.35rem;
          width: 100%;
        }
        #leaderboardModal #lbTabs .nav-link {
          color: #475569 !important;
          background: transparent !important;
          transition: background-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
        }
        #leaderboardModal #lbTabs .nav-link.active {
          background: #2563EB !important;
          color: #FFFFFF !important;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.24) !important;
        }
        #leaderboardModal #lbTabs .nav-link.active i {
          color: #FFFFFF !important;
        }
        body.modal-open .voice-call-fab {
          opacity: 0 !important;
          pointer-events: none !important;
        }
        @media (max-width: 767.98px) {
          #leaderboardModal .lb-kpi-cluster { width: 100%; display: grid !important; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.5rem !important; }
          #leaderboardModal .lb-kpi-box { min-width: 0 !important; padding: 0.6rem 0.55rem !important; white-space: normal !important; }
          #leaderboardModal .lb-kpi-box .small { font-size: 0.64rem !important; line-height: 1.25; }
          #leaderboardModal .lb-podium-grid { grid-template-columns: 1fr; gap: 0.75rem; }
          #leaderboardModal .lb-podium-gold { order: -1; min-height: auto; }
          #leaderboardModal .lb-podium-silver,
          #leaderboardModal .lb-podium-bronze { min-height: auto; }
        }
      </style>
      <div class="modal fade" id="${MODAL_ID}" tabindex="-1" aria-labelledby="${MODAL_ID}Label" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable" style="max-width: min(1320px, 96vw); width: 96vw; margin: 1.15rem auto;">
          <div class="modal-content">

            <!-- Modal Header -->
            <div class="modal-header border-bottom px-4 py-3" style="background: #FFFFFF; border-color: #E2E8F0 !important;">
              <div class="d-flex align-items-center justify-content-between w-100 gap-3">
                <div class="d-flex align-items-center gap-3 flex-grow-1" style="min-width: 0;">
                  <div class="rounded-3 d-flex align-items-center justify-content-center" style="background: #FFFBEB; border: 1px solid #FDE68A; width: 42px; height: 42px; flex-shrink: 0;">
                    <i class="bi bi-trophy-fill fs-5" style="color: #D97706;"></i>
                  </div>
                  <div style="min-width: 0;">
                    <h4 class="modal-title h5 fw-bold mb-0 text-truncate" id="${MODAL_ID}Label" style="font-family: 'Outfit', sans-serif; color: #0F172A; letter-spacing: -0.02em;">
                      Disheera Cumulative Merit Leaderboard & Rewards
                    </h4>
                    <div class="small text-secondary text-truncate" style="font-size: 0.78rem;">
                      Real-time national merit standings & partner tech placement tracks
                    </div>
                  </div>
                </div>
                <div class="d-flex align-items-center gap-2 flex-shrink-0">
                  <button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center justify-content-center" id="lbRefreshBtn" title="Refresh Leaderboard" style="width: 34px; height: 34px; border-radius: 9999px; border-color: #E2E8F0;">
                    <i class="bi bi-arrow-clockwise"></i>
                  </button>
                  <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
              </div>
            </div>

            <!-- Modal Body -->
            <div class="modal-body p-3 p-md-4" style="background: #F8FAFC; max-height: calc(88vh - 120px); overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: #CBD5E1 transparent;">

              <!-- User Standing Bento Card -->
              <div id="lbUserStandingCard" class="lb-standing-card vui-bento-card vui-border-beam p-3 px-md-4 mb-3 d-flex flex-column flex-md-row align-items-stretch align-items-md-center justify-content-between gap-3">
                <div class="d-flex align-items-center gap-3 flex-grow-1" style="min-width: 0;">
                  <div class="rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width: 48px; height: 48px; flex-shrink: 0; background: linear-gradient(135deg, #2563EB, #1D4ED8); color: #FFFFFF; font-size: 1.05rem; border: 2px solid #DBEAFE; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.2);" id="lbUserAvatar">
                    U
                  </div>
                  <div style="min-width: 0;">
                    <div class="d-flex align-items-center gap-2 flex-wrap mb-0.5">
                      <h5 class="fw-bold mb-0 text-truncate" style="font-family: 'Outfit', sans-serif; color: #0F172A; font-size: 1.08rem;" id="lbUserName">Your Standing</h5>
                      <span id="lbUserTopperBadge"></span>
                    </div>
                    <div class="small text-secondary text-truncate" id="lbUserSubtext">Calculating current position...</div>
                  </div>
                </div>
                <div class="d-flex align-items-stretch gap-2 gap-md-3 flex-nowrap flex-shrink-0 ms-md-auto lb-kpi-cluster">
                  <div class="lb-kpi-box text-center d-flex flex-column justify-content-center" style="background: #EFF6FF; border: 1px solid #BFDBFE;">
                    <div class="small text-uppercase fw-bold" style="font-size: 0.65rem; color: #1D4ED8; letter-spacing: 0.06em;">Cumulative Merit</div>
                    <div class="fs-4 fw-bold lb-tabular" style="color: #2563EB; line-height: 1.15;" id="lbUserCmsScore">0.0<span class="fs-6 fw-semibold text-muted">/100</span></div>
                  </div>
                  <div class="lb-kpi-box text-center d-flex flex-column justify-content-center" id="lbUserRankContainer" style="background: #F8FAFC; border: 1px solid #E2E8F0;">
                    <div class="small text-uppercase fw-bold text-secondary" style="font-size: 0.65rem; letter-spacing: 0.06em;">National Rank</div>
                    <div class="fs-4 fw-bold lb-tabular" style="color: #0F172A; line-height: 1.15;" id="lbUserRank">#—</div>
                  </div>
                </div>
              </div>

              <!-- Top 3 Stepped Bento Podium Section -->
              <div class="mb-3">
                <div class="text-center mb-2.5">
                  <div class="text-uppercase fw-bold mb-1" style="font-size: 0.68rem; letter-spacing: 0.09em; color: #2563EB;">
                    Collegiate Excellence · Top 3 Podium
                  </div>
                  <h4 class="fw-bold mb-1" style="font-family: 'Outfit', sans-serif; color: #0F172A; letter-spacing: -0.02em;">
                    National Hall of Fame
                  </h4>
                  <p class="text-secondary small mb-0" style="max-width: 620px; margin: 0 auto;">
                    Scored across Assignments (40%), Verified Quizzes (30%), Roadmap Completion (20%), and Consistency (10%).
                  </p>
                </div>

                <div id="lbPodiumRow">
                  <!-- Stepped 21st.dev Bento Podium dynamically injected -->
                </div>
              </div>

              <!-- Navigation Pills (Leaderboard Table vs Internship Rewards) -->
              <div class="d-flex align-items-center justify-content-between flex-wrap gap-3 mb-3 pt-2.5 border-top" style="border-color: #E2E8F0 !important;">
                <div class="p-1 rounded-pill d-inline-flex" style="background: #FFFFFF; border: 1px solid #E2E8F0;" id="lbTabs" role="tablist">
                  <button class="nav-link active px-3 py-2 rounded-pill fw-semibold" id="lb-table-tab" data-bs-toggle="pill" data-bs-target="#lb-table-view" type="button" role="tab" style="font-size: 0.84rem; border: none;">
                    <i class="bi bi-list-ol me-1"></i> Full National Rankings
                  </button>
                  <button class="nav-link px-3 py-2 rounded-pill fw-semibold" id="lb-rewards-tab" data-bs-toggle="pill" data-bs-target="#lb-rewards-view" type="button" role="tab" style="font-size: 0.84rem; border: none;">
                    <i class="bi bi-briefcase-fill me-1 text-primary"></i> Partner Tech Internships & Rewards
                  </button>
                </div>
                <div class="small text-secondary fw-medium d-none d-sm-flex align-items-center gap-1.5">
                  <i class="bi bi-shield-check text-success"></i> Verified Collegiate Telemetry
                </div>
              </div>

              <div class="tab-content" id="lbTabContent">

                <!-- 1. Leaderboard Table View -->
                <div class="tab-pane fade show active" id="lb-table-view" role="tabpanel">
                  <div class="table-responsive rounded-4 bg-white" style="border: 1px solid #E2E8F0; box-shadow: 0 2px 10px -4px rgba(15, 23, 42, 0.05); overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: thin; scrollbar-color: #CBD5E1 transparent;">
                    <table class="table table-hover mb-0 align-middle" style="min-width: 780px; width: 100%;">
                      <thead style="background: #F8FAFC; color: #475569; font-size: 0.74rem; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #E2E8F0;">
                        <tr>
                          <th scope="col" class="py-3 px-3 text-center" style="width: 68px; white-space: nowrap;">Rank</th>
                          <th scope="col" class="py-3 px-2" style="min-width: 165px; white-space: nowrap;">Student</th>
                          <th scope="col" class="py-3 px-2" style="min-width: 135px; white-space: nowrap;">Career Track</th>
                          <th scope="col" class="py-3 px-2" style="min-width: 150px; white-space: nowrap;">Institution</th>
                          <th scope="col" class="py-3 px-2 text-center" style="min-width: 96px; white-space: nowrap;">Assign (40%)</th>
                          <th scope="col" class="py-3 px-2 text-center" style="min-width: 90px; white-space: nowrap;">Quiz (30%)</th>
                          <th scope="col" class="py-3 px-2 text-center" style="min-width: 100px; white-space: nowrap;">Progress (20%)</th>
                          <th scope="col" class="py-3 px-3 text-end" style="min-width: 95px; white-space: nowrap;">Total CMS</th>
                        </tr>
                      </thead>
                      <tbody id="lbTableBody">
                        <tr>
                          <td colspan="8" class="text-center py-4 text-muted">Loading leaderboard data...</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- 2. Internship Rewards View -->
                <div class="tab-pane fade" id="lb-rewards-view" role="tabpanel">
                  <div class="mb-3">
                    <p class="text-secondary small mb-0">Disheera Strategic Placement Partnerships. Top scorers qualify for direct executive referrals and fast-track technical evaluations.</p>
                  </div>
                  <div class="row g-3" id="lbRewardsGrid">
                    <!-- Rewards Bento Cards dynamically rendered -->
                  </div>
                </div>

              </div>

            </div>

            <!-- Modal Footer -->
            <div class="modal-footer border-top px-4 py-2.5" style="background: #FFFFFF; border-color: #E2E8F0 !important;">
              <div class="small text-secondary me-auto">
                <i class="bi bi-info-circle me-1 text-primary"></i> CMS Formula: (Assignments &times; 0.40) + (Quizzes &times; 0.30) + (Roadmap &times; 0.20) + (Consistency &times; 0.10)
              </div>
              <button type="button" class="btn btn-outline-secondary btn-sm px-3 fw-semibold rounded-pill" data-bs-dismiss="modal">Close</button>
            </div>

          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Tab styling sync
    const tabBtns = document.querySelectorAll('#lbTabs .nav-link');
    tabBtns.forEach((btn) => {
      btn.addEventListener('shown.bs.tab', (e) => {
        tabBtns.forEach((b) => {
          b.style.background = 'transparent';
          b.style.color = '#475569';
          b.style.boxShadow = 'none';
        });
        e.target.style.background = '#2563EB';
        e.target.style.color = '#FFFFFF';
        e.target.style.boxShadow = '0 2px 6px rgba(37, 99, 235, 0.24)';
      });
    });

    document.getElementById('lbRefreshBtn').addEventListener('click', loadLeaderboardData);
  }

  /**
   * Fetches leaderboard data from backend and renders all components.
   */
  async function loadLeaderboardData() {
    ensureLeaderboardMarkup();
    const token = window.Auth?.getToken() || localStorage.getItem('token');

    try {
      const lbBase = window.CONFIG?.getApiBase?.('/leaderboard', 'GET') || window.CONFIG?.API_BASE_URL || '/api';
      const response = window.API?.fetch
        ? await window.API.fetch('/leaderboard', { headers: { Authorization: token ? `Bearer ${token}` : '' } })
        : await fetch(`${lbBase}/leaderboard`, {
            headers: {
              Authorization: token ? `Bearer ${token}` : ''
            }
          });
      const data = await response.json();

      if (!data.success) throw new Error(data.message || 'Failed to load leaderboard');

      renderUserStanding(data.currentUser);
      renderPodium(data.top3 || []);
      renderTable(data.rankings || []);
      renderRewards(data.rewards || [], data.currentUser);
    } catch (err) {
      console.error('[leaderboardView] Error loading data:', err);
      const tbody = document.getElementById('lbTableBody');
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8" class="text-center py-4 text-danger">
              <i class="bi bi-exclamation-triangle me-1"></i> Failed to load leaderboard data: ${escapeHtml(err.message)}
            </td>
          </tr>
        `;
      }
    }
  }

  /**
   * Renders the current user's personalized standing Bento card.
   */
  function renderUserStanding(currentUser) {
    if (!currentUser) {
      document.getElementById('lbUserName').textContent = 'Guest Visitor';
      document.getElementById('lbUserSubtext').textContent = 'Log in to track your personal CMS rank and eligibility.';
      document.getElementById('lbUserCmsScore').innerHTML = '—<span class="fs-6 text-muted">/100</span>';
      document.getElementById('lbUserRank').textContent = '#—';
      document.getElementById('lbUserTopperBadge').innerHTML = '';
      document.getElementById('lbUserAvatar').textContent = 'G';
      return;
    }

    const name = currentUser.studentName || 'Student';
    document.getElementById('lbUserAvatar').textContent = getInitials(name, 'S');
    document.getElementById('lbUserName').textContent = name;
    document.getElementById('lbUserSubtext').textContent = `${currentUser.careerTitle || 'Active Track'} · ${currentUser.college || 'Engineering'}`;

    const numericCms = currentUser.totalMeritScore != null ? Number(currentUser.totalMeritScore) : 0;
    animateCmsValue(document.getElementById('lbUserCmsScore'), numericCms);

    let badgeHtml = '';
    const rankContainer = document.getElementById('lbUserRankContainer');
    const rankText = document.getElementById('lbUserRank');

    const hasEarnedMerit = Number(currentUser.totalMeritScore || 0) > 0 && !currentUser.isAdminAccount;
    if (hasEarnedMerit && (currentUser.topperBadge === 'GOLD' || currentUser.rank === 1)) {
      badgeHtml = '<span class="badge d-inline-flex align-items-center gap-1" style="background: #FEF3C7; color: #92400E; border: 1px solid #FDE68A; font-weight: 700; padding: 3px 9px; border-radius: 9999px;"><i class="bi bi-trophy-fill text-warning"></i> Gold Topper</span>';
      if (rankContainer) {
        rankContainer.style.background = '#FFFBEB';
        rankContainer.style.borderColor = '#FDE68A';
      }
      if (rankText) {
        rankText.style.color = '#B45309';
        rankText.innerHTML = `<i class="bi bi-trophy-fill fs-6 me-1 text-warning"></i>#${currentUser.rank || 1}`;
      }
    } else if (hasEarnedMerit && (currentUser.topperBadge === 'SILVER' || currentUser.rank === 2)) {
      badgeHtml = '<span class="badge d-inline-flex align-items-center gap-1" style="background: #F1F5F9; color: #334155; border: 1px solid #CBD5E1; font-weight: 700; padding: 3px 9px; border-radius: 9999px;"><i class="bi bi-award-fill text-secondary"></i> Silver Topper</span>';
      if (rankContainer) {
        rankContainer.style.background = '#F8FAFC';
        rankContainer.style.borderColor = '#CBD5E1';
      }
      if (rankText) {
        rankText.style.color = '#1E293B';
        rankText.textContent = '#' + currentUser.rank;
      }
    } else if (hasEarnedMerit && (currentUser.topperBadge === 'BRONZE' || currentUser.rank === 3)) {
      badgeHtml = '<span class="badge d-inline-flex align-items-center gap-1" style="background: #FFF7ED; color: #9A3412; border: 1px solid #FED7AA; font-weight: 700; padding: 3px 9px; border-radius: 9999px;"><i class="bi bi-award-fill" style="color: #C2410C;"></i> Bronze Topper</span>';
      if (rankContainer) {
        rankContainer.style.background = '#FFF7ED';
        rankContainer.style.borderColor = '#FED7AA';
      }
      if (rankText) {
        rankText.style.color = '#9A3412';
        rankText.textContent = '#' + currentUser.rank;
      }
    } else if (hasEarnedMerit && currentUser.rank && currentUser.rank <= 10) {
      badgeHtml = '<span class="badge" style="background: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE; padding: 3px 9px; border-radius: 9999px; font-weight: 600;">Top 10 Merit</span>';
      if (rankContainer) {
        rankContainer.style.background = '#F8FAFC';
        rankContainer.style.borderColor = '#E2E8F0';
      }
      if (rankText) {
        rankText.style.color = '#0F172A';
        rankText.textContent = '#' + currentUser.rank;
      }
    } else {
      badgeHtml = currentUser.isAdminAccount
        ? '<span class="small fw-semibold px-2 py-0.5 rounded-pill" style="background: #EFF6FF; color: #2563EB; font-size: 0.72rem;">Admin Preview</span>'
        : '<span class="small fw-semibold px-2 py-0.5 rounded-pill" style="background: #F1F5F9; color: #475569; font-size: 0.72rem;">Active Learner</span>';
      if (rankContainer) {
        rankContainer.style.background = '#F8FAFC';
        rankContainer.style.borderColor = '#E2E8F0';
      }
      if (rankText) {
        rankText.style.color = '#0F172A';
        rankText.textContent = '#' + (currentUser.rank || '—');
      }
    }
    document.getElementById('lbUserTopperBadge').innerHTML = badgeHtml;
  }

  /**
   * Renders the Stepped 21st.dev Bento Podium (Silver #2 left, Gold #1 elevated center, Bronze #3 right).
   */
  function renderPodium(top3) {
    const podiumRow = document.getElementById('lbPodiumRow');
    if (!top3 || top3.length === 0) {
      podiumRow.innerHTML = '<div class="text-center text-muted py-4">No student merit records calculated yet.</div>';
      return;
    }

    const gold = top3[0] || null;
    const silver = top3[1] || null;
    const bronze = top3[2] || null;

    const buildPodiumCard = (item, rankNum) => {
      if (!item) {
        return `<div class="lb-podium-card justify-content-center text-muted small">Awaiting Rank #${rankNum}</div>`;
      }
      const isGold = rankNum === 1;
      const isSilver = rankNum === 2;
      const cardClass = isGold
        ? 'lb-podium-card lb-podium-gold vui-bento-card vui-border-beam'
        : isSilver
          ? 'lb-podium-card lb-podium-silver vui-bento-card'
          : 'lb-podium-card lb-podium-bronze vui-bento-card';

      const avatarBg = isGold
        ? 'background: linear-gradient(135deg, #FEF08A 0%, #F59E0B 100%); color: #78350F; border: 3px solid #FFFFFF; box-shadow: 0 6px 14px rgba(217, 119, 6, 0.25);'
        : isSilver
          ? 'background: linear-gradient(135deg, #F1F5F9 0%, #CBD5E1 100%); color: #1E293B; border: 3px solid #FFFFFF; box-shadow: 0 4px 12px rgba(100, 116, 139, 0.18);'
          : 'background: linear-gradient(135deg, #FFEDD5 0%, #FB923C 100%); color: #7C2D12; border: 3px solid #FFFFFF; box-shadow: 0 4px 12px rgba(234, 88, 12, 0.16);';

      const badgeBg = isGold ? '#D97706' : isSilver ? '#475569' : '#C2410C';
      const scoreStyle = isGold
        ? 'background: #FEF3C7; color: #92400E; border: 1px solid #FDE68A;'
        : isSilver
          ? 'background: #F1F5F9; color: #334155; border: 1px solid #CBD5E1;'
          : 'background: #FFEDD5; color: #9A3412; border: 1px solid #FDBA74;';

      const tierStyle = isGold
        ? 'background: rgba(254, 243, 199, 0.85); color: #92400E; border: 1px solid #FDE68A;'
        : isSilver
          ? 'background: #F1F5F9; color: #334155; border: 1px solid #E2E8F0;'
          : 'background: #FFF7ED; color: #9A3412; border: 1px solid #FED7AA;';

      const tierIcon = isGold ? 'bi-trophy-fill' : 'bi-award-fill';
      const tierLabel = isGold ? 'RANK #1 · GOLD' : isSilver ? 'RANK #2 · SILVER' : 'RANK #3 · BRONZE';
      const scoreVal = item.totalMeritScore != null ? Number(item.totalMeritScore).toFixed(1) : '0.0';

      return `
        <div class="${cardClass}">
          <div>
            <div class="d-flex justify-content-center mb-2">
              <div class="position-relative d-inline-block">
                <div class="rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width: ${isGold ? 64 : 54}px; height: ${isGold ? 64 : 54}px; font-size: ${isGold ? '1.3rem' : '1.05rem'}; ${avatarBg}">
                  ${escapeHtml(getInitials(item.studentName, String(rankNum)))}
                </div>
                <span class="position-absolute bottom-0 end-0 rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width: 22px; height: 22px; background: ${badgeBg}; color: #FFFFFF; font-size: 0.72rem; border: 2px solid #FFFFFF;">
                  ${rankNum}
                </span>
              </div>
            </div>
            <h6 class="fw-bold mb-0.5 text-truncate" style="font-family: 'Outfit', sans-serif; color: #0F172A; font-size: ${isGold ? '1.02rem' : '0.94rem'};" title="${escapeHtml(item.studentName || '')}">
              ${escapeHtml(item.studentName || '')}
            </h6>
            <div class="small text-secondary text-truncate mb-2" style="font-size: 0.74rem;" title="${escapeHtml(item.college || 'Engineering')}">
              ${escapeHtml(item.college || 'Engineering')}
            </div>
            <div class="d-inline-flex align-items-baseline gap-1 px-3 py-1 rounded-pill lb-tabular fw-bold" style="${scoreStyle} font-size: ${isGold ? '0.9rem' : '0.8rem'};">
              <span>${scoreVal}</span>
              <span style="font-size: 0.68rem; opacity: 0.85;">CMS</span>
            </div>
          </div>

          <div class="lb-tier-bar" style="${tierStyle}">
            <i class="bi ${tierIcon}"></i>
            <span>${tierLabel}</span>
          </div>
        </div>
      `;
    };

    podiumRow.innerHTML = `
      <div class="lb-podium-grid">
        ${buildPodiumCard(silver, 2)}
        ${buildPodiumCard(gold, 1)}
        ${buildPodiumCard(bronze, 3)}
      </div>
    `;
  }

  /**
   * Renders the rankings table rows.
   */
  function renderTable(rankings) {
    const tableBody = document.getElementById('lbTableBody');
    if (!rankings || rankings.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-muted">No student rankings available yet.</td></tr>';
      return;
    }

    tableBody.innerHTML = rankings.map((r) => {
      let rankBadge = `<span class="fw-bold lb-tabular text-secondary">#${r.rank}</span>`;
      if (r.rank === 1) {
        rankBadge = '<span class="badge d-inline-flex align-items-center gap-1 fw-bold" style="background: #FEF3C7; color: #92400E; border: 1px solid #FDE68A; padding: 4px 8px; border-radius: 9999px;"><i class="bi bi-trophy-fill text-warning"></i> #1</span>';
      } else if (r.rank === 2) {
        rankBadge = '<span class="badge d-inline-flex align-items-center gap-1 fw-bold" style="background: #F1F5F9; color: #334155; border: 1px solid #CBD5E1; padding: 4px 8px; border-radius: 9999px;"><i class="bi bi-award-fill text-secondary"></i> #2</span>';
      } else if (r.rank === 3) {
        rankBadge = '<span class="badge d-inline-flex align-items-center gap-1 fw-bold" style="background: #FFF7ED; color: #9A3412; border: 1px solid #FED7AA; padding: 4px 8px; border-radius: 9999px;"><i class="bi bi-award-fill" style="color: #C2410C;"></i> #3</span>';
      }

      const isCurrent = r.isCurrentUser;
      const rowStyle = isCurrent ? 'background: #EFF6FF !important; border-left: 3px solid #2563EB;' : '';

      return `
        <tr style="${rowStyle}">
          <td class="text-center py-3 px-2" style="white-space: nowrap;">${rankBadge}</td>
          <td class="px-2" style="min-width: 165px;">
            <div class="d-flex align-items-center gap-2.5">
              <div class="rounded-circle d-flex align-items-center justify-content-center fw-bold" style="width: 34px; height: 34px; background: #EFF6FF; color: #2563EB; font-size: 0.82rem; border: 1px solid #DBEAFE; flex-shrink: 0;">
                ${escapeHtml(getInitials(r.studentName, 'U'))}
              </div>
              <div style="min-width: 0;">
                <div class="fw-semibold small text-truncate" style="color: #0F172A; max-width: 155px;" title="${escapeHtml(r.studentName)}">
                  ${escapeHtml(r.studentName)} ${isCurrent ? '<span class="badge bg-primary ms-1" style="font-size: 0.65rem;">YOU</span>' : ''}
                </div>
              </div>
            </div>
          </td>
          <td class="px-2" style="white-space: nowrap;">
            <span class="badge bg-light text-secondary border small" style="font-weight: 500; border-radius: 9999px; padding: 4px 9px;">
              ${escapeHtml(r.careerTitle || 'Developer')}
            </span>
          </td>
          <td class="small text-secondary text-truncate px-2" style="max-width: 150px;" title="${escapeHtml(r.college || 'Engineering')}">
            ${escapeHtml(r.college || 'Engineering')}
          </td>
          <td class="text-center lb-tabular small fw-semibold px-2" style="color: #334155; white-space: nowrap;">
            ${r.assignmentMarks != null ? Number(r.assignmentMarks).toFixed(1) : '—'}
          </td>
          <td class="text-center lb-tabular small fw-semibold px-2" style="color: #334155; white-space: nowrap;">
            ${r.quizMarks != null ? Number(r.quizMarks).toFixed(1) : '—'}
          </td>
          <td class="text-center lb-tabular small fw-semibold px-2" style="color: #334155; white-space: nowrap;">
            ${r.progressMarks != null ? Number(r.progressMarks).toFixed(1) : '—'}%
          </td>
          <td class="text-end px-3" style="white-space: nowrap;">
            <span class="badge lb-tabular fw-bold" style="background: #EFF6FF; color: #2563EB; border: 1px solid #BFDBFE; padding: 5px 10px; font-size: 0.85rem; border-radius: 9999px;">
              ${r.totalMeritScore != null ? Number(r.totalMeritScore).toFixed(1) : '0.0'}
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  /**
   * Renders the partner tech internship rewards Bento grid.
   */
  function renderRewards(rewards, currentUser) {
    const grid = document.getElementById('lbRewardsGrid');
    if (!rewards || rewards.length === 0) {
      grid.innerHTML = '<div class="col-12 text-center text-muted py-3">No partner opportunities currently listed.</div>';
      return;
    }

    grid.innerHTML = rewards.map((r) => {
      let crestBadge = '<span class="badge bg-light text-secondary border" style="border-radius: 9999px; font-size: 0.7rem;">TOP 10</span>';
      if (r.eligibilityCrest === 'GOLD') {
        crestBadge = '<span class="badge d-inline-flex align-items-center gap-1 fw-bold" style="background: #FEF3C7; color: #92400E; border: 1px solid #FDE68A; border-radius: 9999px; font-size: 0.7rem;"><i class="bi bi-trophy-fill text-warning"></i> GOLD CREST</span>';
      } else if (r.eligibilityCrest === 'SILVER') {
        crestBadge = '<span class="badge d-inline-flex align-items-center gap-1 fw-bold" style="background: #F1F5F9; color: #334155; border: 1px solid #CBD5E1; border-radius: 9999px; font-size: 0.7rem;"><i class="bi bi-award-fill text-secondary"></i> SILVER CREST</span>';
      } else if (r.eligibilityCrest === 'BRONZE') {
        crestBadge = '<span class="badge d-inline-flex align-items-center gap-1 fw-bold" style="background: #FFF7ED; color: #9A3412; border: 1px solid #FED7AA; border-radius: 9999px; font-size: 0.7rem;"><i class="bi bi-award-fill" style="color: #C2410C;"></i> BRONZE CREST</span>';
      }

      const isEligible = Boolean(r.isEligible);
      const statusPill = isEligible
        ? '<span class="badge bg-success-subtle text-success border border-success-subtle fw-semibold rounded-pill" style="font-size: 0.74rem;"><i class="bi bi-check-circle-fill me-1"></i>Eligible</span>'
        : '<span class="badge bg-light text-secondary border rounded-pill" style="font-size: 0.74rem;"><i class="bi bi-lock-fill me-1"></i>Higher CMS Needed</span>';

      const companyInitials = getInitials(r.companyName, 'CO');

      return `
        <div class="col-12 col-md-6 col-xl-4">
          <div class="vui-bento-card h-100 bg-white p-3.5 d-flex flex-column justify-content-between" style="border-radius: 16px;">
            <div>
              <div class="d-flex align-items-center justify-content-between gap-2 mb-2.5">
                <div class="d-flex align-items-center gap-2.5 flex-shrink-0">
                  <div class="rounded-3 d-flex align-items-center justify-content-center fw-bold" style="width: 36px; height: 36px; background: #EFF6FF; color: #1D4ED8; border: 1px solid #DBEAFE; font-size: 0.82rem; flex-shrink: 0;">
                    ${escapeHtml(companyInitials)}
                  </div>
                  <div>
                    <span class="fw-bold d-block" style="font-family: 'Outfit', sans-serif; color: #0F172A; line-height: 1.2; font-size: 0.98rem;">${escapeHtml(r.companyName)}</span>
                    <span class="text-secondary small" style="font-size: 0.72rem;">Placement Partner</span>
                  </div>
                </div>
                ${crestBadge}
              </div>

              <h6 class="text-primary fw-semibold mb-2" style="font-size: 0.92rem; line-height: 1.4;">${escapeHtml(r.roleTitle)}</h6>

              <div class="d-flex align-items-center gap-1.5 flex-wrap mb-2.5">
                <span class="badge bg-light text-secondary border rounded-pill" style="font-size: 0.72rem; font-weight: 500; padding: 4px 8px;">
                  <i class="bi bi-geo-alt text-danger me-1"></i>${escapeHtml(r.location)}
                </span>
                <span class="badge bg-success-subtle text-success border border-success-subtle rounded-pill lb-tabular" style="font-size: 0.72rem; font-weight: 700; padding: 4px 8px;">
                  <i class="bi bi-cash-stack text-success me-1"></i>${escapeHtml(r.stipendRange)}
                </span>
              </div>

              <div class="p-2.5 rounded-3 mb-2" style="background: #F8FAFC; border: 1px solid #E2E8F0; font-size: 0.75rem; color: #334155;">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-shield-check text-primary flex-shrink-0"></i>
                  <div>
                    <strong style="color: #0F172A;">Referral Track:</strong> ${escapeHtml(r.referralContact || 'Disheera Direct Executive Referral')}
                  </div>
                </div>
              </div>
            </div>

            <div class="d-flex align-items-center justify-content-between pt-2.5 mt-2 border-top" style="border-color: #E2E8F0 !important;">
              <div>${statusPill}</div>
              <a href="${escapeHtml(r.applyUrl || '#')}" target="_blank" rel="noopener noreferrer" class="btn btn-sm rounded-pill px-3 ${isEligible ? 'cp-btn-primary vui-shine-btn' : 'btn-outline-secondary disabled'}" style="font-weight: 600;">
                Apply <i class="bi bi-box-arrow-up-right ms-1"></i>
              </a>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  /**
   * Opens the Leaderboard HUD modal and fetches data.
   */
  function openLeaderboard() {
    ensureLeaderboardMarkup();
    const modalEl = document.getElementById(MODAL_ID);
    const bsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
    bsModal.show();
    loadLeaderboardData();
  }

  // Export to window
  window.leaderboardView = {
    open: openLeaderboard,
    fetchStanding: loadLeaderboardData
  };
})();
