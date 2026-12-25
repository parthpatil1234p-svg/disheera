/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * roadmap.js — Active Roadmap Controller & Task Tracker
 *
 * Interacts with:
 * - GET   /api/roadmaps/current
 * - PATCH /api/roadmaps/tasks/:taskId/toggle
 * - window.initRoadmapPath() for 3D milestone visualization
 */

document.addEventListener('DOMContentLoaded', async () => {
  // 1. Guard check (strict student portal isolation)
  if (!window.Auth?.requireStudent()) {
    return;
  }
  window.Auth?.consumePortalAlert('alertContainer');

  // 1.1 Verification Gate Check
  if (!window.Auth?.isSkillVerified()) {
    const targetContent = document.getElementById('roadmapContent') || document.querySelector('main');
    window.Auth?.renderVerificationGate(
      targetContent,
      'Active Roadmap',
      'Your week-by-week learning milestones, hands-on tasks, and curated resources'
    );
    return;
  }

  // 2. Elements
  const loadingState = document.getElementById('roadmapLoading') || document.getElementById('loadingState');
  const emptyState = document.getElementById('emptyRoadmapState');
  const content = document.getElementById('roadmapContent');
  const alertContainer = document.getElementById('alertContainer');

  const careerTitleEl = document.getElementById('roadmapCareerTitle');
  const careerDescEl = document.getElementById('roadmapCareerDesc');
  const durationBadgeEl = document.getElementById('roadmapDurationBadge');
  const paceBadgeEl = document.getElementById('roadmapPaceBadge');
  const careerIconEl = document.getElementById('careerIcon');

  const percentageEl = document.getElementById('roadmapPercentage');
  const progressBarEl = document.getElementById('roadmapProgressBar');
  const tasksCounterEl = document.getElementById('roadmapTasksCounter');

  const graduationCard = document.getElementById('graduationCelebrationCard');
  const graduationSubtitle = document.getElementById('graduationCelebrationSubtitle');
  const roadmapStatusBadge = document.getElementById('roadmapStatusAtlasBadge');
  const btnAbandon = document.getElementById('btnAbandonRouteRoadmap');

  const weeksContainer = document.getElementById('weeksContainer');

  let currentRoadmap = null;
  let currentTasks = [];
  let currentWeeks = [];
  let preferredVideoLanguage = null;
  let effectiveVideoLanguage = 'en';

  function syncLanguageUi() {
    const langText = document.getElementById('roadmapLangBadgeText');
    const enCheck = document.querySelector('.lang-check-en');
    const hiCheck = document.querySelector('.lang-check-hi');
    if (langText) {
      langText.textContent = effectiveVideoLanguage === 'hi' ? 'Language: हिंदी (HI)' : 'Language: EN';
    }
    if (enCheck) enCheck.classList.toggle('d-none', effectiveVideoLanguage === 'hi');
    if (hiCheck) hiCheck.classList.toggle('d-none', effectiveVideoLanguage !== 'hi');
  }

  async function switchLearningLanguage(lang, statusEl = null) {
    if (!['en', 'hi'].includes(lang)) return;
    if (statusEl) statusEl.classList.remove('d-none');
    try {
      const res = await window.API.patch('/youtube/language', { language: lang }, { auth: true });
      if (res?.success) {
        preferredVideoLanguage = res.data?.preferredVideoLanguage || lang;
        effectiveVideoLanguage = preferredVideoLanguage;
        syncLanguageUi();
        showAlert(`Video tutorials & weekly PDF notes switched to ${lang === 'hi' ? 'Hindi (हिंदी)' : 'English'}.`, 'success');
        await loadRoadmap();
      }
    } catch (err) {
      showAlert(err.message || 'Unable to update language preference.', 'warning');
    } finally {
      if (statusEl) statusEl.classList.add('d-none');
    }
  }

  document.querySelectorAll('.btn-switch-video-lang').forEach((btn) => {
    btn.addEventListener('click', () => switchLearningLanguage(btn.getAttribute('data-lang')));
  });

  document.querySelectorAll('.btn-choose-initial-lang').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const lang = btn.getAttribute('data-lang');
      const statusEl = document.getElementById('videoLangModalStatus');
      document.querySelectorAll('.btn-choose-initial-lang').forEach((b) => { b.disabled = true; });
      await switchLearningLanguage(lang, statusEl);
      document.querySelectorAll('.btn-choose-initial-lang').forEach((b) => { b.disabled = false; });
      const modalEl = document.getElementById('videoLanguageModal');
      if (modalEl && window.bootstrap?.Modal) {
        window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      }
    });
  });

  const showAlert = (message, type = 'danger') => {
    if (!alertContainer) return;
    alertContainer.innerHTML = `
      <div class="alert alert-${type} alert-dismissible fade show d-flex align-items-center gap-2 py-3 px-4 shadow-sm mb-4" role="alert">
        <i class="bi ${type === 'danger' ? 'bi-exclamation-triangle-fill' : 'bi-check-circle-fill'} fs-5"></i>
        <div class="small">${escapeHtml(message)}</div>
        <button type="button" class="btn-close ms-auto" data-bs-dismiss="alert" aria-label="Close"></button>
      </div>
    `;
  };

  let allActiveRoadmaps = [];
  let allCompletedRoadmaps = [];

  const renderTrackSwitcher = () => {
    const switcher = document.getElementById('roadmapTrackSwitcher');
    const container = document.getElementById('roadmapTrackTabsContainer');
    const btnEnroll = document.getElementById('btnRoadmapEnrollSecondTrack');
    const modeBadge = document.getElementById('roadmapTrackModeBadge');
    if (!switcher || !container) return;

    const hasActive = Array.isArray(allActiveRoadmaps) && allActiveRoadmaps.length > 0;
    const hasCompleted = Array.isArray(allCompletedRoadmaps) && allCompletedRoadmaps.length > 0;

    if (hasActive || hasCompleted) {
      switcher.classList.remove('d-none');

      if (modeBadge) {
        if (hasActive && hasCompleted) {
          modeBadge.textContent = 'ACTIVE & GRADUATED TRACKS';
        } else if (hasCompleted) {
          modeBadge.textContent = 'GRADUATED TRACKS';
        } else {
          modeBadge.textContent = 'PARALLEL TRACK LEARNING';
        }
      }

      const activeTabsHtml = (allActiveRoadmaps || []).map((r, idx) => {
        const rId = String(r.id || r._id || '');
        const currId = String(currentRoadmap?.id || currentRoadmap?._id || '');
        const isCurrentActive = Boolean(currId && rId && currId === rId) || (allActiveRoadmaps.length === 1 && currentRoadmap?.status !== 'completed');
        const pct = isCurrentActive
          ? Math.round(currentRoadmap?.progressPercentage ?? r.progressPercentage ?? 0)
          : Math.round(r.progressPercentage ?? 0);
        return `
          <button type="button" class="btn btn-sm ${isCurrentActive ? 'cp-btn-primary shadow-sm' : 'cp-btn-outline'} roadmap-track-tab-btn" data-roadmap-id="${rId}" title="Active learning track">
            <i class="bi bi-compass me-1"></i> Track ${idx + 1}: ${escapeHtml(r.career?.title || 'Active Track')} (${pct}%)
          </button>
        `;
      }).join('');

      const completedTabsHtml = (allCompletedRoadmaps || []).map((r) => {
        const isActiveThis = Boolean(currentRoadmap && (
          String(currentRoadmap.id || currentRoadmap._id) === String(r.id || r._id)
        ));
        return `
          <button type="button" class="btn btn-sm ${isActiveThis ? 'btn-success text-white shadow-sm' : 'btn-outline-success'} roadmap-track-tab-btn d-inline-flex align-items-center gap-1" data-roadmap-id="${r.id || r._id}" title="Click to view graduated milestones & verified curriculum">
            <i class="bi bi-mortarboard-fill text-warning"></i>
            <span>Graduated: ${escapeHtml(r.career?.title || 'Completed Track')}</span>
            <span class="badge ${isActiveThis ? 'bg-white text-success' : 'bg-success-subtle text-success border border-success-subtle'} font-mono ms-1" style="font-size: 0.7rem;">100% ✓</span>
          </button>
        `;
      }).join('');

      let secondSlotTabHtml = '';
      if (allActiveRoadmaps.length === 1) {
        secondSlotTabHtml = `
          <a href="recommendations.html" class="btn btn-sm border border-dashed border-primary text-primary bg-blue-50/50 hover:bg-blue-50 d-inline-flex align-items-center gap-1 rounded-xl px-2.5 py-1 transition-all text-decoration-none" title="Enroll in a complementary career route (e.g. DevOps, Cloud, UI/UX)">
            <i class="bi bi-plus-circle-dotted"></i>
            <span class="d-none d-sm-inline">+ Add 2nd Track</span>
            <span class="badge bg-primary bg-opacity-10 text-primary font-mono ms-1" style="font-size: 0.68rem;">Slot 2/2</span>
          </a>
        `;
      }

      container.innerHTML = activeTabsHtml + secondSlotTabHtml + completedTabsHtml;

      container.querySelectorAll('.roadmap-track-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rid = btn.getAttribute('data-roadmap-id');
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.set('id', rid);
          window.history.pushState({}, '', newUrl);
          loadRoadmap(rid);
        });
      });

      const oppBanner = document.getElementById('singleTrackOpportunityBanner');
      if (oppBanner) {
        if (allActiveRoadmaps.length === 1) {
          oppBanner.classList.remove('d-none');
        } else {
          oppBanner.classList.add('d-none');
        }
      }

      if (btnEnroll) {
        if (allActiveRoadmaps.length === 1) {
          btnEnroll.innerHTML = '<i class="bi bi-plus-circle me-1"></i> + Add 2nd Related Course';
          btnEnroll.classList.remove('d-none');
        } else if (allActiveRoadmaps.length === 0) {
          btnEnroll.innerHTML = '<i class="bi bi-compass me-1"></i> + Start New Career Route';
          btnEnroll.classList.remove('d-none');
        } else {
          btnEnroll.classList.add('d-none');
        }
      }
    } else {
      switcher.classList.add('d-none');
      const oppBanner = document.getElementById('singleTrackOpportunityBanner');
      if (oppBanner) oppBanner.classList.add('d-none');
    }
  };

  // 3. Fetch active roadmap
  const isItclRoadmap = (r) => {
    if (!r) return false;
    const slug = String(r.career?.slug || r.careerSnapshot?.slug || '').toLowerCase();
    return Boolean(r.careerSnapshot?.isItcl || r.career?.isItcl || slug.startsWith('itcl-'));
  };

  const loadRoadmap = async (targetRoadmapId = null) => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const roadmapId = targetRoadmapId || urlParams.get('id') || null;
      const endpoint = roadmapId ? `/roadmaps/current?roadmapId=${encodeURIComponent(roadmapId)}` : '/roadmaps/current';

      const res = await window.API.get(endpoint, { auth: true });

      loadingState.classList.add('d-none');

      if (res.success && res.data?.roadmap) {
        // Keep ITCL roadmaps isolated in their own dedicated ITCL tab, never mixed into My Active Plan
        const rawActive = res.data.activeRoadmaps || [];
        allActiveRoadmaps = rawActive.filter((r) => !isItclRoadmap(r));
        allCompletedRoadmaps = (res.data.completedRoadmaps || []).filter((r) => !isItclRoadmap(r));
        preferredVideoLanguage = res.data.preferredVideoLanguage || null;
        effectiveVideoLanguage = res.data.effectiveVideoLanguage || preferredVideoLanguage || 'en';

        if (isItclRoadmap(res.data.roadmap) && allActiveRoadmaps.length > 0 && !targetRoadmapId) {
          const firstMainId = allActiveRoadmaps[0]._id || allActiveRoadmaps[0].id;
          return loadRoadmap(firstMainId);
        }

        currentRoadmap = isItclRoadmap(res.data.roadmap) ? null : res.data.roadmap;
        currentTasks = currentRoadmap ? (res.data.tasks || []) : [];
        currentWeeks = currentRoadmap ? (res.data.weeks || []) : [];
        syncLanguageUi();
        renderTrackSwitcher();
        if (currentRoadmap) renderRoadmap();
        if (urlParams.get('tab') === 'itcl' && typeof window.switchToItclTab === 'function') {
          window.switchToItclTab();
        }

        if (!window.Auth?.isAdmin() && !preferredVideoLanguage && !sessionStorage.getItem('disheeraLangPromptShown')) {
          sessionStorage.setItem('disheeraLangPromptShown', '1');
          const langModalEl = document.getElementById('videoLanguageModal');
          if (langModalEl && window.bootstrap?.Modal) {
            window.bootstrap.Modal.getOrCreateInstance(langModalEl).show();
          }
        }
      } else {
        if (urlParams.get('tab') === 'itcl' && typeof window.switchToItclTab === 'function') {
          window.switchToItclTab();
        } else {
          emptyState.classList.remove('d-none');
        }
      }
    } catch (err) {
      loadingState.classList.add('d-none');
      if (err.status === 403 || err.requiresSkillVerification) {
        window.Auth?.renderVerificationGate(
          content || document.querySelector('main'),
          'Active Roadmap',
          'Your week-by-week learning milestones, hands-on tasks, and curated resources'
        );
        return;
      }
      if (err.status === 404) {
        emptyState.classList.remove('d-none');
      } else {
        showAlert(err.message || 'Failed to load active roadmap. Please try again.');
      }
    }
  };

  const updateProgressUI = (pct, completed, total) => {
    const rounded = Math.round(pct || 0);
    if (percentageEl) percentageEl.textContent = `${rounded}%`;
    if (progressBarEl) {
      progressBarEl.style.width = `${rounded}%`;
      progressBarEl.setAttribute('aria-valuenow', rounded);
    }
    if (tasksCounterEl) {
      tasksCounterEl.textContent = `${completed || 0} of ${total || 0} tasks completed`;
    }
  };

  // 4. Render Roadmap & Weeks
  const renderRoadmap = () => {
    content.classList.remove('d-none');

    // Header Details
    const career = currentRoadmap.career || {};
    if (careerTitleEl) careerTitleEl.textContent = career.title || 'Tech Career';
    if (careerDescEl && career.shortDescription) {
      careerDescEl.textContent = career.shortDescription;
    }
    if (careerIconEl && career.icon) {
      careerIconEl.className = `bi ${career.icon} text-teal`;
    }

    const btnRoadmapMock = document.getElementById('btnRoadmapMockInterview');
    if (btnRoadmapMock && career.title) {
      btnRoadmapMock.href = `dashboard.html?action=mock-interview&role=${encodeURIComponent(career.title)}`;
    }

    if (durationBadgeEl) durationBadgeEl.textContent = `${currentRoadmap.durationWeeks} Weeks`;
    if (paceBadgeEl) {
      paceBadgeEl.textContent =
        currentRoadmap.durationWeeks === 4
          ? 'Fast-track Pace'
          : currentRoadmap.durationWeeks === 12
          ? 'In-Depth Pace'
          : 'Balanced Pace';
    }

    const isCompleted = currentRoadmap.status === 'completed';

    if (graduationCard) {
      if (isCompleted) {
        graduationCard.classList.remove('d-none');
        if (graduationSubtitle) {
          graduationSubtitle.innerHTML = `
            You have successfully mastered the <strong>${escapeHtml(career.title || 'chosen track')}</strong> curriculum, passed all weekly milestone assessments (&ge; 70%), and stamped verified competencies into your skill evidence ledger. Your account is now unlocked to attend your next career route!
          `;
        }
        renderJobReadyCard(true);
      } else {
        graduationCard.classList.add('d-none');
        renderJobReadyCard(false);
      }
    }

    if (roadmapStatusBadge) {
      if (isCompleted) {
        roadmapStatusBadge.innerHTML = '<i class="bi bi-patch-check-fill text-success"></i> GRADUATED ROUTE';
      } else {
        roadmapStatusBadge.innerHTML = '<i class="bi bi-compass text-teal"></i> ACTIVE ROUTE';
      }
    }

    if (btnAbandon) {
      btnAbandon.style.display = isCompleted ? 'none' : 'inline-block';
    }

    updateProgressUI(currentRoadmap.progressPercentage, currentRoadmap.completedTasksCount, currentRoadmap.totalTasksCount);
    renderTrackSwitcher();

    // Group tasks by week
    const weekMap = {};
    for (let w = 1; w <= currentRoadmap.durationWeeks; w++) {
      weekMap[w] = [];
    }

    currentTasks.forEach((task) => {
      if (!weekMap[task.weekNumber]) {
        weekMap[task.weekNumber] = [];
      }
      weekMap[task.weekNumber].push(task);
    });

    // Determine Student-Explainable Milestone Route Data
    const weekProgressList = currentRoadmap.weekProgress || [];
    const isGraduatedRoadmap = currentRoadmap.status === 'completed' || (currentRoadmap.progressPercentage || 0) >= 100;
    const weeklyMilestones = [];
    let firstIncompleteFound = false;

    Object.keys(weekMap).forEach((wNum) => {
      const weekNumber = parseInt(wNum, 10);
      const tasks = weekMap[weekNumber] || [];
      const completedCount = tasks.filter((t) => t.completed).length;
      const allTasksCompleted = tasks.length > 0 ? (completedCount >= tasks.length) : true;
      
      let wp = weekProgressList.find((p) => p.weekNumber === weekNumber);
      if (!wp) {
        wp = {
          weekNumber,
          status: weekNumber === 1 ? 'in_progress' : 'locked',
          testScore: null,
          testPercent: null,
          passedAt: null,
          attemptsCount: 0
        };
      }

      const isWeekPassed = wp.status === 'passed' || isGraduatedRoadmap;
      
      let isActive = false;
      if (!isWeekPassed && !firstIncompleteFound) {
        isActive = true;
        firstIncompleteFound = true;
      }

      const weekMeta = (currentWeeks || []).find((w) => Number(w.weekNumber) === weekNumber) || null;
      const weekTitle = weekMeta?.weekTheme || (tasks[0]?.title ? tasks[0].title.split(':')[0] : `Week ${weekNumber}`);
      const skillName = tasks[0]?.skill?.displayName || tasks[0]?.skill?.name || '';

      // Clean status determination:
      let weekStatus = 'locked';
      if (isWeekPassed) {
        weekStatus = 'passed';
      } else if (allTasksCompleted) {
        weekStatus = 'awaiting_test';
      } else if (isActive) {
        weekStatus = 'in_progress';
      }

      weeklyMilestones.push({
        weekNumber,
        title: weekTitle,
        skillName,
        tasksCount: tasks.length,
        completedTasksCount: completedCount,
        isCompleted: isWeekPassed,
        isActive,
        status: weekStatus,
        testScore: wp.testScore,
        testPercent: wp.testPercent,
        passedAt: wp.passedAt,
        attemptsCount: wp.attemptsCount || 0
      });
    });

    // Initialize Student-Explainable Milestone Route Map
    if (window.renderStudentRouteMap) {
      window.renderStudentRouteMap('roadmap-path', weeklyMilestones, {
        progressPercentage: currentRoadmap.progressPercentage || 0,
        careerTitle: currentRoadmap.careerTitle || currentRoadmap.title || 'Career Path'
      });
    } else if (window.initRoadmapPath) {
      window.initRoadmapPath('roadmap-path', weeklyMilestones, {
        progressPercentage: currentRoadmap.progressPercentage || 0,
        careerTitle: currentRoadmap.careerTitle || currentRoadmap.title || 'Career Path'
      });
    }

    // Render Weekly Cards in DOM
    weeksContainer.innerHTML = '';

    Object.keys(weekMap).forEach((wNum) => {
      const weekNumber = parseInt(wNum, 10);
      const tasks = weekMap[weekNumber];
      const completedCount = tasks.filter((t) => t.completed).length;

      // Milestone progress status: 'locked' | 'in_progress' | 'awaiting_test' | 'passed'
      let wp = weekProgressList.find((p) => p.weekNumber === weekNumber);
      if (!wp) {
        wp = {
          weekNumber,
          status: weekNumber === 1 ? 'in_progress' : 'locked',
          testScore: null,
          testPercent: null,
          passedAt: null,
          attemptsCount: 0
        };
      }

      const isGraduated = currentRoadmap.status === 'completed' || currentRoadmap.progressPercentage >= 100;
      const isAdminUser = Boolean(window.Auth?.isAdmin());
      const allTasksCompleted = tasks.length > 0 ? (completedCount >= tasks.length) : true;
      let rawStatus = wp.status || (isGraduated ? 'passed' : (weekNumber === 1 ? 'in_progress' : 'locked'));
      if (rawStatus !== 'passed' && !isGraduated) {
        if (!allTasksCompleted && rawStatus === 'awaiting_test') {
          rawStatus = 'in_progress';
        } else if (allTasksCompleted && rawStatus === 'in_progress') {
          rawStatus = 'awaiting_test';
        }
      }
      const status = isAdminUser ? (rawStatus === 'locked' ? 'in_progress' : rawStatus) : rawStatus;
      const isLocked = isAdminUser ? false : (!isGraduated && status === 'locked');
      const isPassed = status === 'passed' || isGraduated;
      const isAwaitingTest = !isGraduated && status === 'awaiting_test' && allTasksCompleted;
      const isInProgress = !isGraduated && (status === 'in_progress' || (isAdminUser && !isPassed && !isAwaitingTest));

      let statusCardClass = '';
      if (isLocked) statusCardClass = 'locked-week';
      else if (isPassed) statusCardClass = 'completed-week';
      else if (isAwaitingTest) statusCardClass = 'awaiting-test-week active-week';
      else if (isInProgress) statusCardClass = 'active-week';

      // Header Pill
      let pillContent = `${weekNumber}`;
      if (isLocked) pillContent = '<i class="bi bi-lock-fill"></i>';
      else if (isPassed) pillContent = '<i class="bi bi-check2"></i>';
      else if (isAwaitingTest) pillContent = '<i class="bi bi-patch-question-fill text-warning"></i>';

      const isCooldownActive = Boolean(wp?.cooldownUntil && new Date(wp.cooldownUntil).getTime() > Date.now());
      let cooldownRemainingText = '';
      if (isCooldownActive) {
        const remainingMs = new Date(wp.cooldownUntil).getTime() - Date.now();
        const remH = Math.floor(remainingMs / (1000 * 60 * 60));
        const remM = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
        cooldownRemainingText = remH > 0 ? `${remH}h ${remM}m` : `${remM}m`;
      }

      // Header Status Badge
      let statusBadgeHtml = '';
      if (isCooldownActive) {
        statusBadgeHtml = `<span class="text-danger font-mono small fw-semibold"><i class="bi bi-shield-x-fill me-1"></i> Cheating Lockout (${cooldownRemainingText})</span>`;
      } else if (isLocked) {
        statusBadgeHtml = '<span class="text-muted font-mono small fw-semibold"><i class="bi bi-lock-fill me-1"></i> Locked Milestone</span>';
      } else if (isPassed) {
        statusBadgeHtml = `<span class="text-success font-mono small fw-semibold"><i class="bi bi-patch-check-fill me-1"></i> Passed (${wp.testPercent}%)</span>`;
      } else if (isAwaitingTest) {
        statusBadgeHtml = '<span class="text-warning-emphasis small fw-semibold"><i class="bi bi-alarm-fill me-1"></i> Ready for Milestone Test</span>';
      } else if (isInProgress) {
        statusBadgeHtml = isAdminUser ? '<span class="text-teal small fw-semibold font-mono"><i class="bi bi-unlock-fill me-1"></i> Unlocked (Admin)</span>' : '<span class="text-teal small fw-semibold font-mono">In Progress</span>';
      }

      // Milestone Test Action Box
      let milestoneActionHtml = '';
      if (isCooldownActive) {
        milestoneActionHtml = `
          <div class="mt-3 p-3 card border-danger border-opacity-75 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 shadow-sm" style="background: rgba(239, 68, 68, 0.08); border-radius: 12px;">
            <div>
              <div class="fw-bold text-danger d-flex align-items-center gap-2 mb-1">
                <i class="bi bi-shield-x-fill text-danger fs-5"></i>
                🔒 Retake Locked: Strict Anti-Cheating Cooldown Active
              </div>
              <div class="text-muted small">
                Repeated focus loss or proctoring violations were recorded. The server has enforced a 24-hour retake lockout on Week ${weekNumber}. <strong>Unlocks in ~${cooldownRemainingText}</strong>.
              </div>
            </div>
            <button class="btn btn-secondary btn-sm px-3 py-2 flex-shrink-0" disabled title="24-hour anti-cheat lockout active">
              <i class="bi bi-lock-fill me-1"></i> Locked (~${cooldownRemainingText})
            </button>
          </div>
        `;
      } else if (isLocked) {
        milestoneActionHtml = `
          <div class="mt-3 p-3 card border-line text-muted small d-flex flex-row align-items-center gap-2" style="background: rgba(0,0,0,0.02); border-radius: 8px;">
            <i class="bi bi-lock-fill text-secondary fs-5"></i>
            <div>
              <strong>Milestone Locked:</strong> Complete Week ${weekNumber - 1} tasks and pass its 30-minute milestone test (&ge; 70%) to access this curriculum.
            </div>
          </div>
        `;
      } else if (isAwaitingTest) {
        milestoneActionHtml = `
          <div class="mt-3 p-3 card border-warning border-opacity-75 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 shadow-sm" style="background: rgba(234, 179, 8, 0.08); border-radius: 12px;">
            <div>
              <div class="fw-bold text-ink d-flex align-items-center gap-2 mb-1">
                <i class="bi bi-award-fill text-warning fs-5"></i>
                Week ${weekNumber} All Tasks Completed! Milestone Test Ready
              </div>
              <div class="text-muted small">
                Pass the 30-minute server test (10 questions, &ge; 70% threshold) to stamp verified skill evidence into your ledger and advance to Week ${weekNumber + 1}.
              </div>
            </div>
            <button class="btn cp-btn-primary px-4 py-2 btn-open-test flex-shrink-0" data-week="${weekNumber}">
              <i class="bi bi-pencil-square me-1"></i> Take Milestone Test (30 Mins)
            </button>
          </div>
        `;
      } else if (isPassed) {
        milestoneActionHtml = `
          <div class="mt-3 p-3 card border-success border-opacity-50 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2" style="background: rgba(34, 197, 94, 0.06); border-radius: 10px;">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-patch-check-fill text-success fs-4"></i>
              <div>
                <div class="fw-semibold text-ink">
                  Milestone Verified & Skill Stamped (${wp.testScore}/10 &middot; ${wp.testPercent}%)
                </div>
                <div class="text-muted small">
                  Skill currency active for 180 days. Passed on ${wp.passedAt ? new Date(wp.passedAt).toLocaleDateString() : 'Active'}.
                </div>
              </div>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <button class="btn btn-outline-secondary btn-sm px-3 btn-review-test" data-week="${weekNumber}">
                <i class="bi bi-clipboard-check me-1"></i> View Results
              </button>
              <button class="btn btn-outline-success btn-sm px-3 btn-open-test" data-week="${weekNumber}">
                <i class="bi bi-arrow-repeat me-1"></i> Retake Practice
              </button>
            </div>
          </div>
        `;
      } else if (isInProgress) {
        milestoneActionHtml = `
          <div class="mt-3 d-flex align-items-center justify-content-between pt-2 border-top border-line flex-wrap gap-2">
            <div class="text-muted small">
              ${isAdminUser ? '<span class="text-success fw-semibold"><i class="bi bi-unlock-fill me-1"></i> Fast-Track Access:</span> All tasks and milestone tests are unlocked for evaluation.' : (completedCount === tasks.length 
                ? 'All tasks checked! Take milestone test to advance to the next week.' 
                : `${completedCount} of ${tasks.length} tasks finished. Complete all tasks or verify skill early when ready.`)}
            </div>
            <button class="btn ${isAdminUser ? 'cp-btn-primary' : 'btn-outline-primary'} btn-sm px-3 btn-open-test" data-week="${weekNumber}">
              <i class="bi bi-stopwatch me-1"></i> ${isAdminUser ? 'Launch Milestone Test' : `Milestone Test ${wp.attemptsCount ? `(${wp.attemptsCount} attempts)` : ''}`}
            </button>
          </div>
        `;
      }

      const weekCard = document.createElement('div');
      weekCard.className = `week-card card p-4 mb-4 ${statusCardClass}`;
      weekCard.id = `week-card-${weekNumber}`;

      const weekMetaCard = (currentWeeks || []).find((w) => Number(w.weekNumber) === weekNumber) || null;
      const moduleBadgeHtml = weekMetaCard?.moduleTag
        ? `<span class="badge bg-primary-subtle text-primary border border-primary-subtle fw-semibold" style="font-size: 0.72rem;">${escapeHtml(weekMetaCard.moduleTag)}</span>`
        : '';
      const weekThemeLine = weekMetaCard?.weekTheme
        ? `<div class="fw-semibold text-ink small mt-1">${escapeHtml(weekMetaCard.weekTheme)}</div>`
        : '';
      const weekObjectiveLine = weekMetaCard?.learningObjective
        ? `<p class="text-secondary small mb-1">${escapeHtml(weekMetaCard.learningObjective)}</p>`
        : '';

      weekCard.innerHTML = `
        <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between mb-3 pb-3 border-bottom gap-2">
          <div class="d-flex align-items-center gap-3">
            <div class="week-badge-pill">
              ${pillContent}
            </div>
            <div>
              <div class="d-flex align-items-center gap-2 flex-wrap">
                <h3 class="h5 fw-bold text-ink mb-0">Week ${weekNumber}</h3>
                ${moduleBadgeHtml}
                ${statusBadgeHtml}
              </div>
              ${weekThemeLine}
              ${weekObjectiveLine}
              <p class="text-muted small mb-0 d-inline-flex align-items-center gap-1">
                ${tasks[0]?.skill ? `Focus Competency: ${window.TechLogos?.getLogoImg(tasks[0].skill.name || tasks[0].skill.displayName, { size: 15, className: 'me-1' }) || ''}<strong class="text-teal">${escapeHtml(tasks[0].skill.displayName || tasks[0].skill.name)}</strong>` : 'Core Career Competencies'}
              </p>
            </div>
          </div>
          <div class="text-md-end text-muted small">
            <span class="fw-bold text-ink">${completedCount} of ${tasks.length}</span> tasks finished
          </div>
        </div>

        <!-- Tasks List -->
        <div class="tasks-list d-flex flex-column gap-3" id="week-tasks-${weekNumber}">
          ${tasks
            .map((task, tIdx) => {
              const isAdminUser = Boolean(window.Auth?.isAdmin());
              const priorIncompleteTask = tasks.slice(0, tIdx).find((pt) => !pt.completed);
              const isSequentialLocked = !isAdminUser && !isGraduated && !isLocked && Boolean(task.sequentialLocked || priorIncompleteTask);
              const isEffectiveLocked = isLocked || isSequentialLocked;
              const lockHint = isLocked
                ? 'Complete previous week milestone to unlock'
                : (task.sequentialLockReason || (priorIncompleteTask ? `Complete "${priorIncompleteTask.title}" first to unlock` : 'Complete previous lesson first'));
              let isYouTubeUrl = false;
              if (task.resource?.url && typeof task.resource.url === 'string') {
                try {
                  const parsedU = new URL(task.resource.url, window.location.origin);
                  const h = parsedU.hostname.toLowerCase();
                  isYouTubeUrl = h === 'youtube.com' || h.endsWith('.youtube.com') || h === 'youtu.be' || h.endsWith('.youtu.be');
                } catch (_) {
                  isYouTubeUrl = false;
                }
              }
              const isVideo = Boolean(
                task.isVideoTask ||
                task.resource?.mediaType === 'video' ||
                isYouTubeUrl
              );

              let resourceBadge = '';
              // Only render non-video resources (e.g. official documentation, guides, labs)
              if (task.resource?.url && !isYouTubeUrl && task.resource?.mediaType !== 'video') {
                resourceBadge = `<a href="${isLocked ? '#locked' : escapeHtml(task.resource.url)}" ${isLocked ? 'aria-disabled="true" tabindex="-1" onclick="return false;" title="Complete previous week milestone to unlock"' : `target="_blank" rel="noopener noreferrer" title="${escapeHtml(task.resource.title || 'Documentation')}"`} class="resource-link-btn ${isLocked ? 'is-locked' : ''}">
                    <i class="bi bi-box-arrow-up-right me-1"></i>${escapeHtml(task.resource.type || 'Documentation')}
                   </a>`;
              }

              let projectLinkHtml = '';
              if (task.type === 'project' || task.title.toLowerCase().includes('project') || task.title.toLowerCase().includes('capstone')) {
                if (task.isProjectVerified && task.linkedRepoUrl) {
                  projectLinkHtml = `
                    <span class="text-success fw-semibold d-inline-flex align-items-center gap-1 font-mono" style="font-size: 0.72rem;">
                      <i class="bi bi-github"></i> Project Verified ✓
                    </span>
                    <a href="${isLocked ? '#locked' : escapeHtml(task.linkedRepoUrl)}" ${isLocked ? 'aria-disabled="true" tabindex="-1" onclick="return false;"' : 'target="_blank" rel="noopener noreferrer"'} class="btn btn-sm btn-outline-secondary py-0 px-2 ${isLocked ? 'disabled' : ''}" style="font-size: 0.72rem; height: 24px; line-height: 22px;">
                      <i class="bi bi-box-arrow-up-right me-1"></i>Repo
                    </a>
                  `;
                } else {
                  projectLinkHtml = `
                    <button type="button" class="btn btn-outline-primary btn-sm py-0 px-2 btn-link-repo d-inline-flex align-items-center gap-1" data-task-id="${task._id}" data-task-title="${escapeHtml(task.title)}" ${isLocked ? 'disabled' : ''} style="font-size: 0.72rem; height: 26px; line-height: 24px;">
                      <i class="bi bi-github"></i> Link Project Repo
                    </button>
                  `;
                }
              }

              const isTaskDone = task.completed || isGraduated;
              const isCheckboxDisabled = isEffectiveLocked || isGraduated || (!isAdminUser && !task.isVideoVerified && !isTaskDone);
              const videoBtnHtml = isEffectiveLocked
                ? `<button type="button" class="btn btn-sm py-0 px-2 btn-open-video-chamber d-inline-flex align-items-center gap-1" data-task-id="${task._id}" disabled style="font-size: 0.72rem; height: 26px; line-height: 24px; background: #F1F5F9; border: 1px solid #CBD5E1; color: #64748B;" title="${escapeHtml(lockHint)}"><i class="bi bi-lock-fill"></i><span>Locked</span></button>`
                : ((task.videoComingSoon || task.videoStatus === 'coming_soon' || task.resource?.videoStatus === 'coming_soon' || task.hasVideo === false || vcComingSoonTaskIds.has(String(task._id)))
                  ? `<button type="button" class="btn btn-sm py-0 px-2 btn-open-video-chamber d-inline-flex align-items-center gap-1" data-task-id="${task._id}" style="font-size: 0.72rem; height: 26px; line-height: 24px; background: #FFFBEB; border: 1px solid #FCD34D; color: #B45309;" title="Video lesson coming soon — click to view weekly study brief"><i class="bi bi-hourglass-split"></i><span>Coming Soon</span></button>`
                  : `<button type="button" class="btn ${task.isVideoVerified ? 'btn-outline-success' : 'btn-outline-primary'} btn-sm py-0 px-2 btn-open-video-chamber d-inline-flex align-items-center gap-1" data-task-id="${task._id}" style="font-size: 0.72rem; height: 26px; line-height: 24px;" title="${escapeHtml(task.resource?.videoTitle ? `Watch assigned video: ${task.resource.videoTitle}` : 'Open Multi-Part Focus Video Chamber for this weekly topic')}"><i class="bi ${task.isVideoVerified ? 'bi-patch-check-fill' : 'bi-play-circle-fill'}"></i><span>${task.isVideoVerified ? 'Video Verified (Rewatch)' : (task.resource?.partsCount > 1 ? `Focus Video (${task.resource.partsCount} Parts)` : 'Focus Video Chamber')}</span></button>`);
              return `
                <div class="task-item d-flex align-items-start gap-3 ${isTaskDone ? 'is-completed' : ''} ${isEffectiveLocked ? 'opacity-75' : ''}" data-task-id="${task._id}">
                  <div class="task-checkbox-wrap pt-1" title="${!isTaskDone && !isAdminUser ? 'Complete via Focus Video Chamber to verify' : ''}">
                    <input
                      type="checkbox"
                      class="form-check-input task-checkbox-input"
                      ${isTaskDone ? 'checked' : ''}
                      ${isCheckboxDisabled ? 'disabled' : ''}
                      data-task-id="${task._id}"
                    />
                  </div>
                  <div class="flex-grow-1">
                    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                      <h4 class="h6 fw-semibold text-ink mb-0 task-title">
                        ${escapeHtml(task.title)}
                      </h4>
                      <div class="d-flex align-items-center gap-2 flex-wrap">
                        <span class="text-teal small fw-semibold text-uppercase font-mono" style="font-size: 0.72rem;">
                          ${escapeHtml(task.type)}
                        </span>
                        <span class="text-secondary small fw-semibold text-capitalize" style="font-size: 0.72rem;">
                          ${escapeHtml(task.priority)}
                        </span>
                        <span class="text-secondary small font-mono" style="font-size: 0.72rem;">
                          <i class="bi bi-clock me-1"></i>${task.estimatedHours || 2}h
                        </span>
                        ${videoBtnHtml} ${resourceBadge}
                        ${projectLinkHtml}
                      </div>
                    </div>
                    <p class="text-muted small mb-0">
                      ${escapeHtml(task.description)}
                    </p>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <!-- Milestone Status Action Box -->
        ${milestoneActionHtml}

        <!-- Collegiate Weekly Assignment Action Box (Plan 46) -->
        <div class="mt-3 p-3 card border border-primary border-opacity-25 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 shadow-sm" style="background: linear-gradient(135deg, rgba(99, 102, 241, 0.05), rgba(16, 185, 129, 0.03)); border-radius: 12px;">
          <div class="d-flex align-items-center gap-3">
            <div class="p-2 rounded-3 text-primary" style="background: rgba(99, 102, 241, 0.12);">
              <i class="bi bi-file-earmark-code fs-4"></i>
            </div>
            <div>
              <div class="fw-bold text-ink d-flex align-items-center gap-2 mb-0.5">
                Week ${weekNumber} Collegiate Assignment
                <span class="text-primary small font-monospace fw-semibold">&middot; 10.0 Marks</span>
                <span class="text-warning-emphasis small font-monospace fw-semibold" style="font-size: 0.72rem;">&middot; 40% CMS Weight</span>
              </div>
              <div class="text-muted small">
                Submit compiled solution PDF (Parts A + B). Dual-evaluated with Gemini Multimodal AI and team commit reviews.
              </div>
            </div>
          </div>
          <button type="button" class="btn cp-btn-primary btn-sm px-3 py-2 flex-shrink-0" ${isLocked ? 'disabled aria-disabled="true" title="Complete previous week milestone to unlock"' : ''} onclick="if(${isLocked}) return false; window.assignmentModal && window.assignmentModal.open({ weekNumber: ${weekNumber} })">
            <i class="bi bi-cloud-arrow-up me-1"></i> Open Assignment
          </button>
        </div>
      `;

      weeksContainer.appendChild(weekCard);
    });

    // Attach Checkbox event listeners
    document.querySelectorAll('.task-checkbox-input').forEach((checkbox) => {
      checkbox.addEventListener('change', async (e) => {
        const taskId = e.target.getAttribute('data-task-id');
        const isChecked = e.target.checked;
        const taskItem = e.target.closest('.task-item');

        if (taskItem) {
          taskItem.classList.toggle('is-completed', isChecked);
        }

        try {
          const res = await window.API.patch(`/roadmaps/tasks/${taskId}/toggle`, {}, { auth: true });

          if (res.success && res.data) {
            const { task, roadmap } = res.data;

            const localTask = currentTasks.find((t) => String(t._id || t.id) === String(taskId));
            if (localTask) {
              localTask.completed = task.completed;
            }

            currentRoadmap.completedTasksCount = roadmap.completedTasksCount;
            currentRoadmap.progressPercentage = roadmap.progressPercentage;
            if (roadmap.status) {
              currentRoadmap.status = roadmap.status;
            }
            if (roadmap.weekProgress) {
              currentRoadmap.weekProgress = roadmap.weekProgress;
            }

            // Real-time track switcher arrays update
            const currentId = String(currentRoadmap.id || currentRoadmap._id || '');
            if (roadmap.status === 'completed' || roadmap.progressPercentage >= 100) {
              // Move from active list to completed list in memory in real time
              allActiveRoadmaps = (allActiveRoadmaps || []).filter(r => {
                const rId = String(r.id || r._id || '');
                return rId && rId !== currentId;
              });
              const existsInComp = (allCompletedRoadmaps || []).some(r => {
                const rId = String(r.id || r._id || '');
                return rId && rId === currentId;
              });
              if (!existsInComp) {
                allCompletedRoadmaps.unshift({
                  ...currentRoadmap,
                  status: 'completed',
                  progressPercentage: 100,
                });
              }
            } else {
              if (Array.isArray(allActiveRoadmaps)) {
                allActiveRoadmaps.forEach((r) => {
                  const rId = String(r.id || r._id || '');
                  if (rId === currentId || allActiveRoadmaps.length === 1) {
                    r.progressPercentage = roadmap.progressPercentage;
                    r.completedTasks = roadmap.completedTasksCount;
                    if (roadmap.totalTasksCount) r.totalTasks = roadmap.totalTasksCount;
                  }
                });
              }
            }

            updateProgressUI(roadmap.progressPercentage, roadmap.completedTasksCount, roadmap.totalTasksCount);
            renderTrackSwitcher();
            renderRoadmap();
            showAlert(`Task marked ${task.completed ? 'complete' : 'incomplete'}.`, 'success');
          } else {
            e.target.checked = !isChecked;
            if (taskItem) taskItem.classList.toggle('is-completed', !isChecked);
            showAlert(res.message || 'Failed to toggle task completion.');
          }
        } catch (err) {
          e.target.checked = !isChecked;
          if (taskItem) taskItem.classList.toggle('is-completed', !isChecked);
          showAlert(err.message || 'Error updating task.');
        }
      });
    });

    // Attach Milestone Test button listeners
    document.querySelectorAll('.btn-open-test').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const weekNum = parseInt(btn.getAttribute('data-week'), 10);
        openWeeklyTestModal(weekNum);
      });
    });

    // Attach Review Test Results button listeners
    document.querySelectorAll('.btn-review-test').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const weekNum = parseInt(btn.getAttribute('data-week'), 10);
        openWeeklyTestStatus(weekNum);
      });
    });

    // Attach Link Project Repo event listeners
    document.querySelectorAll('.btn-link-repo').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const taskId = btn.getAttribute('data-task-id');
        const taskTitle = btn.getAttribute('data-task-title');
        const repoUrl = prompt(`Enter GitHub Repository URL to verify "${taskTitle}":\n(e.g., https://github.com/username/project)`);
        if (!repoUrl) return;

        btn.disabled = true;
        btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status"></span> Verifying...`;

        try {
          const res = await window.API.post(`/roadmaps/tasks/${taskId}/link-repo`, { repoUrl }, { auth: true });
          if (res.success) {
            showAlert(res.message || 'Project verified successfully!', 'success');
            loadRoadmap();
          } else {
            showAlert(res.message || 'Could not verify project repository.', 'danger');
            btn.disabled = false;
            btn.innerHTML = `<i class="bi bi-github"></i> Link Project Repo`;
          }
        } catch (err) {
          showAlert(err.message || 'Failed to verify project.', 'danger');
          btn.disabled = false;
          btn.innerHTML = `<i class="bi bi-github"></i> Link Project Repo`;
        }
      });
    });
  };

  // ==========================================================================
  // Milestone Weekly Test Runner (30-Minute Server Clock, 70% Pass Threshold)
  // ==========================================================================
  let activeAttempt = null;
  let timerCountdownInterval = null;
  let currentDeadlineMs = 0;
  let testAnswersMap = {};
  let antiCheatLock = null;
  const weeklyTestModalEl = document.getElementById('weeklyTestModal');
  let bsTestModal = null;
  if (weeklyTestModalEl && window.bootstrap?.Modal) {
    bsTestModal = new bootstrap.Modal(weeklyTestModalEl);
  }

  const openWeeklyTestModal = async (weekNumber, forceFresh = false) => {
    if (!currentRoadmap?._id) return;

    // Reset Modal UI
    document.getElementById('testActiveView').classList.remove('d-none');
    document.getElementById('testActiveButtons').classList.remove('d-none');
    document.getElementById('testResultView').classList.add('d-none');
    document.getElementById('testResultButtons').classList.add('d-none');
    document.getElementById('testWeekBadge').textContent = `Week ${weekNumber}`;
    document.getElementById('weeklyTestModalLabel').textContent = `Week ${weekNumber} Milestone Verification`;
    document.getElementById('testTimerText').textContent = '30:00';
    document.getElementById('testAnsweredCount').textContent = '0';

    const resumedBanner = document.getElementById('testResumedBanner');
    if (resumedBanner) resumedBanner.classList.add('d-none');
    const btnResetHeader = document.getElementById('btnResetWeeklyTest');
    if (btnResetHeader) btnResetHeader.classList.add('d-none');

    const testStrikesEl = document.getElementById('testStrikesCount');
    const testStrikesBadge = document.getElementById('testStrikesBadge');
    if (testStrikesEl) testStrikesEl.textContent = '0';
    if (testStrikesBadge) {
      testStrikesBadge.className = 'milestone-chip-strikes strikes-clean';
      testStrikesBadge.innerHTML = `<i class="bi bi-shield-check me-1"></i>Strikes: <strong id="testStrikesCount">0</strong>/3`;
    }

    const testTimerBadgeEl = document.getElementById('testTimerBadge');
    if (testTimerBadgeEl) {
      testTimerBadgeEl.classList.remove('is-urgent', 'animate-pulse', 'is-penalty');
    }

    document.getElementById('testQuestionsContainer').innerHTML = `
      <div class="text-center py-5">
        <div class="spinner-border text-teal mb-3" style="width: 2.5rem; height: 2.5rem;" role="status"></div>
        <p class="text-ink fw-semibold mb-1">${forceFresh ? 'Generating Fresh Topic-Aligned Questions...' : 'Curating Milestone Assessment...'}</p>
        <p class="text-muted small mb-0">10 verified topic questions &middot; 30-minute server clock</p>
      </div>
    `;
    document.getElementById('btnSubmitMilestoneTest').disabled = true;

    if (bsTestModal) bsTestModal.show();

    try {
      const res = await window.API.post(`/roadmaps/${currentRoadmap._id}/weeks/${weekNumber}/test/start`, { fresh: forceFresh }, { auth: true });

      if (!res.success || !res.data) {
        throw new Error(res.message || 'Could not initiate weekly milestone test.');
      }

      activeAttempt = res.data;
      testAnswersMap = {};
      if (Array.isArray(activeAttempt.questions)) {
        activeAttempt.questions.forEach((q) => {
          if (q.selectedIndex !== undefined && q.selectedIndex !== null && q.selectedIndex >= 0) {
            testAnswersMap[q.questionId] = q.selectedIndex;
          }
        });
      }

      if (res.data.resumed && resumedBanner) {
        resumedBanner.classList.remove('d-none');
      }
      if (btnResetHeader) {
        btnResetHeader.classList.remove('d-none');
        btnResetHeader.onclick = () => {
          if (confirm('Regenerate 10 completely fresh questions for this milestone? Your current answers will be reset.')) {
            openWeeklyTestModal(weekNumber, true);
          }
        };
      }
      const btnResumedReset = document.getElementById('btnResumedReset');
      if (btnResumedReset) {
        btnResumedReset.onclick = () => {
          openWeeklyTestModal(weekNumber, true);
        };
      }

      renderActiveQuestions(activeAttempt.questions);
      startServerCountdown(activeAttempt.deadline);
      document.getElementById('btnSubmitMilestoneTest').disabled = false;

      // Arm AntiCheatLock for strict milestone proctoring
      if (window.AntiCheatLock) {
        if (antiCheatLock) antiCheatLock.disarm();
        antiCheatLock = new window.AntiCheatLock({
          attemptId: activeAttempt.attemptId,
          roadmapId: currentRoadmap._id,
          weekNumber: weekNumber,
          violationEndpoint: '/roadmaps/test/violation',
          disqualifyEndpoint: '/roadmaps/test/disqualify',
          strikePenalties: [120, 180],
          onStrike: (strikeNumber, count) => {
            const countEl = document.getElementById('testStrikesCount');
            const badgeEl = document.getElementById('testStrikesBadge');
            if (countEl) countEl.textContent = count;
            if (badgeEl) {
              badgeEl.classList.remove('strikes-clean', 'strikes-warning', 'strikes-danger');
              if (count === 1) {
                badgeEl.classList.add('strikes-warning');
                badgeEl.innerHTML = `<i class="bi bi-exclamation-triangle-fill me-1"></i>Strikes: <strong id="testStrikesCount">1</strong>/3`;
              } else if (count >= 2) {
                badgeEl.classList.add('strikes-danger');
                badgeEl.innerHTML = `<i class="bi bi-shield-x me-1"></i>Strikes: <strong id="testStrikesCount">${count}</strong>/3`;
              }
            }
          },
          onDeductTime: (penaltySeconds) => {
            currentDeadlineMs -= penaltySeconds * 1000;
            const timerBadgeEl = document.getElementById('testTimerBadge');
            if (timerBadgeEl) {
              timerBadgeEl.classList.add('is-penalty');
              setTimeout(() => {
                timerBadgeEl.classList.remove('is-penalty');
              }, 1500);
            }
          },
          onLockout: (reason) => {
            if (timerCountdownInterval) clearInterval(timerCountdownInterval);
            const container = document.getElementById('testQuestionsContainer');
            if (container) {
              container.innerHTML = `
                <div class="alert alert-danger p-4 text-center my-4" style="border-radius: 12px;">
                  <div class="display-5 mb-2">🚫</div>
                  <h4 class="fw-bold text-danger mb-1">Session Terminated for Cheating</h4>
                  <p class="small text-muted mb-3">3 anti-cheating strikes recorded. Your questions have been wiped, score set to 0%, and a strict 24-hour retake lockout has been applied to Week ${weekNumber}.</p>
                  <button type="button" class="btn btn-outline-danger btn-sm px-4" data-bs-dismiss="modal" onclick="window.location.reload()">Return to Roadmap</button>
                </div>
              `;
            }
            renderTestResultView({
              score: 0,
              total: activeAttempt?.questions?.length || 10,
              percent: 0,
              passed: false,
              missedTopics: ['Session Disqualified for Proctoring Violations (3 Strikes)'],
              status: 'disqualified_cheating'
            });
            if (antiCheatLock) {
              antiCheatLock.disarm();
              antiCheatLock.exitFullscreen().catch(() => {});
            }
            loadRoadmap();
          }
        });
        antiCheatLock.arm();
        antiCheatLock.requestFullscreen().catch(() => {});
      }
    } catch (err) {
      if (antiCheatLock) antiCheatLock.disarm();
      showAlert(err.message || 'Failed to start weekly milestone test.', 'danger');
      if (bsTestModal) bsTestModal.hide();
      loadRoadmap();
    }
  };

  const openWeeklyTestStatus = async (weekNumber) => {
    if (!currentRoadmap?._id) return;
    try {
      const res = await window.API.get(`/roadmaps/${currentRoadmap._id}/weeks/${weekNumber}/test/status`, { auth: true });
      if (res.success && res.data?.attempt) {
        if (bsTestModal) bsTestModal.show();
        renderTestResultView(res.data.attempt);
      } else {
        showAlert('No previous test attempt found for this milestone.', 'info');
      }
    } catch (err) {
      showAlert(err.message || 'Could not load milestone test status.', 'danger');
    }
  };

  const renderActiveQuestions = (questions) => {
    const container = document.getElementById('testQuestionsContainer');
    if (!container) return;

    if (!questions || questions.length === 0) {
      container.innerHTML = '<div class="text-center text-muted py-4">No questions found for this milestone.</div>';
      return;
    }

    const alphabet = ['A', 'B', 'C', 'D', 'E', 'F'];

    container.innerHTML = questions
      .map((q, idx) => {
        const isAnswered = testAnswersMap[q.questionId] !== undefined && testAnswersMap[q.questionId] !== null;
        return `
          <div class="test-question-item ${isAnswered ? 'is-answered' : ''}" data-question-id="${escapeHtml(q.questionId)}">
            <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
              <div class="d-flex align-items-center gap-2">
                <span class="question-pill-index">Question ${idx + 1} of ${questions.length}</span>
                <span class="question-answered-badge ${isAnswered ? 'is-visible' : ''}">
                  <i class="bi bi-check-circle-fill me-1"></i>Answered
                </span>
              </div>
              ${q.topicTag ? `<span class="question-pill-topic"><i class="bi bi-tag-fill me-1"></i>${escapeHtml(q.topicTag)}</span>` : ''}
            </div>
            <h5 class="question-prompt-text mb-3">
              ${escapeHtml(q.question)}
            </h5>
            <div class="d-flex flex-column gap-2">
              ${q.options
                .map((opt, optIdx) => {
                  const isSelected = testAnswersMap[q.questionId] === optIdx;
                  const letter = alphabet[optIdx] || String(optIdx + 1);
                  return `
                    <label class="test-option-item ${isSelected ? 'selected' : ''}" for="q_${escapeHtml(q.questionId)}_opt_${optIdx}">
                      <input 
                        type="radio" 
                        id="q_${escapeHtml(q.questionId)}_opt_${optIdx}" 
                        name="q_${escapeHtml(q.questionId)}" 
                        value="${optIdx}" 
                        data-question-id="${escapeHtml(q.questionId)}"
                        data-option-index="${optIdx}"
                        class="test-radio-input"
                        ${isSelected ? 'checked' : ''}
                      />
                      <span class="option-letter-chip">${letter}</span>
                      <span class="option-text flex-grow-1">${escapeHtml(opt)}</span>
                      <span class="option-status-dot">
                        <i class="bi bi-check-lg"></i>
                      </span>
                    </label>
                  `;
                })
                .join('')}
            </div>
          </div>
        `;
      })
      .join('');

    updateAnsweredCounter(questions.length);

    // Attach selection listener on options
    container.querySelectorAll('.test-radio-input').forEach((input) => {
      input.addEventListener('change', async (e) => {
        const qId = e.target.getAttribute('data-question-id');
        const optIdx = parseInt(e.target.getAttribute('data-option-index'), 10);
        testAnswersMap[qId] = optIdx;

        // Card styling
        const questionCard = e.target.closest('.test-question-item');
        if (questionCard) {
          questionCard.classList.add('is-answered');
          const answeredBadge = questionCard.querySelector('.question-answered-badge');
          if (answeredBadge) answeredBadge.classList.add('is-visible');
          questionCard.querySelectorAll('.test-option-item').forEach((lbl) => lbl.classList.remove('selected'));
          const activeLabel = e.target.closest('.test-option-item');
          if (activeLabel) activeLabel.classList.add('selected');
        }

        updateAnsweredCounter(questions.length);

        // Server Progressive Auto-save
        const autosaveEl = document.getElementById('testAutosaveIndicator');
        if (autosaveEl) {
          autosaveEl.innerHTML = `<span class="milestone-autosave-chip"><i class="bi bi-arrow-repeat me-1 spinner-border spinner-border-sm" style="width: 8px; height: 8px;"></i> Auto-saving...</span>`;
        }

        try {
          await window.API.post('/roadmaps/test/save-answer', {
            attemptId: activeAttempt.attemptId,
            questionId: qId,
            selectedOption: optIdx
          }, { auth: true });

          if (autosaveEl) {
            autosaveEl.innerHTML = `<span class="milestone-autosave-chip"><i class="bi bi-cloud-check text-success me-1"></i> Auto-saved to server</span>`;
          }
        } catch (err) {
          if (autosaveEl) {
            autosaveEl.innerHTML = `<span class="milestone-autosave-chip"><i class="bi bi-cloud-check text-success me-1"></i> Auto-saved to server</span>`;
          }
        }
      });
    });
  };

  const updateAnsweredCounter = (totalCount) => {
    const countEl = document.getElementById('testAnsweredCount');
    const totalEl = document.getElementById('testTotalCount');
    const pctEl = document.getElementById('testProgressPercentBadge');
    const fillEl = document.getElementById('testProgressBarFill');
    const submitBtn = document.getElementById('btnSubmitMilestoneTest');

    const total = totalCount || activeAttempt?.questions?.length || 10;
    const answered = Object.keys(testAnswersMap).length;
    const pct = total > 0 ? Math.round((answered / total) * 100) : 0;

    if (countEl) countEl.textContent = answered;
    if (totalEl) totalEl.textContent = total;
    if (pctEl) {
      pctEl.textContent = `${pct}%`;
      if (pct === 100) {
        pctEl.className = 'milestone-progress-pill completed';
      } else {
        pctEl.className = 'milestone-progress-pill';
      }
    }
    if (fillEl) {
      fillEl.style.width = `${pct}%`;
      if (pct === 100) {
        fillEl.classList.add('bg-success');
      } else {
        fillEl.classList.remove('bg-success');
      }
    }
    if (submitBtn) {
      if (answered === total && !submitBtn.disabled) {
        submitBtn.classList.add('pulse-ready');
      } else {
        submitBtn.classList.remove('pulse-ready');
      }
    }
  };

  const startServerCountdown = (deadlineIso) => {
    if (timerCountdownInterval) clearInterval(timerCountdownInterval);

    const timerTextEl = document.getElementById('testTimerText');
    const timerBadgeEl = document.getElementById('testTimerBadge');
    currentDeadlineMs = new Date(deadlineIso).getTime();

    const updateTimer = () => {
      const remainingMs = currentDeadlineMs - Date.now();
      if (remainingMs <= 0) {
        if (timerCountdownInterval) clearInterval(timerCountdownInterval);
        if (timerTextEl) timerTextEl.textContent = '00:00';
        // Auto-submit on server deadline
        submitActiveTest(true);
        return;
      }

      const totalSeconds = Math.floor(remainingMs / 1000);
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

      if (timerTextEl) timerTextEl.textContent = formatted;

      if (timerBadgeEl) {
        if (minutes < 5) {
          timerBadgeEl.classList.add('is-urgent', 'animate-pulse');
        } else {
          timerBadgeEl.classList.remove('is-urgent', 'animate-pulse');
        }
      }
    };

    updateTimer();
    timerCountdownInterval = setInterval(updateTimer, 1000);
  };

  const submitActiveTest = async (isAutoSubmit = false) => {
    if (!activeAttempt?.attemptId) return;

    const totalQuestions = activeAttempt?.questions?.length || 10;
    const answeredCount = Object.keys(testAnswersMap).length;

    if (!isAutoSubmit && answeredCount < totalQuestions) {
      if (antiCheatLock) antiCheatLock.isExiting = true;
      const proceed = confirm(`You have answered ${answeredCount} of ${totalQuestions} questions. Are you sure you want to submit for grading?`);
      if (!proceed) {
        if (antiCheatLock) antiCheatLock.isExiting = false;
        return;
      }
    }

    if (timerCountdownInterval) clearInterval(timerCountdownInterval);
    if (antiCheatLock) {
      antiCheatLock.disarm();
      antiCheatLock.exitFullscreen().catch(() => {});
    }

    const submitBtn = document.getElementById('btnSubmitMilestoneTest');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status"></span> Grading...`;
    }

    // Build answers payload: [{ questionId, selectedOption }]
    const answersPayload = Object.entries(testAnswersMap).map(([questionId, selectedOption]) => ({
      questionId,
      selectedOption
    }));

    try {
      const res = await window.API.post('/roadmaps/test/submit', {
        attemptId: activeAttempt.attemptId,
        answers: answersPayload
      }, { auth: true });

      if (!res.success || !res.data) {
        throw new Error(res.message || 'Failed to grade milestone test.');
      }

      renderTestResultView(res.data);
    } catch (err) {
      showAlert(err.message || 'Error submitting milestone test.', 'danger');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<i class="bi bi-send-check me-1"></i> Submit & Grade`;
      }
    }
  };

  const renderTestResultView = (result) => {
    document.getElementById('testActiveView').classList.add('d-none');
    document.getElementById('testActiveButtons').classList.add('d-none');
    document.getElementById('testResultView').classList.remove('d-none');
    document.getElementById('testResultButtons').classList.remove('d-none');

    const { score, total, percent, passed, missedTopics, status } = result;

    document.getElementById('testResultScore').textContent = `${score} / ${total || 10}`;
    const percentEl = document.getElementById('testResultPercent');
    percentEl.textContent = `${percent}%`;

    const iconEl = document.getElementById('testResultIcon');
    const titleEl = document.getElementById('testResultTitle');
    const subtitleEl = document.getElementById('testResultSubtitle');
    const missedBox = document.getElementById('testMissedTopicsBox');
    const missedList = document.getElementById('testMissedTopicsList');
    const passedBox = document.getElementById('testPassedDetailsBox');
    const retakeBtn = document.getElementById('btnRetakeTest');

    if (status === 'disqualified_cheating') {
      percentEl.className = 'h3 fw-bold text-danger mb-0';
      iconEl.innerHTML = '<span style="font-size: 3.5rem;">🚫</span>';
      titleEl.textContent = 'Assessment Terminated: Disqualified (0%)';
      subtitleEl.textContent = 'Your attempt was terminated due to repeated anti-cheating strikes (3/3). A strict 24-hour server lockout is now active on this milestone.';
      passedBox.classList.add('d-none');
      missedBox.classList.add('d-none');
      retakeBtn.classList.add('d-none');
      loadRoadmap();
      return;
    }

    if (passed) {
      percentEl.className = 'h3 fw-bold text-success mb-0';
      iconEl.innerHTML = '<i class="bi bi-patch-check-fill text-success" style="font-size: 3.5rem;"></i>';
      titleEl.innerHTML = result.roadmapGraduated ? '<span class="text-warning">🎓</span> Official Career Route Graduated!' : 'Milestone Test Passed!';
      subtitleEl.innerHTML = result.roadmapGraduated
        ? 'Congratulations! You have passed all weekly milestones and graduated from this career track! Your verified credentials have been stamped to your profile.'
        : 'You exceeded the 70% threshold. Verified skill evidence has been stamped to your ledger and the next week is now unlocked.';
      passedBox.classList.remove('d-none');
      missedBox.classList.add('d-none');
      retakeBtn.classList.add('d-none');

      // Refresh roadmap data in background so unlocked week renders immediately
      loadRoadmap();
    } else {
      percentEl.className = 'h3 fw-bold text-danger mb-0';
      iconEl.innerHTML = '<i class="bi bi-x-circle-fill text-danger" style="font-size: 3.5rem;"></i>';
      titleEl.textContent = 'Milestone Incomplete (70% Required)';
      subtitleEl.textContent = 'A minimum score of 70% is required to clear this milestone. Review the missed topics below and retake with fresh questions.';
      passedBox.classList.add('d-none');
      retakeBtn.classList.remove('d-none');

      if (missedTopics && missedTopics.length > 0) {
        missedBox.classList.remove('d-none');
        missedList.innerHTML = missedTopics
          .map((t) => `<span class="badge bg-warning-subtle text-dark border border-warning px-2 py-1">${escapeHtml(t)}</span>`)
          .join('');
      } else {
        missedBox.classList.add('d-none');
      }
    }
  };

  // Wire Modal Buttons
  const btnSubmit = document.getElementById('btnSubmitMilestoneTest');
  if (btnSubmit) {
    btnSubmit.addEventListener('click', () => submitActiveTest(false));
  }

  const btnRetake = document.getElementById('btnRetakeTest');
  if (btnRetake) {
    btnRetake.addEventListener('click', () => {
      if (activeAttempt?.weekNumber) {
        openWeeklyTestModal(activeAttempt.weekNumber, true);
      }
    });
  }

  const btnCloseResult = document.getElementById('btnCloseResult');
  if (btnCloseResult) {
    btnCloseResult.addEventListener('click', () => {
      loadRoadmap();
    });
  }

  // Explicit Exit Test button click handler
  const btnCancelTest = document.getElementById('btnCancelTest');
  if (btnCancelTest) {
    btnCancelTest.addEventListener('click', () => {
      if (timerCountdownInterval) clearInterval(timerCountdownInterval);
      if (antiCheatLock) {
        antiCheatLock.disarm();
        antiCheatLock.exitFullscreen().catch(() => {});
      }
    });
  }

  if (weeklyTestModalEl) {
    // Disarm IMMEDIATELY as soon as closing starts to prevent fullscreen_exit violation
    weeklyTestModalEl.addEventListener('hide.bs.modal', () => {
      if (timerCountdownInterval) clearInterval(timerCountdownInterval);
      if (antiCheatLock) {
        antiCheatLock.disarm();
        antiCheatLock.exitFullscreen().catch(() => {});
      }
    });

    weeklyTestModalEl.addEventListener('hidden.bs.modal', () => {
      if (timerCountdownInterval) clearInterval(timerCountdownInterval);
      if (antiCheatLock) {
        antiCheatLock.disarm();
        antiCheatLock.exitFullscreen().catch(() => {});
      }
      loadRoadmap();
    });
  }

  // ── Render Decoupled 4-Rule Job Ready Card ──────────────────────
  const renderJobReadyCard = async (isCompleted) => {
    const jobReadyCard = document.getElementById('roadmapJobReadyCard');
    const jobReadyBadge = document.getElementById('jobReadyBadge');
    const readinessScoreEl = document.getElementById('jobReadyReadinessScore');
    const criteriaList = document.getElementById('jobReadyCriteriaList');
    const summaryText = document.getElementById('jobReadySummaryText');

    if (!jobReadyCard || !isCompleted) {
      if (jobReadyCard) jobReadyCard.classList.add('d-none');
      return;
    }

    try {
      const res = await window.API.get('/readiness/job-ready-check', { auth: true });
      if (!res.success || !res.data) return;

      const evalData = res.data;
      jobReadyCard.classList.remove('d-none');

      if (readinessScoreEl) {
        readinessScoreEl.textContent = `Readiness Score: ${evalData.readiness?.readinessScore || 0}%`;
      }

      if (evalData.isJobReady) {
        if (jobReadyBadge) {
          jobReadyBadge.className = 'font-mono small fw-bold text-success';
          jobReadyBadge.innerHTML = '<i class="bi bi-patch-check-fill me-1"></i>Job Ready Certified';
        }
        if (summaryText) {
          summaryText.innerHTML = '<strong class="text-success">Congratulations!</strong> You have passed all 4 industry benchmark criteria and qualify for job placement consideration.';
        }
      } else {
        if (jobReadyBadge) {
          jobReadyBadge.className = 'font-mono small fw-bold text-warning-emphasis';
          jobReadyBadge.innerHTML = '<i class="bi bi-clock-history me-1"></i>In Progress';
        }
        if (summaryText) {
          summaryText.textContent = 'To achieve official Job Ready status, satisfy all 4 criteria below:';
        }
      }

      if (criteriaList && evalData.criteriaStatus) {
        const c = evalData.criteriaStatus;
        const items = [
          {
            label: 'Readiness Score &ge; 70%',
            passed: c.score?.passed,
            detail: `Current: ${c.score?.actual || 0}% / 70% required`,
            icon: 'bi-speedometer2',
          },
          {
            label: '&ge; 4 Role-Specific Verified Skills',
            passed: c.skills?.passed,
            detail: `Verified: ${c.skills?.actual || 0} of 4 required`,
            icon: 'bi-patch-check-fill',
          },
          {
            label: 'Roadmap Milestone Mastery &ge; 80%',
            passed: c.roadmap?.passed,
            detail: `Completed: ${c.roadmap?.actual || 100}%`,
            icon: 'bi-map-fill',
          },
          {
            label: 'Zero Expired Required Skills',
            passed: c.expiration?.passed,
            detail: c.expiration?.passed ? 'All required skill verifications active' : 'Skills require refresh',
            icon: 'bi-calendar-check-fill',
          },
        ];

        criteriaList.innerHTML = items.map(item => `
          <li class="list-group-item d-flex align-items-center justify-content-between px-2 py-2 border-0 bg-transparent">
            <div class="d-flex align-items-center gap-2">
              <i class="bi ${item.passed ? 'bi-check-circle-fill text-success' : 'bi-x-circle-fill text-danger'} fs-6"></i>
              <div>
                <div class="fw-semibold text-ink">${item.label}</div>
                <div class="text-muted" style="font-size: 0.72rem;">${item.detail}</div>
              </div>
            </div>
            <span class="badge ${item.passed ? 'badge-leaf' : 'badge-warning'} font-mono" style="font-size: 0.68rem;">
              ${item.passed ? 'PASSED' : 'PENDING'}
            </span>
          </li>
        `).join('');
      }
    } catch (e) {
      console.warn('Could not load Job Ready evaluation:', e.message);
    }
  };

  // Wire Job Ready Collapsible Chevron icon state
  const collapseJobReadyEl = document.getElementById('roadmapJobReadyCollapse');
  const chevronJobReadyIcon = document.getElementById('jobReadyChevronIcon');
  if (collapseJobReadyEl && chevronJobReadyIcon) {
    collapseJobReadyEl.addEventListener('show.bs.collapse', () => {
      chevronJobReadyIcon.className = 'bi bi-chevron-up ms-1';
    });
    collapseJobReadyEl.addEventListener('hide.bs.collapse', () => {
      chevronJobReadyIcon.className = 'bi bi-chevron-down ms-1';
    });
  }

  // ── Wire Abandon Route Modal (Roadmap) ──────────────────────────
  const getAbandonRoadmapModal = () => {
    const el = document.getElementById('modalAbandonRouteRoadmap');
    if (!el) return null;
    if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
      return bootstrap.Modal.getOrCreateInstance(el);
    }
    return null;
  };

  const btnConfirmAbandonRoadmap = document.getElementById('btnConfirmAbandonRouteRoadmap');
  const abandonRoadmapTitle = document.getElementById('abandonRoadmapModalTitle');
  const abandonRoadmapError = document.getElementById('abandonRoadmapErrorAlert');

  const executeAbandonRoadmap = async () => {
    try {
      if (btnConfirmAbandonRoadmap) {
        btnConfirmAbandonRoadmap.disabled = true;
        btnConfirmAbandonRoadmap.textContent = 'Abandoning Route...';
      }
      if (abandonRoadmapError) abandonRoadmapError.classList.add('d-none');

      const targetId = currentRoadmap?._id || currentRoadmap?.id;
      const res = await window.API.post(
        '/roadmaps/current/abandon',
        { roadmapId: targetId },
        { auth: true }
      );
      if (res.success) {
        const modal = getAbandonRoadmapModal();
        if (modal) modal.hide();
        showAlert(res.message || 'Route abandoned. Your verified skills and quiz attempts have been saved. Redirecting...', 'info');
        setTimeout(() => {
          window.location.href = 'recommendations.html';
        }, 600);
      } else {
        if (abandonRoadmapError) {
          abandonRoadmapError.textContent = res.message || 'Failed to abandon route.';
          abandonRoadmapError.classList.remove('d-none');
        } else {
          showAlert(res.message || 'Failed to abandon route.', 'warning');
        }
      }
    } catch (err) {
      if (abandonRoadmapError) {
        abandonRoadmapError.textContent = err.message || 'Failed to abandon route.';
        abandonRoadmapError.classList.remove('d-none');
      } else {
        showAlert(err.message || 'Failed to abandon active route.', 'danger');
      }
    } finally {
      if (btnConfirmAbandonRoadmap) {
        btnConfirmAbandonRoadmap.disabled = false;
        btnConfirmAbandonRoadmap.innerHTML = '<i class="bi bi-check-circle me-1"></i> Confirm & Abandon Route';
      }
    }
  };

  if (btnAbandon) {
    btnAbandon.addEventListener('click', () => {
      if (abandonRoadmapError) abandonRoadmapError.classList.add('d-none');
      const trackTitle = currentRoadmap?.careerSnapshot?.title || 'Current Track';
      if (abandonRoadmapTitle) {
        abandonRoadmapTitle.textContent = trackTitle;
      }
      const modal = getAbandonRoadmapModal();
      if (modal) {
        modal.show();
      } else {
        const confirmed = confirm(
          `Are you sure you want to abandon the "${trackTitle}" career route?\n\nAll verified skills, quiz attempts, and test scores remain permanently saved on your profile.`
        );
        if (confirmed) {
          executeAbandonRoadmap();
        }
      }
    });
  }

  if (btnConfirmAbandonRoadmap) {
    btnConfirmAbandonRoadmap.addEventListener('click', executeAbandonRoadmap);
  }

  // Wire Streak Nudge Email Test Button
  const btnTestStreakNudge = document.getElementById('btnTestStreakNudge');
  if (btnTestStreakNudge) {
    btnTestStreakNudge.addEventListener('click', async () => {
      try {
        btnTestStreakNudge.disabled = true;
        btnTestStreakNudge.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span> Dispatching...';

        const res = await window.API.post('/roadmaps/nudge/test', {}, { auth: true });
        if (res.success) {
          showAlert(res.message || '🔥 Streak alert email sent to your inbox!', 'success');
        } else {
          showAlert(res.message || 'Unable to dispatch streak nudge email.', 'warning');
        }
      } catch (err) {
        showAlert(err.message || 'Failed to dispatch streak nudge email.', 'danger');
      } finally {
        btnTestStreakNudge.disabled = false;
        btnTestStreakNudge.innerHTML = '<i class="bi bi-bell-fill me-1"></i> Streak Alert Email';
      }
    });
  }

  // Wire WhatsApp Weekly Notes PDF Dispatch Button
  const btnSendWhatsAppNotes = document.getElementById('btnSendWhatsAppNotes');
  if (btnSendWhatsAppNotes) {
    btnSendWhatsAppNotes.addEventListener('click', async () => {
      try {
        const user = window.Auth?.getCurrentUser();
        const activeWeek = currentRoadmap?.currentWeek || 1;
        let phone = user?.phone || '';

        if (!phone) {
          phone = prompt('Enter your WhatsApp phone number with country code (e.g. +91 9876543210):');
          if (!phone) return;
        }

        btnSendWhatsAppNotes.disabled = true;
        btnSendWhatsAppNotes.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span> Sending to WhatsApp...';

        const res = await window.API.post('/whatsapp/send-roadmap-pdf', {
          weekNumber: activeWeek,
          phone
        }, { auth: true });

        if (res.success) {
          showAlert(`📱 ${res.message || 'Weekly notes PDF sent directly to your WhatsApp!'}`, 'success');
        } else {
          showAlert(res.message || 'Could not dispatch WhatsApp notes.', 'warning');
        }
      } catch (err) {
        showAlert(err.message || 'Failed to dispatch WhatsApp notes.', 'danger');
      } finally {
        btnSendWhatsAppNotes.disabled = false;
        btnSendWhatsAppNotes.innerHTML = '<i class="bi bi-whatsapp me-1"></i> Get Week Notes on WhatsApp';
      }
    });
  }

  // Wire Direct PDF Cheatsheet Download Button
  const btnDownloadNotesPdf = document.getElementById('btnDownloadNotesPdf');
  if (btnDownloadNotesPdf) {
    btnDownloadNotesPdf.addEventListener('click', async () => {
      try {
        const activeWeek = currentRoadmap?.currentWeek || 1;
        btnDownloadNotesPdf.disabled = true;
        btnDownloadNotesPdf.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span> Compiling PDF...';

        const token = window.Auth?.getToken();
        const baseUrl = window.CONFIG?.API_BASE_URL || 'http://localhost:5000/api';
        const res = await fetch(`${baseUrl}/whatsapp/send-roadmap-pdf?download=true&week=${activeWeek}`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ weekNumber: activeWeek, downloadOnly: true })
        });

        if (!res.ok) {
          throw new Error(`Failed to compile PDF (HTTP ${res.status})`);
        }

        const blob = await res.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `Disheera_Week_${activeWeek}_Study_Notes.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(downloadUrl);
        showAlert('📄 Week study notes PDF downloaded successfully!', 'success');
      } catch (err) {
        showAlert(err.message || 'Could not download notes PDF.', 'danger');
      } finally {
        btnDownloadNotesPdf.disabled = false;
        btnDownloadNotesPdf.innerHTML = '<i class="bi bi-file-earmark-pdf-fill text-danger me-1"></i> Download Week Notes PDF';
      }
    });
  }

  // Safe string escaper
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Notch Navbar Scroll Elevation
  const notchNav = document.querySelector('.cp-navbar-notch');
  if (notchNav) {
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollY > 30) {
          notchNav.classList.add('scrolled');
        } else {
          notchNav.classList.remove('scrolled');
        }
      },
      { passive: true }
    );
  }
  // ============================================================
  // DEVELOPER ROADMAP EXPLORER (nilbuild/developer-roadmap standards)
  // ============================================================
  let currentExplorerSlug = 'frontend';
  let allExplorerTracks = [];
  let currentExplorerData = null;
  let activeTypeFilter = 'all';
  let searchQuery = '';

  const personalViewEl = document.getElementById('personalRoadmapView');
  const explorerViewEl = document.getElementById('developerExplorerView');
  const itclViewEl = document.getElementById('itclRoadmapView');
  const btnViewPersonal = document.getElementById('btnViewPersonalRoadmap');
  const btnViewExplorer = document.getElementById('btnViewDeveloperExplorer');
  const btnViewItcl = document.getElementById('btnViewItclRoadmap');
  const btnExploreEmpty = document.getElementById('btnExploreRoadmapsEmpty');

  let itclTabLang = 'en';
  const loadItclRoadmapTab = async () => {
    const container = document.getElementById('itclRoadmapContent');
    if (!container) return;
    container.innerHTML = `<div class="card p-5 text-center border border-whisper bg-white rounded-xl"><div class="spinner-border spinner-border-sm text-primary mx-auto mb-2"></div><div class="small text-secondary">Loading your ITCL coding-basics roadmap...</div></div>`;
    try {
      const res = await window.API.get(`/itcl/status?lang=${itclTabLang}`, { auth: true });
      const d = res?.data;
      if (!res?.success || !d) {
        container.innerHTML = `<div class="alert alert-warning">Unable to load ITCL roadmap.</div>`;
        return;
      }
      const formatInlineCode = (raw) =>
        escapeHtml(raw).replace(/`([^`]+)`/g, '<code class="px-1 rounded" style="background:#F1F5F9;color:#0F172A;font-size:0.88em;">$1</code>');

      const chosenObj = (d.languages || []).find((l) => l.id === d.itclLanguage) || null;
      const langTitle = chosenObj ? `${chosenObj.name} Fundamentals` : 'Coding Basics';
      const totalWeeklyHours = (d.weeks || []).reduce((sum, w) => sum + Number(w.estimatedHours || 10), 0);
      const completedCount = (d.weeks || []).filter((w) => w.completed).length;
      const headerHtml = `
        <div class="card p-4 mb-4 border bg-white shadow-sm rounded-xl" style="border-color:#E2E8F0;">
          <div class="d-flex justify-content-between align-items-start flex-wrap gap-3">
            <div>
              <div class="d-flex flex-wrap align-items-center gap-2 mb-1 small font-mono">
                <span class="fw-bold text-primary text-uppercase" style="font-size:0.72rem;letter-spacing:0.04em;">
                  Foundation Track &middot; 4 Weeks
                </span>
                <span class="text-secondary">&middot; ${totalWeeklyHours}h total &middot; ${completedCount}/4 modules done &middot; 40.0 marks</span>
              </div>
              <h2 class="h3 fw-bold text-on-background mb-1">ITCL: ${escapeHtml(langTitle)}</h2>
              <p class="text-secondary small mb-0">Rigorous CS foundations isolated from your main career tracks: lectures, formal labs, loop-invariant &amp; complexity problem sets, grading rubrics, and viva checkpoints.</p>
            </div>
            <div class="d-flex flex-wrap gap-2 align-items-center">
              <div class="btn-group btn-group-sm" role="group" aria-label="ITCL Video Language">
                <button type="button" class="btn ${itclTabLang === 'en' ? 'btn-primary' : 'btn-outline-secondary'}" data-rtab-vlang="en">English</button>
                <button type="button" class="btn ${itclTabLang === 'hi' ? 'btn-primary' : 'btn-outline-secondary'}" data-rtab-vlang="hi">Hindi</button>
              </div>
              <a href="recommendations.html" class="btn btn-sm btn-outline-primary"><i class="bi bi-arrow-repeat me-1"></i>Change Language</a>
            </div>
          </div>
          ${!d.itclLanguage ? `<div class="alert alert-info mt-3 mb-0 small">You haven't picked a coding language yet. Choose <strong>${escapeHtml((d.languages || []).map((l) => l.name).join(', '))}</strong> below to start your 4-week ITCL roadmap:
            <div class="d-flex flex-wrap gap-2 mt-2">${(d.languages || []).map((l) => `<button type="button" class="btn btn-sm btn-primary" data-rtab-enroll="${escapeHtml(l.id)}">Start ${escapeHtml(l.name)}</button>`).join('')}</div>
          </div>` : ''}
        </div>`;

      const weeksHtml = (d.weeks || []).map((wk) => {
        const lessons = (wk.lessons || []).map((l) => {
          const docLink = l.docRef?.url
            ? `<a href="${escapeHtml(l.docRef.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-light border" style="font-size:0.76rem;border-color:#CBD5E1;color:#334155;"><i class="bi bi-book me-1"></i>${escapeHtml(l.docRef.source || 'Docs')}</a>`
            : '';
          const vid = l.comingSoon || !l.videos?.length
            ? `<span class="small text-secondary" style="font-size:0.78rem;"><i class="bi bi-clock me-1"></i>Video coming soon</span>`
            : `<a href="${escapeHtml(l.videos[0].watchUrl || `https://www.youtube.com/watch?v=${l.videos[0].videoId}`)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary"><i class="bi bi-play-fill me-1"></i>Watch Lesson</a>`;
          const deliverableHtml = l.deliverable
            ? `<div class="small mt-2 px-2 py-1 rounded" style="background:#F8FAFC;border:1px solid #E2E8F0;color:#334155;"><i class="bi bi-check2-square text-primary me-1"></i><strong>Deliverable:</strong> ${formatInlineCode(l.deliverable)}</div>`
            : '';
          return `
            <div class="p-3 rounded-3 border bg-white" style="border-color:#E2E8F0;overflow:hidden;">
              <div class="d-flex flex-column flex-md-row justify-content-between align-items-start gap-3">
                <div class="flex-grow-1 w-100" style="min-width:0;">
                  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                    <div class="fw-semibold text-on-background" style="word-break:break-word;">${l.order}. ${escapeHtml(l.title)}</div>
                    <span class="small font-mono text-secondary flex-shrink-0"><i class="bi bi-clock me-1"></i>${Number(l.estimatedHours || 3)}h</span>
                  </div>
                  ${l.needsReview ? '<div class="small fw-semibold text-warning-emphasis mb-1">Recommended review</div>' : ''}
                  <div class="small text-secondary">${formatInlineCode(l.description)}</div>
                  ${deliverableHtml}
                </div>
                <div class="d-flex flex-wrap align-items-center gap-2 flex-md-shrink-0">${docLink}${vid}</div>
              </div>
            </div>`;
        }).join('');

        const ps = wk.assignment;
        const assignmentHtml = ps ? `
          <div class="mt-3 p-3 rounded-3 border" style="background:#F8FAFC;border-color:#CBD5E1;">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
              <div class="fw-bold text-on-background d-flex align-items-center flex-wrap gap-2">
                <i class="bi bi-file-earmark-text text-primary"></i>
                <span>${escapeHtml(ps.title)}</span>
              </div>
              <span class="small font-mono fw-semibold text-primary">${escapeHtml(ps.code || 'PS')} &middot; ${Number(ps.marks || 10).toFixed(1)} Marks</span>
            </div>
            <div class="row g-2 small">
              <div class="col-md-6">
                <div class="p-2 h-100 rounded border bg-white" style="border-color:#E2E8F0;color:#334155;">
                  <div class="fw-semibold text-primary mb-1">Part A &middot; Theory &amp; Proof</div>
                  <div>${formatInlineCode(ps.partA)}</div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="p-2 h-100 rounded border bg-white" style="border-color:#E2E8F0;color:#334155;">
                  <div class="fw-semibold text-success mb-1">Part B &middot; Implementation Lab</div>
                  <div>${formatInlineCode(ps.partB)}</div>
                </div>
              </div>
            </div>
            <details class="mt-2 small">
              <summary class="fw-semibold text-primary" style="cursor:pointer;">View Grading Rubric &amp; Professor Viva Checkpoint</summary>
              <div class="mt-2 p-2 rounded border bg-white" style="border-color:#E2E8F0;">
                <div class="fw-semibold text-on-background mb-1">Grading Rubric (10.0 Marks)</div>
                <ul class="mb-2 ps-3 text-secondary">
                  ${(ps.rubric || []).map((r) => `<li>${formatInlineCode(r)}</li>`).join('')}
                </ul>
                <div class="p-2 rounded" style="background:#FFFBEB;border:1px solid #FDE68A;color:#78350F;">
                  <i class="bi bi-chat-left-quote-fill me-1"></i><strong>Viva Checkpoint:</strong> ${formatInlineCode(ps.vivaPrompt || '')}
                </div>
              </div>
            </details>
          </div>` : '';

        return `
          <div class="card border bg-white shadow-sm mb-3 rounded-xl" style="border-color:#E2E8F0;">
            <div class="card-body p-4">
              <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                <div>
                  <div class="small fw-semibold text-primary text-uppercase font-mono" style="font-size:0.72rem;letter-spacing:0.04em;">
                    ${escapeHtml(wk.moduleTag || `Module ${wk.weekNumber}`)} &middot; ${Number(wk.estimatedHours || 10)}h
                  </div>
                  <h3 class="h6 fw-bold text-on-background mb-1">Week ${wk.weekNumber}: ${escapeHtml(wk.title)}</h3>
                  <div class="small text-secondary">${escapeHtml(wk.learningObjective || wk.focus)}</div>
                </div>
                ${wk.completed
                  ? `<span class="badge bg-success-subtle text-success border border-success-subtle px-2 py-1"><i class="bi bi-check-circle-fill me-1"></i>Completed</span>`
                  : `<button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" data-rtab-complete="${wk.weekNumber}">Mark Week ${wk.weekNumber} Complete</button>`}
              </div>
              <div class="d-flex flex-column gap-2">${lessons}</div>
              ${assignmentHtml}
            </div>
          </div>`;
      }).join('');

      container.innerHTML = headerHtml + weeksHtml;

      container.querySelectorAll('[data-rtab-vlang]').forEach((b) => {
        b.addEventListener('click', () => {
          itclTabLang = b.getAttribute('data-rtab-vlang') === 'hi' ? 'hi' : 'en';
          loadItclRoadmapTab();
        });
      });
      container.querySelectorAll('[data-rtab-complete]').forEach((b) => {
        b.addEventListener('click', async () => {
          b.disabled = true;
          await window.API.post('/itcl/complete-week', { weekNumber: Number(b.getAttribute('data-rtab-complete')) }, { auth: true });
          loadItclRoadmapTab();
        });
      });
      container.querySelectorAll('[data-rtab-enroll]').forEach((b) => {
        b.addEventListener('click', async () => {
          b.disabled = true;
          await window.API.post('/itcl/enroll', { language: b.getAttribute('data-rtab-enroll'), videoLanguage: itclTabLang }, { auth: true });
          loadItclRoadmapTab();
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message || 'Failed to load ITCL roadmap.')}</div>`;
    }
  };

  const setActiveModeBtn = (activeBtn) => {
    [btnViewPersonal, btnViewExplorer, btnViewItcl].forEach((btn) => {
      if (!btn) return;
      const isAct = btn === activeBtn;
      btn.classList.toggle('active', isAct);
      btn.classList.toggle('text-white', isAct);
      btn.classList.toggle('text-secondary', !isAct);
    });
  };

  const switchRoadmapView = (targetView) => {
    if (targetView === 'itcl') {
      if (personalViewEl) personalViewEl.classList.add('d-none');
      if (explorerViewEl) explorerViewEl.classList.add('d-none');
      if (itclViewEl) itclViewEl.classList.remove('d-none');
      setActiveModeBtn(btnViewItcl);
      if (emptyState) emptyState.classList.add('d-none');
      if (content) content.classList.remove('d-none');
      loadItclRoadmapTab();
    } else if (targetView === 'explorer') {
      if (personalViewEl) personalViewEl.classList.add('d-none');
      if (itclViewEl) itclViewEl.classList.add('d-none');
      if (explorerViewEl) explorerViewEl.classList.remove('d-none');
      setActiveModeBtn(btnViewExplorer);
      if (emptyState) emptyState.classList.add('d-none');
      if (content) content.classList.remove('d-none');

      // Initialize tracks if not yet loaded
      if (allExplorerTracks.length === 0) {
        loadDeveloperExplorer();
      }
    } else {
      if (explorerViewEl) explorerViewEl.classList.add('d-none');
      if (itclViewEl) itclViewEl.classList.add('d-none');
      if (personalViewEl) personalViewEl.classList.remove('d-none');
      setActiveModeBtn(btnViewPersonal);
      if (!currentRoadmap && emptyState) {
        emptyState.classList.remove('d-none');
        if (content) content.classList.add('d-none');
      }
    }
  };
  window.switchToItclTab = () => switchRoadmapView('itcl');

  if (btnViewPersonal) {
    btnViewPersonal.addEventListener('click', () => switchRoadmapView('personal'));
  }
  if (btnViewExplorer) {
    btnViewExplorer.addEventListener('click', () => switchRoadmapView('explorer'));
  }
  if (btnViewItcl) {
    btnViewItcl.addEventListener('click', () => switchRoadmapView('itcl'));
  }
  if (btnExploreEmpty) {
    btnExploreEmpty.addEventListener('click', () => switchRoadmapView('explorer'));
  }

  // Fetch all tracks and populate track selector
  const loadDeveloperExplorer = async () => {
    try {
      const res = window.API?.fetch
        ? await window.API.fetch('/roadmaps/developer-explorer/tracks')
        : await fetch(`${window.CONFIG?.getApiBase?.('/roadmaps/developer-explorer/tracks', 'GET') || window.CONFIG?.API_BASE_URL || 'http://localhost:5000/api'}/roadmaps/developer-explorer/tracks`);
      const json = await res.json();

      if (!json.success || !Array.isArray(json.data)) {
        return;
      }

      allExplorerTracks = json.data;
      const trackCountBadge = document.getElementById('devExplorerTrackCountBadge');
      if (trackCountBadge) {
        trackCountBadge.textContent = `${allExplorerTracks.length} Industry Tracks`;
      }

      const trackSelector = document.getElementById('devRoadmapTrackSelector');
      if (trackSelector) {
        trackSelector.innerHTML = allExplorerTracks.map((t) => {
          const isActive = t.slug === currentExplorerSlug;
          return `
            <button type="button" class="dev-track-pill ${isActive ? 'active' : ''}" data-slug="${escapeHtml(t.slug)}">
              <i class="bi ${escapeHtml(t.icon || 'bi-diagram-3')}" style="color: ${isActive ? '#FFFFFF' : escapeHtml(t.color || '#2563EB')};"></i>
              <span>${escapeHtml(t.title)}</span>
              <span class="badge ${isActive ? 'bg-white text-primary' : 'bg-light text-muted border'} font-mono ms-1" style="font-size: 0.68rem;">
                ${t.totalNodes || 0}
              </span>
            </button>
          `;
        }).join('');

        trackSelector.querySelectorAll('.dev-track-pill').forEach((pill) => {
          pill.addEventListener('click', () => {
            const slug = pill.dataset.slug;
            if (slug && slug !== currentExplorerSlug) {
              selectExplorerTrack(slug);
            }
          });
        });
      }

      // Check if URL has a specific track requested
      const urlParams = new URLSearchParams(window.location.search);
      const requestedTrack = urlParams.get('track');
      const targetSlug = (requestedTrack && allExplorerTracks.some(t => t.slug === requestedTrack))
        ? requestedTrack
        : currentExplorerSlug;

      await selectExplorerTrack(targetSlug);
    } catch (err) {
      console.error('Failed to load developer explorer tracks:', err);
    }
  };

  const selectExplorerTrack = async (slug) => {
    currentExplorerSlug = slug;

    // Update active pill styling
    const trackSelector = document.getElementById('devRoadmapTrackSelector');
    if (trackSelector) {
      trackSelector.querySelectorAll('.dev-track-pill').forEach((pill) => {
        const isActive = pill.dataset.slug === slug;
        pill.classList.toggle('active', isActive);
        const icon = pill.querySelector('i');
        if (icon) {
          const matchTrack = allExplorerTracks.find(t => t.slug === pill.dataset.slug);
          icon.style.color = isActive ? '#FFFFFF' : (matchTrack?.color || '#2563EB');
        }
      });
    }

    // Fetch track data
    try {
      const ep = `/roadmaps/developer-explorer/${encodeURIComponent(slug)}`;
      const res = window.API?.fetch
        ? await window.API.fetch(ep)
        : await fetch(`${window.CONFIG?.getApiBase?.(ep, 'GET') || window.CONFIG?.API_BASE_URL || 'http://localhost:5000/api'}${ep}`);
      const json = await res.json();

      if (!json.success || !json.data) return;

      currentExplorerData = json.data;

      // Update header stat card
      const activeTitleEl = document.getElementById('devExplorerActiveTrackTitle');
      const activeStatsEl = document.getElementById('devExplorerTrackStats');
      const activeIconEl = document.getElementById('devExplorerActiveTrackIcon');

      if (activeTitleEl) activeTitleEl.textContent = currentExplorerData.title;
      if (activeStatsEl) {
        let nodeCount = 0;
        (currentExplorerData.stages || []).forEach(s => nodeCount += (s.nodes || []).length);
        activeStatsEl.textContent = `${currentExplorerData.stages?.length || 0} Sequential Stages · ${nodeCount} Topics`;
      }
      if (activeIconEl && currentExplorerData.icon) {
        activeIconEl.className = `bi ${currentExplorerData.icon} text-primary`;
      }

      renderExplorerStages();
    } catch (err) {
      console.error('Failed to fetch track data:', err);
    }
  };

  const renderExplorerStages = () => {
    const canvas = document.getElementById('devRoadmapStagesCanvas');
    const showingCountEl = document.getElementById('devRoadmapShowingCount');
    if (!canvas || !currentExplorerData) return;

    const stages = currentExplorerData.stages || [];
    let totalShownNodes = 0;
    let totalTrackNodes = 0;

    const q = (searchQuery || '').toLowerCase().trim();

    const stagesHtml = stages.map((stage, sIdx) => {
      const isLastStage = sIdx === stages.length - 1;
      const allNodesInStage = stage.nodes || [];
      totalTrackNodes += allNodesInStage.length;

      // Filter nodes
      const filteredNodes = allNodesInStage.filter((node) => {
        // Status filter
        if (activeTypeFilter !== 'all' && node.type !== activeTypeFilter) {
          return false;
        }
        // Search query
        if (q) {
          const inTitle = (node.title || '').toLowerCase().includes(q);
          const inDesc = (node.shortExplanation || '').toLowerCase().includes(q);
          const inTopics = (node.keyTopics || []).some(t => t.toLowerCase().includes(q));
          const inSkills = (node.relatedSkills || []).some(s => s.toLowerCase().includes(q));
          if (!inTitle && !inDesc && !inTopics && !inSkills) {
            return false;
          }
        }
        return true;
      });

      totalShownNodes += filteredNodes.length;

      if (filteredNodes.length === 0 && (q || activeTypeFilter !== 'all')) {
        return ''; // Don't show empty stages when filtering
      }

      const nodesCardsHtml = filteredNodes.map((node) => {
        const typeBadgeClass =
          node.type === 'core'
            ? 'text-primary'
            : node.type === 'recommended'
            ? 'text-success'
            : 'text-info';

        const keyTags = (node.keyTopics || []).slice(0, 3).map(
          t => `<span class="dev-node-tag-pill">${escapeHtml(t)}</span>`
        ).join(' ');

        return `
          <div class="dev-node-card ${escapeHtml(node.type)}" data-node-id="${escapeHtml(node.id)}">
            <div>
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span class="badge ${typeBadgeClass} font-mono" style="font-size: 0.68rem; font-weight: 700;">
                  ${escapeHtml(node.status || node.type)}
                </span>
                <i class="bi bi-box-arrow-up-right text-muted small"></i>
              </div>
              <h5 class="dev-node-title">
                <span>${escapeHtml(node.title)}</span>
              </h5>
              <p class="dev-node-desc">${escapeHtml(node.shortExplanation || '')}</p>
            </div>
            <div>
              <div class="d-flex align-items-center gap-1 flex-wrap mb-2">
                ${keyTags}
              </div>
              <div class="dev-node-action">
                <span>View Topic Guide & Resources</span>
                <i class="bi bi-arrow-right"></i>
              </div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="dev-stage-wrapper">
          <div class="dev-stage-card">
            <div class="d-flex align-items-start gap-3 flex-wrap">
              <div class="dev-stage-badge">
                ${stage.stageNumber}
              </div>
              <div class="flex-grow-1">
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
                  <h4 class="h5 fw-bold text-ink mb-1">
                    Stage ${stage.stageNumber}: ${escapeHtml(stage.title)}
                  </h4>
                  <span class="badge bg-light text-muted border font-mono small">
                    ${filteredNodes.length} ${filteredNodes.length === 1 ? 'Topic' : 'Topics'}
                  </span>
                </div>
                <p class="text-secondary small mb-0">${escapeHtml(stage.description || '')}</p>
              </div>
            </div>

            <div class="dev-nodes-grid">
              ${nodesCardsHtml}
            </div>
          </div>
          ${!isLastStage ? '<div class="dev-stage-connector"></div>' : ''}
        </div>
      `;
    }).filter(Boolean).join('');

    if (stagesHtml.trim() === '') {
      canvas.innerHTML = `
        <div class="card p-5 text-center bg-white border border-line rounded-3">
          <i class="bi bi-search text-muted display-4 mb-2"></i>
          <h5 class="h6 fw-bold text-ink mb-1">No topics match your filter or search</h5>
          <p class="text-secondary small mb-3">Try clearing your search query or switching to "All" topics.</p>
          <div>
            <button type="button" class="btn btn-sm cp-btn-outline" id="btnResetDevRoadmapFilter">
              Reset Search & Filters
            </button>
          </div>
        </div>
      `;
      const btnReset = document.getElementById('btnResetDevRoadmapFilter');
      if (btnReset) {
        btnReset.addEventListener('click', () => {
          searchQuery = '';
          activeTypeFilter = 'all';
          const input = document.getElementById('devRoadmapSearchInput');
          if (input) input.value = '';
          const typeButtons = document.querySelectorAll('#devRoadmapTypeFilters button');
          typeButtons.forEach(b => b.classList.toggle('active', b.dataset.typeFilter === 'all'));
          renderExplorerStages();
        });
      }
    } else {
      canvas.innerHTML = stagesHtml;

      // Attach click listeners to all node cards
      canvas.querySelectorAll('.dev-node-card').forEach((card) => {
        card.addEventListener('click', () => {
          const nodeId = card.dataset.nodeId;
          if (nodeId) {
            openTopicGuideModal(nodeId);
          }
        });
      });
    }

    if (showingCountEl) {
      showingCountEl.textContent = `Showing ${totalShownNodes} of ${totalTrackNodes} topics`;
    }
  };

  // Open Topic Guide Modal
  const openTopicGuideModal = async (nodeId) => {
    try {
      const ep = `/roadmaps/developer-explorer/topic/${encodeURIComponent(nodeId)}`;
      const res = window.API?.fetch
        ? await window.API.fetch(ep)
        : await fetch(`${window.CONFIG?.getApiBase?.(ep, 'GET') || window.CONFIG?.API_BASE_URL || 'http://localhost:5000/api'}${ep}`);
      const json = await res.json();

      if (!json.success || !json.data) return;

      const { node, track, stage } = json.data;

      const titleEl = document.getElementById('devRoadmapTopicModalLabel');
      const trackBadge = document.getElementById('topicModalTrackBadge');
      const stageBadge = document.getElementById('topicModalStageBadge');
      const typeBadge = document.getElementById('topicModalTypeBadge');
      const shortDescEl = document.getElementById('topicModalShortDesc');
      const explanationEl = document.getElementById('topicModalExplanation');
      const keyConceptsEl = document.getElementById('topicModalKeyConcepts');
      const resourcesListEl = document.getElementById('topicModalResourcesList');
      const skillsListEl = document.getElementById('topicModalSkillsList');
      const iconEl = document.getElementById('topicModalIcon');

      if (titleEl) titleEl.textContent = node.title;
      if (trackBadge) trackBadge.textContent = track?.title || 'Developer Roadmap';
      if (stageBadge) stageBadge.textContent = `Stage ${stage?.stageNumber || 1}`;
      if (typeBadge) {
        typeBadge.textContent = node.status || node.type;
        typeBadge.className = `font-mono small fw-bold text-uppercase ${
          node.type === 'core'
            ? 'text-primary'
            : node.type === 'recommended'
            ? 'text-success'
            : 'text-info'
        }`;
      }
      if (shortDescEl) shortDescEl.textContent = node.shortExplanation || '';
      if (explanationEl) {
        explanationEl.textContent = `${node.shortExplanation || ''} Mastering this topic forms a cornerstone competency aligned with official roadmap.sh developer standards.`;
      }
      if (iconEl && track?.icon) {
        iconEl.className = `bi ${track.icon}`;
      }

      // Populate key concepts
      if (keyConceptsEl) {
        keyConceptsEl.innerHTML = (node.keyTopics || []).map((c) => `
          <div class="col-sm-6">
            <div class="concept-check-item">
              <i class="bi bi-check-circle-fill text-success"></i>
              <span>${escapeHtml(c)}</span>
            </div>
          </div>
        `).join('');
      }

      // Populate resources
      if (resourcesListEl) {
        const resources = [];
        if (node.documentationUrl) {
          resources.push(`
            <a href="${escapeHtml(node.documentationUrl)}" target="_blank" rel="noopener noreferrer" class="resource-link-btn">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-journal-code text-primary fs-5"></i>
                <div>
                  <div class="fw-semibold text-ink">Official Documentation & Reference</div>
                  <div class="text-muted small" style="font-size: 0.75rem;">Verified technical guide & API reference</div>
                </div>
              </div>
              <i class="bi bi-box-arrow-up-right text-muted"></i>
            </a>
          `);
        }
        if (node.videoUrl) {
          resources.push(`
            <a href="${escapeHtml(node.videoUrl)}" target="_blank" rel="noopener noreferrer" class="resource-link-btn">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-youtube text-danger fs-5"></i>
                <div>
                  <div class="fw-semibold text-ink">Video Masterclass & Tutorial</div>
                  <div class="text-muted small" style="font-size: 0.75rem;">Full walkthrough video on YouTube</div>
                </div>
              </div>
              <i class="bi bi-play-circle-fill text-danger"></i>
            </a>
          `);
        }
        if (node.cheatsheetUrl) {
          resources.push(`
            <a href="${escapeHtml(node.cheatsheetUrl)}" target="_blank" rel="noopener noreferrer" class="resource-link-btn">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-file-earmark-text text-teal fs-5"></i>
                <div>
                  <div class="fw-semibold text-ink">Developer Cheatsheet & Roadmap Guide</div>
                  <div class="text-muted small" style="font-size: 0.75rem;">Visual syntax guide & quick-lookup reference</div>
                </div>
              </div>
              <i class="bi bi-box-arrow-up-right text-muted"></i>
            </a>
          `);
        }
        resourcesListEl.innerHTML = resources.join('');
      }

      // Populate skills
      if (skillsListEl) {
        skillsListEl.innerHTML = (node.relatedSkills || []).map((s) => `
          <span class="badge bg-light text-secondary border font-mono">
            #${escapeHtml(s)}
          </span>
        `).join('');
      }

      // Add to focus handler
      const btnFocus = document.getElementById('btnTopicModalAddToFocus');
      if (btnFocus) {
        btnFocus.onclick = () => {
          showAlert(`Skill "${node.title}" added to your custom weekly focus list.`, 'success');
          const modalInstance = bootstrap.Modal.getInstance(document.getElementById('devRoadmapTopicModal'));
          if (modalInstance) modalInstance.hide();
        };
      }

      const modalEl = document.getElementById('devRoadmapTopicModal');
      if (modalEl && window.bootstrap?.Modal) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
      }
    } catch (err) {
      console.error('Failed to open topic guide modal:', err);
    }
  };

  // Search input with debounce
  const searchInput = document.getElementById('devRoadmapSearchInput');
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        searchQuery = e.target.value;
        renderExplorerStages();
      }, 200);
    });
  }

  // Type filter buttons
  const typeFilterContainer = document.getElementById('devRoadmapTypeFilters');
  if (typeFilterContainer) {
    typeFilterContainer.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        typeFilterContainer.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeTypeFilter = btn.dataset.typeFilter || 'all';
        renderExplorerStages();
      });
    });
  }

  // Check URL query params for initial view
  const initUrlParams = new URLSearchParams(window.location.search);
  if (initUrlParams.get('view') === 'explorer') {
    switchRoadmapView('explorer');
  }

  // ── Focus Video Chamber Controller (Hardened Bilingual Multi-Part Player) ──
  const vcComingSoonTaskIds = new Set();
  const vcState = {
    task: null,
    parts: [],
    alternatives: [],
    activePartIndex: 0,
    unlockedPartIndex: 0,
    watchedPartIndices: new Set(),
    watchSeconds: 0,
    partWatchSeconds: 0,
    maxWatchedTime: 0,
    durationSeconds: 0,
    midCheckPassed: false,
    checkpointData: null,
    checkpointToken: null,
    sessionToken: null,
    activeNotesDispatch: null,
    ytPlayer: null,
    timerInterval: null,
    heartbeatInterval: null,
    lastWarningAt: 0,
  };

  function showVcSecurityWarning(msg) {
    const banner = document.getElementById('vcSecurityWarningBanner');
    if (!banner) return;
    if (!msg) {
      banner.classList.add('d-none');
      banner.textContent = '';
      return;
    }
    banner.textContent = msg;
    banner.classList.remove('d-none');
    vcState.lastWarningAt = Date.now();
    setTimeout(() => {
      if (Date.now() - vcState.lastWarningAt >= 4500) {
        banner.classList.add('d-none');
      }
    }, 4800);
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function stopVideoChamberTimers() {
    if (vcState.timerInterval) {
      clearInterval(vcState.timerInterval);
      vcState.timerInterval = null;
    }
    if (vcState.heartbeatInterval) {
      clearInterval(vcState.heartbeatInterval);
      vcState.heartbeatInterval = null;
    }
    try {
      if (vcState.ytPlayer && typeof vcState.ytPlayer.destroy === 'function') {
        vcState.ytPlayer.destroy();
      }
    } catch (_) {}
    vcState.ytPlayer = null;
    showVcSecurityWarning('');
  }

  async function sendVcHeartbeat(overridePlayerState = null) {
    const taskId = vcState.task?._id || vcState.task?.id;
    if (!taskId || !vcState.sessionToken) return null;
    let playerState = overridePlayerState !== null ? overridePlayerState : 1;
    let playbackRate = 1;
    let currentTime = vcState.partWatchSeconds;
    let durationSeconds = vcState.durationSeconds || 0;

    if (vcState.ytPlayer && typeof vcState.ytPlayer.getPlayerState === 'function') {
      if (overridePlayerState === null) {
        playerState = Number(vcState.ytPlayer.getPlayerState());
      }
      playbackRate = Number(vcState.ytPlayer.getPlaybackRate?.() || 1);
      currentTime = Number(vcState.ytPlayer.getCurrentTime?.() || 0);
      durationSeconds = Number(vcState.ytPlayer.getDuration?.() || durationSeconds);
    }

    try {
      const hb = await window.API.post(
        `/roadmaps/tasks/${taskId}/video-session/heartbeat`,
        {
          sessionToken: vcState.sessionToken,
          partIndex: vcState.activePartIndex,
          playerState,
          playbackRate,
          currentTime,
          durationSeconds,
          tabVisible: !document.hidden,
        },
        { auth: true }
      );
      if (hb?.success && hb.data) {
        if (Array.isArray(hb.data.completedParts)) {
          vcState.watchedPartIndices = new Set(hb.data.completedParts.map(Number));
        }
        if (typeof hb.data.unlockedPartIndex === 'number') {
          vcState.unlockedPartIndex = Math.max(vcState.unlockedPartIndex, hb.data.unlockedPartIndex);
        }
        if (typeof hb.data.totalVerifiedSeconds === 'number') {
          vcState.watchSeconds = hb.data.totalVerifiedSeconds;
          const timerText = document.getElementById('vcWatchTimerText');
          if (timerText) timerText.textContent = formatSec(vcState.watchSeconds);
        }
        if (hb.data.seekResetTo !== null && hb.data.seekResetTo !== undefined && vcState.ytPlayer?.seekTo) {
          try { vcState.ytPlayer.seekTo(hb.data.seekResetTo, true); } catch (_) {}
        }
        if (hb.data.warning) {
          showVcSecurityWarning(hb.data.warning);
        }
        const markBtn = document.getElementById('vcBtnMarkPartDone');
        const activeDone = vcState.watchedPartIndices.has(vcState.activePartIndex);
        if (markBtn && vcState.activePartIndex < vcState.parts.length - 1) {
          markBtn.disabled = !activeDone;
          markBtn.innerHTML = activeDone
            ? '<i class="bi bi-check2-circle me-1"></i> Proceed to Next Part'
            : `<i class="bi bi-hourglass-split me-1"></i> Watch (${Math.min(hb.data.partWatchedSeconds || 0, hb.data.partRequiredSeconds || 45)}/${hb.data.partRequiredSeconds || 45}s)`;
        }
        renderVcPartsList();
      }
      return hb;
    } catch (_) {
      return null;
    }
  }

  function renderVcPartsList() {
    const listEl = document.getElementById('vcPartsList');
    const progEl = document.getElementById('vcPartsProgressLabel');
    if (!listEl) return;
    const total = vcState.parts.length || 0;
    if (progEl) progEl.textContent = `${vcState.watchedPartIndices.size} / ${total}`;

    listEl.innerHTML = vcState.parts.map((part, idx) => {
      const isDone = vcState.watchedPartIndices.has(idx);
      const isUnlocked = idx <= vcState.unlockedPartIndex || isDone;
      const isActive = idx === vcState.activePartIndex;
      const statusIcon = isDone
        ? '<i class="bi bi-check-circle-fill text-success"></i>'
        : isUnlocked
        ? `<i class="bi ${isActive ? 'bi-play-circle-fill text-primary' : 'bi-play-circle text-primary'}"></i>`
        : '<i class="bi bi-lock-fill text-muted"></i>';
      return `
        <button type="button"
          class="vc-part-card ${isActive ? 'is-active' : ''}"
          data-vc-part-idx="${idx}"
          ${!isUnlocked ? 'disabled' : ''}>
          <span class="mt-0.5 flex-shrink-0">${statusIcon}</span>
          <span class="min-w-0 flex-grow-1">
            <span class="d-block fw-bold text-ink" style="font-size: 0.78rem;">${escapeHtml(part.lessonRoleLabel || `Part ${idx + 1}`)}</span>
            <span class="d-block text-muted text-truncate" style="font-size: 0.73rem;">${escapeHtml(part.title || 'Tutorial Video')}</span>
          </span>
        </button>
      `;
    }).join('');

    listEl.querySelectorAll('[data-vc-part-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-vc-part-idx'));
        if (idx <= vcState.unlockedPartIndex || vcState.watchedPartIndices.has(idx)) {
          loadVcPart(idx);
        }
      });
    });
  }

  function unlockNextVcPart(markCurrentDone = true) {
    if (markCurrentDone) {
      vcState.watchedPartIndices.add(vcState.activePartIndex);
    }
    const nextIdx = vcState.activePartIndex + 1;
    if (nextIdx < vcState.parts.length) {
      vcState.unlockedPartIndex = Math.max(vcState.unlockedPartIndex, nextIdx);
      renderVcPartsList();
      if (markCurrentDone) {
        loadVcPart(nextIdx);
      }
    } else {
      renderVcPartsList();
      const cpBtn = document.getElementById('vcBtnLoadOrSubmitCheckpoint');
      if (!vcState.midCheckPassed && !vcState.checkpointData && cpBtn) {
        cpBtn.click();
      }
    }
  }

  function mountYouTubePartPlayer(part) {
    stopVideoChamberTimers();
    const loadingEl = document.getElementById('vcPlayerLoading');
    const hostEl = document.getElementById('vcYtPlayerHost');
    const fallbackEl = document.getElementById('vcPlayerFallback');
    const extLink = document.getElementById('vcWatchExternalLink');
    const fbLink = document.getElementById('vcFallbackExtLink');

    const safeYtId = /^[A-Za-z0-9_-]{11}$/.test(String(part?.videoId || '').trim()) ? String(part.videoId).trim() : ''; if (!safeYtId) { renderComingSoonChamber(vcState.task, { lessonOverview: vcState.task?.description }); return; } const canonicalWatchUrl = `https://www.youtube.com/watch?v=${safeYtId}`; if (extLink) extLink.href = canonicalWatchUrl;
    if (fbLink) fbLink.href = canonicalWatchUrl;

    if (loadingEl) loadingEl.classList.add('d-none');
    if (fallbackEl) {
      fallbackEl.classList.add('d-none');
      fallbackEl.classList.remove('d-flex');
    }
    if (hostEl) {
      hostEl.classList.remove('d-none');
      hostEl.innerHTML = '<div id="vcYtPlayerTarget" class="w-100 h-100"></div>';
    }

    vcState.partWatchSeconds = 0;
    const markBtn = document.getElementById('vcBtnMarkPartDone');
    if (markBtn) {
      markBtn.classList.toggle('d-none', vcState.activePartIndex >= vcState.parts.length - 1);
      const alreadyDone = vcState.watchedPartIndices.has(vcState.activePartIndex);
      markBtn.disabled = !alreadyDone;
      markBtn.innerHTML = alreadyDone
        ? '<i class="bi bi-check2-circle me-1"></i> Proceed to Next Part'
        : '<i class="bi bi-hourglass-split me-1"></i> Watch to Unlock Next';
    }

    const startWatchPoll = (isYtPlayer = false) => {
      vcState.timerInterval = setInterval(() => {
        if (document.hidden) return;
        let playing = false;
        if (isYtPlayer && vcState.ytPlayer && typeof vcState.ytPlayer.getPlayerState === 'function') {
          const st = vcState.ytPlayer.getPlayerState();
          playing = st === 1;
          const rate = Number(vcState.ytPlayer.getPlaybackRate?.() || 1);
          if (rate > 1.5) {
            try { vcState.ytPlayer.setPlaybackRate(1.5); } catch (_) {}
            showVcSecurityWarning('Playback speed capped at 1.5x for verified learning.');
          }
          const dur = Number(vcState.ytPlayer.getDuration?.() || 0);
          if (dur > 0) vcState.durationSeconds = Math.max(vcState.durationSeconds, dur);
          const cur = Number(vcState.ytPlayer.getCurrentTime?.() || 0);
          if (playing && cur > vcState.maxWatchedTime + 15) {
            try { vcState.ytPlayer.seekTo(vcState.maxWatchedTime + 2, true); } catch (_) {}
            showVcSecurityWarning('Fast-forwarding ahead is disabled during verification.');
          } else if (cur > vcState.maxWatchedTime) {
            vcState.maxWatchedTime = Math.floor(cur);
          }
        }
        if (playing) {
          vcState.watchSeconds += 1;
          vcState.partWatchSeconds += 1;
          const timerText = document.getElementById('vcWatchTimerText');
          if (timerText) timerText.textContent = formatSec(vcState.watchSeconds);
        }
      }, 1000);

      if (vcState.heartbeatInterval) clearInterval(vcState.heartbeatInterval);
      vcState.heartbeatInterval = setInterval(() => {
        if (!document.hidden) {
          sendVcHeartbeat(null);
        }
      }, 5000);
    };

    const waitForYtApi = () => new Promise((resolve) => {
      if (window.YT && typeof window.YT.Player === 'function') return resolve(true);
      let waited = 0;
      const chk = setInterval(() => {
        waited += 150;
        if (window.YT && typeof window.YT.Player === 'function') {
          clearInterval(chk);
          resolve(true);
        } else if (waited >= 3500) {
          clearInterval(chk);
          resolve(false);
        }
      }, 150);
    });

    waitForYtApi().then((hasApi) => {
      if (!vcState.task) return;
      if (hasApi && window.YT && typeof window.YT.Player === 'function') {
        try {
          vcState.ytPlayer = new window.YT.Player('vcYtPlayerTarget', {
            videoId: safeYtId,
            playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
            events: {
              onReady: () => startWatchPoll(true),
              onPlaybackRateChange: (ev) => {
                if (Number(ev.data) > 1.5 && vcState.ytPlayer?.setPlaybackRate) {
                  try { vcState.ytPlayer.setPlaybackRate(1.5); } catch (_) {}
                  showVcSecurityWarning('Playback speed above 1.5x is blocked for verified credit.');
                }
              },
              onStateChange: async (ev) => {
                if (ev.data === 0) {
                  await sendVcHeartbeat(0);
                  if (vcState.watchedPartIndices.has(vcState.activePartIndex)) {
                    unlockNextVcPart(false);
                  }
                } else if (ev.data === 1) {
                  sendVcHeartbeat(1);
                }
              },
              onError: () => {
                if (hostEl) hostEl.classList.add('d-none');
                if (fallbackEl) {
                  fallbackEl.classList.remove('d-none');
                  fallbackEl.classList.add('d-flex');
                }
              },
            },
          });
          return;
        } catch (_) {}
      }

      if (hostEl) hostEl.classList.add('d-none');
      if (fallbackEl) {
        fallbackEl.classList.remove('d-none');
        fallbackEl.classList.add('d-flex');
      }
      showVcSecurityWarning('YouTube embedded player telemetry unavailable. Refresh or allow YouTube script to verify playback.');
    });
  }

  function loadVcPart(index) {
    if (!vcState.parts[index]) return;
    vcState.activePartIndex = index;
    const part = vcState.parts[index];

    const titleEl = document.getElementById('vcActivePartTitle');
    const chanEl = document.getElementById('vcActiveChannel');
    const focusHeadingEl = document.getElementById('vcPartFocusHeading');
    const expEl = document.getElementById('vcPartExplanation');
    const takeEl = document.getElementById('vcPartTakeaways');

    if (titleEl) titleEl.textContent = part.title || `Part ${index + 1}`;
    if (chanEl) chanEl.textContent = part.channelTitle || 'Verified Educator';
    if (focusHeadingEl) focusHeadingEl.textContent = part.lessonRoleLabel || `Part ${index + 1} Focus`;
    if (expEl) expEl.textContent = part.explanationNotes || part.lessonOverview || '';
    if (takeEl) {
      const items = Array.isArray(part.keyTakeaways) ? part.keyTakeaways : [];
      takeEl.innerHTML = items.map((t) => `<li class="mb-1">${escapeHtml(t)}</li>`).join('');
    }

    renderVcPartsList();
    mountYouTubePartPlayer(part);
  }

  function markTaskButtonComingSoon(taskId) {
    const idStr = String(taskId || '');
    if (!idStr) return;
    vcComingSoonTaskIds.add(idStr);
    document.querySelectorAll(`.btn-open-video-chamber[data-task-id="${idStr}"]`).forEach((btn) => {
      btn.className = 'btn btn-sm py-0 px-2 btn-open-video-chamber d-inline-flex align-items-center gap-1';
      btn.style.background = '#FFFBEB';
      btn.style.borderColor = '#FCD34D';
      btn.style.color = '#B45309';
      btn.title = 'Video lesson coming soon — click to view weekly study brief';
      btn.innerHTML = '<i class="bi bi-hourglass-split"></i><span>Coming Soon</span>';
    });
  }

  function renderComingSoonChamber(task, data = {}) {
    const taskId = task?._id || task?.id;
    markTaskButtonComingSoon(taskId);
    document.getElementById('vcPlayerLoading')?.classList.add('d-none');
    document.getElementById('vcYtPlayerHost')?.classList.add('d-none');
    const fb = document.getElementById('vcPlayerFallback');
    if (fb) {
      fb.classList.add('d-none');
      fb.classList.remove('d-flex');
    }
    const cs = document.getElementById('vcPlayerComingSoon');
    if (cs) {
      cs.classList.remove('d-none');
      cs.classList.add('d-flex');
    }
    const msgEl = document.getElementById('vcComingSoonMsg');
    if (msgEl) {
      msgEl.textContent = data.comingSoonMessage || `Curated video explanations for "${task?.title || 'this weekly topic'}" are coming soon. Review the study brief below in the meantime.`;
    }
    const srcBadge = document.getElementById('vcModalSourceBadge');
    if (srcBadge) {
      srcBadge.className = 'font-mono small fw-semibold text-warning-emphasis';
      srcBadge.textContent = 'Coming Soon';
    }
    const progLabel = document.getElementById('vcPartsProgressLabel');
    if (progLabel) {
      progLabel.className = 'font-mono small fw-semibold text-warning-emphasis';
      progLabel.textContent = 'Coming Soon';
    }
    const partsList = document.getElementById('vcPartsList');
    if (partsList) {
      partsList.innerHTML = '<div class="p-3 rounded-3 border border-warning-subtle text-center" style="background: #FFFBEB;"><i class="bi bi-hourglass-split text-warning d-block fs-5 mb-1"></i><div class="fw-bold text-ink" style="font-size: 0.8rem;">Playlist Coming Soon</div><div class="text-muted" style="font-size: 0.73rem;">Video tutorials for this skill, course, or week are being curated.</div></div>';
    }
    document.getElementById('vcActivePartTitle').textContent = 'Video Lesson Coming Soon';
    document.getElementById('vcActiveChannel').textContent = 'Curriculum Schedule';
    document.getElementById('vcWatchExtWrap')?.classList.add('d-none');
    document.getElementById('vcWatchTimerBadge')?.classList.add('d-none');
    document.getElementById('vcBtnMarkPartDone')?.classList.add('d-none');
    document.getElementById('vcAlternativesCard')?.classList.add('d-none');
    document.getElementById('vcPartFocusHeading').textContent = 'Weekly Topic Study Brief';
    document.getElementById('vcPartExplanation').textContent = data.lessonOverview || task?.description || 'Focused explanation for this weekly task.';
    const takeEl = document.getElementById('vcPartTakeaways');
    if (takeEl) {
      takeEl.innerHTML = '<li class="mb-1">Video walkthroughs for this module are marked <strong>Coming Soon</strong>.</li><li class="mb-1">Study the brief carefully for ~10s, pass the Concept Check, and submit your brief summary (English, हिंदी, or Hinglish) to verify.</li>';
    }
    if (vcState.heartbeatInterval) clearInterval(vcState.heartbeatInterval);
    vcState.heartbeatInterval = setInterval(() => {
      if (!document.hidden && vcState.sessionToken) {
        sendVcHeartbeat(1);
      }
    }, 4000);
  }

  async function openFocusVideoChamber(taskId) {
    const task = currentTasks.find((t) => String(t._id || t.id) === String(taskId)); if (!task) return; const isAdminUser = Boolean(window.Auth?.isAdmin()); const isGrad = currentRoadmap?.status === 'completed' || Number(currentRoadmap?.progressPercentage || 0) >= 100; const wkProg = (currentRoadmap?.weekProgress || []).find((p) => Number(p.weekNumber) === Number(task.weekNumber)); const wkLocked = !isAdminUser && !isGrad && (wkProg ? wkProg.status === 'locked' : Number(task.weekNumber) > 1); if (wkLocked) { showAlert(`Week ${task.weekNumber} is locked. Complete and pass the previous week's milestone to unlock it.`, 'warning'); return; }
    if (!isAdminUser && !isGrad && task.sequentialLocked) { showAlert(task.sequentialLockReason || 'Complete the previous lesson first before unlocking this video.', 'warning'); return; }

    const modalEl = document.getElementById('focusVideoChamberModal');
    if (!modalEl || !window.bootstrap?.Modal) return;

    stopVideoChamberTimers();
    vcState.task = task;
    vcState.parts = [];
    vcState.alternatives = [];
    vcState.activePartIndex = 0;
    vcState.unlockedPartIndex = 0;
    vcState.watchedPartIndices = new Set();
    vcState.watchSeconds = Number(task.videoWatchTimeSeconds || 0);
    vcState.maxWatchedTime = Number(task.videoMaxWatchedTime || 0);
    vcState.durationSeconds = Number(task.videoDurationSeconds || 600);
    vcState.midCheckPassed = Boolean(task.videoMidCheckPassed);
    vcState.checkpointData = null;
    vcState.checkpointToken = null;
    vcState.sessionToken = null;

    const courseTitle = currentRoadmap?.careerTitle || currentRoadmap?.career?.title || 'Career Roadmap';
    document.getElementById('vcModalCourseBadge').textContent = courseTitle;
    document.getElementById('vcModalWeekBadge').textContent = `Week ${task.weekNumber || 1}`;
    document.getElementById('vcModalTitle').textContent = task.title;
    document.getElementById('vcWatchTimerText').textContent = formatSec(vcState.watchSeconds);
    document.getElementById('vcPlayerLoading').classList.remove('d-none');
    document.getElementById('vcYtPlayerHost').classList.add('d-none');
    document.getElementById('vcPlayerFallback').classList.add('d-none'); const csResetEl = document.getElementById('vcPlayerComingSoon'); if (csResetEl) { csResetEl.classList.add('d-none'); csResetEl.classList.remove('d-flex'); } document.getElementById('vcWatchExtWrap')?.classList.remove('d-none'); document.getElementById('vcWatchTimerBadge')?.classList.remove('d-none'); const srcResetEl = document.getElementById('vcModalSourceBadge'); if (srcResetEl) { srcResetEl.className = 'font-mono small fw-semibold text-primary'; srcResetEl.textContent = 'Resolving...'; } const progResetEl = document.getElementById('vcPartsProgressLabel'); if (progResetEl) { progResetEl.className = 'font-mono small fw-semibold text-secondary'; progResetEl.textContent = '0 / 0'; }
    document.getElementById('vcAlternativesCard').classList.add('d-none');
    document.getElementById('vcReflectionInput').value = task.videoReflectionSummary || '';
    document.getElementById('vcVerifyFeedback').classList.add('d-none');
    document.getElementById('vcCheckpointFeedback').classList.add('d-none');
    document.getElementById('vcCheckpointOptions').innerHTML = '';

    const cpStatus = document.getElementById('vcCheckpointStatusBadge');
    if (cpStatus) {
      cpStatus.className = vcState.midCheckPassed
        ? 'font-mono small fw-semibold text-success'
        : 'font-mono small fw-semibold text-warning-emphasis';
      cpStatus.textContent = vcState.midCheckPassed ? 'Passed' : 'Required';
    }

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
    modalEl.addEventListener('hidden.bs.modal', stopVideoChamberTimers, { once: true });

    try {
      const sessRes = await window.API.post(
        `/roadmaps/tasks/${task._id || task.id}/video-session/start`,
        { language: effectiveVideoLanguage },
        { auth: true }
      );
      if (sessRes?.success && sessRes.data) {
        vcState.sessionToken = sessRes.data.sessionToken;
        vcState.unlockedPartIndex = Number(sessRes.data.unlockedPartIndex || 0);
        if (Array.isArray(sessRes.data.completedParts)) {
          vcState.watchedPartIndices = new Set(sessRes.data.completedParts.map(Number));
        }
      }
    } catch (sessErr) {
      modal.hide();
      showAlert(sessErr.message || 'Unable to start verified video session.', 'warning');
      return;
    }

    if (task.videoComingSoon || task.videoStatus === 'coming_soon' || task.resource?.videoStatus === 'coming_soon' || task.hasVideo === false) { document.getElementById('vcLessonOverview').textContent = task.description || ''; document.getElementById('vcSearchQueryTag').textContent = ''; renderComingSoonChamber(task, { lessonOverview: task.description, comingSoonMessage: task.resource?.comingSoonMessage }); return; }

    try {
      const skillParam = task.skillName || task.skill?.name || task.title;
      const hasPreassigned = task.resource?.videoStatus === 'ready' && Array.isArray(task.resource?.parts) && task.resource.parts.length > 0 && (!task.resource?.videoLanguage || task.resource.videoLanguage === effectiveVideoLanguage);
      const res = hasPreassigned ? { data: task.resource } : await window.API.get('/youtube/resolve', {
        auth: true,
        query: {
          skill: skillParam,
          topic: task.title,
          courseTitle,
          weekNumber: task.weekNumber || 1,
          taskDescription: task.description || '',
          language: effectiveVideoLanguage,
          multiPart: '1',
        },
      });

      const data = res?.data || {};
      const parts = Array.isArray(data.parts) && data.parts.length > 0
        ? data.parts
        : (data.video ? [data.video] : []);
      vcState.parts = parts;
      vcState.alternatives = Array.isArray(data.alternatives) ? data.alternatives : [];

      document.getElementById('vcModalSourceBadge').textContent =
        data.source === 'youtube_ai_multipart' ? 'YouTube AI Match' : (data.isCached ? 'Cached Topic Lesson' : 'Curated Masterclass');
      const qTag = document.getElementById('vcSearchQueryTag'); if (qTag) qTag.textContent = '';
      document.getElementById('vcLessonOverview').textContent = data.lessonOverview || task.description || ''; if (data.comingSoon || parts.length === 0) { renderComingSoonChamber(task, data); return; }

      const altCard = document.getElementById('vcAlternativesCard');
      const altList = document.getElementById('vcAlternativesList');
      if (altCard && altList && vcState.alternatives.length > 0) {
        altCard.classList.remove('d-none');
        altList.innerHTML = vcState.alternatives.slice(0, 4).map((alt, i) => `
          <button type="button" class="vc-alt-card" data-vc-alt-idx="${i}" title="${escapeHtml(alt.title)}">
            <span class="vc-alt-icon"><i class="bi bi-play-fill"></i></span>
            <span class="vc-alt-meta">
              <span class="vc-alt-channel">${escapeHtml(alt.channelTitle || 'Alternative')}</span>
              <span class="vc-alt-title">${escapeHtml(alt.title)}</span>
            </span>
          </button>
        `).join('');
        altList.querySelectorAll('[data-vc-alt-idx]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const altIdx = Number(btn.getAttribute('data-vc-alt-idx'));
            const chosen = vcState.alternatives[altIdx];
            if (!chosen) return;
            const prev = vcState.parts[vcState.activePartIndex];
            vcState.parts[vcState.activePartIndex] = {
              ...prev,
              ...chosen,
              partNumber: vcState.activePartIndex + 1,
              lessonRoleLabel: prev?.lessonRoleLabel || `Part ${vcState.activePartIndex + 1}`,
              explanationNotes: prev?.explanationNotes || data.lessonOverview || '',
              keyTakeaways: prev?.keyTakeaways || [],
            };
            loadVcPart(vcState.activePartIndex);
            try {
              await window.API.patch(`/youtube/tasks/${task._id || task.id}/switch-video`, {
                videoId: chosen.videoId,
                videoTitle: chosen.title,
                channelTitle: chosen.channelTitle,
                videoUrl: chosen.watchUrl,
                thumbnailUrl: chosen.thumbnailUrl,
              }, { auth: true });
            } catch (_) {}
          });
        });
      }

      if (parts.length > 0) {
        loadVcPart(0);
      } else {
        document.getElementById('vcPlayerLoading').classList.add('d-none');
        document.getElementById('vcPlayerFallback').classList.remove('d-none');
        document.getElementById('vcPlayerFallback').classList.add('d-flex');
      }
    } catch (err) {
      document.getElementById('vcPlayerLoading').classList.add('d-none');
      document.getElementById('vcPlayerFallback').classList.remove('d-none');
      document.getElementById('vcPlayerFallback').classList.add('d-flex');
      renderComingSoonChamber(task, { lessonOverview: task.description, comingSoonMessage: `Video lessons for "${task.title}" are coming soon. Review the study brief below.` });
    }
  }
  window.openFocusVideoChamber = openFocusVideoChamber;

  document.getElementById('vcBtnMarkPartDone')?.addEventListener('click', () => {
    if (!vcState.watchedPartIndices.has(vcState.activePartIndex)) {
      showVcSecurityWarning('Complete watching this part first to unlock the next part.');
      return;
    }
    unlockNextVcPart(false);
  });

  document.getElementById('vcBtnLoadOrSubmitCheckpoint')?.addEventListener('click', async () => {
    const task = vcState.task;
    if (!task) return;
    const btn = document.getElementById('vcBtnLoadOrSubmitCheckpoint');
    const qEl = document.getElementById('vcCheckpointQuestion');
    const optsEl = document.getElementById('vcCheckpointOptions');
    const fbEl = document.getElementById('vcCheckpointFeedback');

    if (!vcState.checkpointData) {
      btn.disabled = true;
      btn.textContent = 'Generating Checkpoint...';
      try {
        const res = await window.API.get(`/roadmaps/tasks/${task._id || task.id}/video-checkpoint`, {
          auth: true,
          query: { sessionToken: vcState.sessionToken || '' },
        });
        const cp = res?.checkpoint || res?.data?.checkpoint;
        if (cp && Array.isArray(cp.options)) {
          vcState.checkpointData = cp;
          vcState.checkpointToken = cp.checkpointToken || null;
          qEl.textContent = cp.question;
          optsEl.innerHTML = cp.options.map((opt, idx) => `
            <label class="d-flex align-items-start gap-2 p-2 rounded-2 border border-line bg-light small cursor-pointer">
              <input class="form-check-input mt-0.5 flex-shrink-0" type="radio" name="vcCpOpt" value="${idx}">
              <span>${escapeHtml(opt)}</span>
            </label>
          `).join('');
          btn.innerHTML = '<i class="bi bi-check2 me-1"></i> Verify Answer';
        }
      } catch (e) {
        fbEl.classList.remove('d-none');
        fbEl.className = 'small text-danger mb-2';
        fbEl.textContent = e.message || 'Unable to load checkpoint.';
      } finally {
        btn.disabled = false;
      }
      return;
    }

    const selected = document.querySelector('input[name="vcCpOpt"]:checked');
    if (!selected) {
      fbEl.classList.remove('d-none');
      fbEl.className = 'small text-warning mb-2';
      fbEl.textContent = 'Please select an answer option first.';
      return;
    }
    const val = Number(selected.value);
    btn.disabled = true;
    try {
      const verifyCp = await window.API.post(
        `/roadmaps/tasks/${task._id || task.id}/video-checkpoint/verify`,
        {
          sessionToken: vcState.sessionToken || '',
          checkpointToken: vcState.checkpointToken || '',
          selectedIndex: val,
        },
        { auth: true }
      );
      if (verifyCp?.passed) {
        vcState.midCheckPassed = true;
        fbEl.classList.remove('d-none');
        fbEl.className = 'small text-success mb-2 fw-semibold';
        fbEl.textContent = verifyCp.explanation || 'Correct concept check verified.';
        const cpStatus = document.getElementById('vcCheckpointStatusBadge');
        if (cpStatus) {
          cpStatus.className = 'font-mono small fw-semibold text-success';
          cpStatus.textContent = 'Passed';
        }
      } else {
        fbEl.classList.remove('d-none');
        fbEl.className = 'small text-danger mb-2';
        fbEl.textContent = verifyCp?.message || 'Not quite - review the Topic Explanation Brief and try again.';
      }
    } catch (cpErr) {
      fbEl.classList.remove('d-none');
      fbEl.className = 'small text-danger mb-2';
      fbEl.textContent = cpErr.message || 'Unable to verify concept check answer.';
    } finally {
      btn.disabled = false;
    }
  });

  function showWeeklyNotesModal(notesDispatch) {
    vcState.activeNotesDispatch = notesDispatch;
    const modalEl = document.getElementById('weeklyNotesModal');
    const msgEl = document.getElementById('weeklyNotesDeliveryMsg');
    const phoneBox = document.getElementById('weeklyNotesPhoneBox');
    const dlBtn = document.getElementById('btnDownloadWeeklyNotesPdf');
    const titleEl = document.getElementById('weeklyNotesModalLabel');
    const statusEl = document.getElementById('weeklyNotesWhatsappStatus');
    if (!modalEl || !window.bootstrap?.Modal) return;

    if (statusEl) statusEl.classList.add('d-none');
    const wk = Number(notesDispatch.weekNumber || 1);
    if (titleEl) titleEl.textContent = `Week ${wk} Study Notes Ready!`;

    if (notesDispatch.dispatched) {
      if (msgEl) {
        msgEl.textContent = `Congratulations! You finished all Week ${wk} videos and summaries. Your structured Study Notes PDF has been sent to WhatsApp (${notesDispatch.phone || 'registered number'}).`;
      }
      if (phoneBox) phoneBox.classList.add('d-none');
    } else {
      if (msgEl) {
        msgEl.textContent = `Congratulations! You completed all Week ${wk} video lessons. Download your Study Notes PDF below or enter your WhatsApp number to receive it on WhatsApp right now.`;
      }
      if (phoneBox) phoneBox.classList.remove('d-none');
    }

    if (dlBtn) {
      dlBtn.setAttribute('data-week', String(wk));
      dlBtn.setAttribute('data-lang', String(notesDispatch.language || effectiveVideoLanguage || 'en'));
    }

    window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }

  document.getElementById('btnDownloadWeeklyNotesPdf')?.addEventListener('click', async (e) => {
    e.preventDefault();
    const btn = e.currentTarget;
    const wk = btn.getAttribute('data-week') || String(vcState.activeNotesDispatch?.weekNumber || 1);
    const lang = btn.getAttribute('data-lang') || effectiveVideoLanguage || 'en';
    const baseUrl = window.API?.baseUrl || 'http://localhost:5000/api';
    const token = window.Auth?.getToken?.() || localStorage.getItem('token') || '';
    try {
      const resp = await fetch(`${baseUrl}/roadmaps/weeks/${wk}/notes-pdf?language=${encodeURIComponent(lang)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Unable to download PDF.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Disheera_Week_${wk}_${lang.toUpperCase()}_Notes.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      showAlert(err.message || 'Unable to download study notes PDF.', 'warning');
    }
  });

  document.getElementById('btnSendWeeklyNotesWhatsapp')?.addEventListener('click', async () => {
    const phoneInput = document.getElementById('weeklyNotesPhoneInput');
    const statusEl = document.getElementById('weeklyNotesWhatsappStatus');
    const btn = document.getElementById('btnSendWeeklyNotesWhatsapp');
    const phone = (phoneInput?.value || '').trim();
    const wk = Number(vcState.activeNotesDispatch?.weekNumber || 1);
    const lang = vcState.activeNotesDispatch?.language || effectiveVideoLanguage || 'en';
    if (!phone || phone.length < 8) {
      if (statusEl) {
        statusEl.classList.remove('d-none');
        statusEl.className = 'small mt-2 text-danger';
        statusEl.textContent = 'Please enter a valid WhatsApp phone number.';
      }
      return;
    }
    btn.disabled = true;
    try {
      const res = await window.API.post(
        '/whatsapp/send-roadmap-pdf',
        { weekNumber: wk, phone, language: lang },
        { auth: true }
      );
      if (statusEl) {
        statusEl.classList.remove('d-none');
        statusEl.className = 'small mt-2 text-success fw-semibold';
        statusEl.textContent = res?.message || 'Study Notes PDF sent to your WhatsApp!';
      }
    } catch (err) {
      if (statusEl) {
        statusEl.classList.remove('d-none');
        statusEl.className = 'small mt-2 text-danger';
        statusEl.textContent = err.message || 'Failed to send PDF via WhatsApp.';
      }
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('vcBtnVerifyVideo')?.addEventListener('click', async () => {
    const task = vcState.task;
    if (!task) return;
    const fbEl = document.getElementById('vcVerifyFeedback');
    const btn = document.getElementById('vcBtnVerifyVideo');
    const reflectionText = (document.getElementById('vcReflectionInput')?.value || '').trim();

    if (reflectionText.length < 30) {
      fbEl.classList.remove('d-none');
      fbEl.className = 'small text-warning mb-2';
      fbEl.textContent = effectiveVideoLanguage === 'hi'
        ? 'कृपया कम से कम 2-3 वाक्य में बताएं कि आपने इस वीडियो से क्या सीखा (हिंदी, Hinglish या English में)।'
        : 'Please write a short 2-3 sentence summary explaining what you learned (English, हिंदी, or Hinglish accepted).';
      return;
    }

    btn.disabled = true;
    const origHtml = btn.innerHTML;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Verifying with AI...';

    try {
      await sendVcHeartbeat(null);
      const activePart = vcState.parts[vcState.activePartIndex] || {};
      const res = await window.API.post(
        `/roadmaps/tasks/${task._id || task.id}/verify-video`,
        {
          sessionToken: vcState.sessionToken || '',
          reflectionText,
          activeVideoTitle: activePart.title || task.title,
        },
        { auth: true }
      );

      if (res.success && res.data) {
        task.completed = true;
        task.isVideoVerified = true;
        if (currentRoadmap && res.data.roadmap) {
          currentRoadmap.progressPercentage = res.data.roadmap.progressPercentage;
          currentRoadmap.completedTasksCount = res.data.roadmap.completedTasks;
          currentRoadmap.weekProgress = res.data.roadmap.weekProgress;
        }
        fbEl.classList.remove('d-none');
        fbEl.className = 'small text-success mb-2 fw-semibold';
        fbEl.textContent = res.data.evaluation?.feedback || 'Video lesson verified and task completed.';
        await loadRoadmap();
        showAlert('Video learning session verified and task marked complete.', 'success');

        if (res.data.allWeekTasksDone && res.data.notesDispatch) {
          const modalEl = document.getElementById('focusVideoChamberModal');
          if (modalEl && window.bootstrap?.Modal) {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
          }
          showWeeklyNotesModal(res.data.notesDispatch);
        }
      } else {
        fbEl.classList.remove('d-none');
        fbEl.className = 'small text-danger mb-2';
        fbEl.textContent = res.message || 'Verification failed. Expand your summary notes and retry.';
      }
    } catch (err) {
      fbEl.classList.remove('d-none');
      fbEl.className = 'small text-danger mb-2';
      fbEl.textContent = err.message || 'Reflection needs more technical detail from the video.';
    } finally {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  });

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-open-video-chamber');
    if (btn && !btn.disabled) {
      const taskId = btn.getAttribute('data-task-id');
      if (taskId) openFocusVideoChamber(taskId);
    }
  });

  if (new URLSearchParams(window.location.search).get('tab') === 'itcl') {
    loadingState?.classList.add('d-none');
    switchRoadmapView('itcl');
  }
  loadRoadmap();
});

