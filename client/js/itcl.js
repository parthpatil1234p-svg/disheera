/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * js/itcl.js — ITCL (Introduction to Coding Languages) Tab, Smart Router & 10-Q Quiz
 *
 * Keeps recommendations.html Career Matches as the default view.
 * Intercepts 403 ITCL_VERIFICATION_REQUIRED when starting a coding roadmap.
 */

(function () {
  let pendingEnrollment = null; // { careerSlug, durationWeeks, onPass }
  let activeQuiz = null; // { attemptId, deadlineMs, questions, answers, timerId, violations }
  let activeLang = 'en';
  let selectedCodingLang = '';
  let lastStatus = null;

  function decodeEntities(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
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

  function showTab(tabName) {
    const careerPane = document.getElementById('recCareerMatchesPane');
    const itclPane = document.getElementById('recItclPane');
    const tabCareer = document.getElementById('tabCareerMatches');
    const tabItcl = document.getElementById('tabItclBasics');

    if (!careerPane || !itclPane) return;
    const isItcl = tabName === 'itcl';
    careerPane.classList.toggle('d-none', isItcl);
    itclPane.classList.toggle('d-none', !isItcl);

    if (tabCareer) {
      tabCareer.classList.toggle('btn-primary', !isItcl);
      tabCareer.classList.toggle('btn-outline-secondary', isItcl);
      tabCareer.setAttribute('aria-selected', String(!isItcl));
    }
    if (tabItcl) {
      tabItcl.classList.toggle('btn-primary', isItcl);
      tabItcl.classList.toggle('btn-outline-secondary', !isItcl);
      tabItcl.setAttribute('aria-selected', String(isItcl));
    }

    if (isItcl) {
      loadItclStatus();
    }
  }

  async function loadItclStatus() {
    const body = document.getElementById('itclContentBody');
    if (!body) return;
    body.innerHTML = `<div class="text-center py-5 text-slate-600"><div class="spinner-border spinner-border-sm text-primary me-2" role="status"></div>Loading ITCL coding-basics curriculum...</div>`;

    try {
      const qCoding = selectedCodingLang ? `&codingLanguage=${encodeURIComponent(selectedCodingLang)}` : '';
      const res = await window.API.get(`/itcl/status?lang=${activeLang}${qCoding}`, { auth: true });
      if (!res || !res.success || !res.data) {
        body.innerHTML = `<div class="alert alert-warning mb-0">Unable to load ITCL status. Please sign in and retry.</div>`;
        return;
      }
      lastStatus = res.data;
      if (!selectedCodingLang && res.data.itclLanguage) {
        selectedCodingLang = res.data.itclLanguage;
      }
      renderItclStatus(res.data);
    } catch (err) {
      body.innerHTML = `<div class="alert alert-danger mb-0">${esc(err.message || 'Failed to load ITCL track.')}</div>`;
    }
  }

  function renderItclStatus(data) {
    const body = document.getElementById('itclContentBody');
    const badge = document.getElementById('itclTabStatusBadge');
    if (!body) return;

    if (badge) {
      if (data.isVerified) {
        badge.className = 'badge rounded-pill bg-success-subtle text-success border border-success-subtle ms-1';
        badge.textContent = 'Verified';
      } else if (data.codingBasicsStatus === 'learning_itcl') {
        badge.className = 'badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle ms-1';
        badge.textContent = `${data.itclCompletedWeeks.length}/4 wks`;
      } else {
        badge.className = 'badge rounded-pill bg-primary-subtle text-primary border border-primary-subtle ms-1';
        badge.textContent = '4 wks';
      }
    }

    const weakHtml = data.itclWeakTopics && data.itclWeakTopics.length > 0
      ? `<div class="alert alert-warning border d-flex flex-wrap align-items-center gap-2 mb-4" style="background:#FFFBEB;border-color:#FDE68A;">
           <i class="bi bi-exclamation-triangle-fill text-warning"></i>
           <strong class="text-dark">Focus on weak fundamentals:</strong>
           ${data.itclWeakTopics.map((t) => `<span class="badge bg-white text-dark border">${esc(t.replace(/-/g, ' '))}</span>`).join('')}
         </div>`
      : '';

    const cooldownText = !data.canRetake && data.itclRetryAfter
      ? `Retake unlocks ${new Date(data.itclRetryAfter).toLocaleString()} (or finish all 4 weeks to unlock now)`
      : '10 conceptual questions · 12 min · 70% to pass (no compiler required)';

    const statusBanner = data.isVerified
      ? `<div class="p-3 rounded-3 mb-4 d-flex align-items-center justify-content-between flex-wrap gap-2" style="background:#ECFDF5;border:1px solid #A7F3D0;">
           <div class="d-flex align-items-center gap-2 text-success fw-semibold">
             <i class="bi bi-patch-check-fill fs-5"></i>
             <span>Coding basics verified! All 12-week coding roadmaps are unlocked.</span>
           </div>
           <button type="button" class="btn btn-sm btn-outline-success" onclick="window.ITCL.showTab('careers')">Browse Career Matches</button>
         </div>`
      : `<div class="p-3 rounded-3 mb-4 d-flex align-items-center justify-content-between flex-wrap gap-3" style="background:#EFF6FF;border:1px solid #BFDBFE;">
           <div>
             <div class="fw-bold text-slate-900">ITCL Verification Quiz</div>
             <div class="small text-slate-600">${esc(cooldownText)}</div>
           </div>
           <button type="button" class="btn btn-primary btn-sm px-3" id="btnStartItclQuiz" ${data.canRetake ? '' : 'disabled'}>
             <i class="bi bi-shield-check me-1"></i>${data.canRetake ? 'Take 10-Q Verification Quiz' : 'Retake Locked (24h)'}
           </button>
         </div>`;

    const languages = Array.isArray(data.languages) ? data.languages : [];
    const activeCodingObj = languages.find((l) => l.id === selectedCodingLang) || null;
    const activeRoadmapCta = data.itclRoadmapId
      ? `<a href="roadmap.html?tab=itcl" class="btn btn-sm btn-success"><i class="bi bi-signpost-split me-1"></i>Open ${esc(data.itclLanguage ? data.itclLanguage.toUpperCase() : 'ITCL')} Tab</a>`
      : '';

    const langSelectorHtml = `
      <div class="card border shadow-sm mb-4" style="border-color:#BFDBFE;background:#FFFFFF;border-radius:14px;">
        <div class="card-body p-3 p-sm-4">
          <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <div class="fw-bold text-slate-900">Step 1: Choose Your Coding Language</div>
              <div class="small text-slate-600">Select the language you want to learn first. We'll build a 4-week ITCL roadmap and add it straight to your Active Roadmaps.</div>
            </div>
            ${activeRoadmapCta}
          </div>
          <div class="row g-2 mb-3">
            ${languages.map((l) => {
              const isSel = l.id === selectedCodingLang;
              return `
                <div class="col-6 col-md-3">
                  <button type="button" data-pick-coding-lang="${esc(l.id)}"
                    class="w-100 h-100 text-start p-3 rounded-3 border ${isSel ? 'border-primary' : ''}"
                    style="background:${isSel ? '#EFF6FF' : '#F8FAFC'};border-color:${isSel ? '#2563EB' : '#E2E8F0'};">
                    <div class="fw-bold text-slate-900 d-flex align-items-center gap-2">
                      <i class="bi ${esc(l.icon || 'bi-code-slash')} ${isSel ? 'text-primary' : 'text-slate-600'}"></i>
                      <span>${esc(l.name)}</span>
                    </div>
                    <div class="small text-slate-600 mt-1" style="font-size:0.75rem;line-height:1.3;">${esc(l.bestFor)}</div>
                  </button>
                </div>`;
            }).join('')}
          </div>
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div class="small text-slate-600" id="itclLangEnrollHint">
              ${activeCodingObj ? `Click below to open your <strong>4-week ${esc(activeCodingObj.name)} syllabus</strong> inside the Roadmap ITCL tab.` : 'Select a language above to open its 4-week roadmap syllabus.'}
            </div>
            <button type="button" class="btn btn-primary btn-sm px-4" id="btnEnrollItclRoadmap" ${selectedCodingLang ? '' : 'disabled'}>
              <i class="bi bi-arrow-right-circle me-1"></i>${selectedCodingLang ? `Start ${esc(activeCodingObj?.name || selectedCodingLang)} Roadmap` : 'Select a Language First'}
            </button>
          </div>
        </div>
      </div>`;

    const langToggle = `
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <div class="small text-slate-600 fw-semibold">Preview: 4-Week ${esc(activeCodingObj ? activeCodingObj.name : 'Coding Basics')} Syllabus (Dedicated Bilingual Videos)</div>
        <div class="btn-group btn-group-sm" role="group" aria-label="ITCL Video Language">
          <button type="button" class="btn ${activeLang === 'en' ? 'btn-primary' : 'btn-outline-secondary'}" data-itcl-lang="en">English</button>
          <button type="button" class="btn ${activeLang === 'hi' ? 'btn-primary' : 'btn-outline-secondary'}" data-itcl-lang="hi">Hindi</button>
        </div>
      </div>`;

    const weeksHtml = (data.weeks || []).map((wk) => {
      const doneBtn = wk.completed
        ? `<span class="badge bg-success-subtle text-success border border-success-subtle px-2 py-1"><i class="bi bi-check-circle-fill me-1"></i>Week ${wk.weekNumber} Done</span>`
        : `<button type="button" class="btn btn-sm btn-outline-primary" data-complete-week="${wk.weekNumber}">Mark Week ${wk.weekNumber} Complete</button>`;

      const lessonsHtml = (wk.lessons || []).map((l) => {
        const videoBlock = l.comingSoon || !l.videos || l.videos.length === 0
          ? `<span class="small text-secondary"><i class="bi bi-clock me-1"></i>Video coming soon</span>`
          : l.videos.slice(0, 2).map((v, i) => {
              const cleanTitle = decodeEntities(v.title || 'Watch Lesson');
              return `
              <a href="${esc(v.watchUrl || `https://www.youtube.com/watch?v=${v.videoId}`)}" target="_blank" rel="noopener noreferrer"
                 title="${esc(cleanTitle)}"
                 class="btn btn-sm btn-light border d-inline-flex align-items-center gap-1 flex-shrink-0" style="border-color:#CBD5E1;color:#0F172A;white-space:nowrap;">
                <i class="bi bi-play-circle-fill text-primary"></i><span>Part ${i + 1} &middot; Watch</span>
              </a>`;
            }).join('');

        return `
          <div class="p-3 rounded-3 border bg-white ${l.needsReview ? 'border-warning' : ''}" style="${l.needsReview ? 'background:#FFFBEB;' : 'border-color:#E2E8F0;'}">
            <div class="d-flex justify-content-between align-items-center gap-3 flex-wrap">
              <div class="flex-grow-1" style="min-width:220px;">
                <div class="fw-semibold text-slate-900" style="font-size:0.92rem;">
                  ${l.order}. ${esc(l.title)}
                  ${l.needsReview ? '<span class="small fw-semibold text-warning-emphasis ms-1">(Review)</span>' : ''}
                </div>
                <div class="small text-slate-600 mt-1">${esc(l.description)}</div>
              </div>
              <div class="d-flex flex-wrap gap-2 flex-shrink-0">${videoBlock}</div>
            </div>
          </div>`;
      }).join('');

      const psHtml = wk.assignment
        ? `<div class="mt-2 p-2 px-3 rounded-3 border small d-flex justify-content-between align-items-center flex-wrap gap-2" style="background:#F8FAFC;border-color:#CBD5E1;color:#334155;">
             <div><i class="bi bi-file-earmark-text text-primary me-1"></i><strong>${esc(wk.assignment.code || 'PS')}:</strong> ${esc(wk.assignment.title)}</div>
             <span class="font-mono fw-semibold text-primary">${Number(wk.assignment.marks || 10).toFixed(1)} Marks &middot; Parts A+B</span>
           </div>`
        : '';

      return `
        <div class="card border shadow-sm mb-3" style="border-color:#E2E8F0;border-radius:14px;">
          <div class="card-body p-3 p-sm-4">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <div class="small text-primary fw-semibold text-uppercase font-mono" style="font-size:0.7rem;">${esc(wk.moduleTag || `Module ${wk.weekNumber}`)} &middot; ${Number(wk.estimatedHours || 10)}h</div>
                <div class="fw-bold text-slate-900">Week ${wk.weekNumber}: ${esc(wk.title)}
                  ${wk.needsReview ? '<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle ms-2">Recommended Focus</span>' : ''}
                </div>
                <div class="small text-slate-600">${esc(wk.learningObjective || wk.focus)}</div>
              </div>
              ${doneBtn}
            </div>
            <div class="d-flex flex-column gap-2">${lessonsHtml}</div>
            ${psHtml}
          </div>
        </div>`;
    }).join('');

    // Syllabus lives exclusively in roadmap.html?tab=itcl after the student selects a language
    body.innerHTML = statusBanner + weakHtml + langSelectorHtml;

    body.querySelectorAll('[data-pick-coding-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCodingLang = btn.getAttribute('data-pick-coding-lang') || '';
        loadItclStatus();
      });
    });

    const enrollBtn = document.getElementById('btnEnrollItclRoadmap');
    if (enrollBtn) {
      enrollBtn.addEventListener('click', async () => {
        if (!selectedCodingLang) return;
        const origLabel = enrollBtn.innerHTML;
        enrollBtn.disabled = true;
        enrollBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Opening ITCL Roadmap...';
        try {
          const r = await window.API.post('/itcl/enroll', { language: selectedCodingLang, videoLanguage: activeLang }, { auth: true });
          if (r && r.success) {
            window.API?.invalidateUserCache?.();
            window.location.href = 'roadmap.html?tab=itcl';
            return;
          }
          alert(r?.message || 'Could not create ITCL roadmap.');
          enrollBtn.disabled = false;
          enrollBtn.innerHTML = origLabel;
        } catch (err) {
          alert(err.message || 'Could not create ITCL roadmap.');
          enrollBtn.disabled = false;
          enrollBtn.innerHTML = origLabel;
        }
      });
    }

    body.querySelectorAll('[data-itcl-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLang = btn.getAttribute('data-itcl-lang') === 'hi' ? 'hi' : 'en';
        loadItclStatus();
      });
    });

    body.querySelectorAll('[data-complete-week]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const wk = Number(btn.getAttribute('data-complete-week'));
        btn.disabled = true;
        try {
          await window.API.post('/itcl/complete-week', { weekNumber: wk }, { auth: true });
          await loadItclStatus();
        } catch (err) {
          btn.disabled = false;
          alert(err.message || 'Could not update week status.');
        }
      });
    });

    const startBtn = document.getElementById('btnStartItclQuiz');
    if (startBtn) {
      startBtn.addEventListener('click', () => startVerificationQuiz());
    }
  }

  function openGateModal(meta = {}, retryCallback = null) {
    pendingEnrollment = { ...meta, retryCallback };
    const titleEl = document.getElementById('itclGateCareerName');
    if (titleEl) titleEl.textContent = meta.careerTitle || 'this coding track';
    const modalEl = document.getElementById('itclGateModal');
    if (modalEl && window.bootstrap?.Modal) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  async function chooseLearnBasics() {
    const modalEl = document.getElementById('itclGateModal');
    if (modalEl && window.bootstrap?.Modal) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    }
    try {
      await window.API.post('/itcl/select-path', { path: 'learn_basics' }, { auth: true });
    } catch (_) {}
    showTab('itcl');
    document.getElementById('recTabsBar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function stopQuizTimer() {
    if (activeQuiz && activeQuiz.timerId) {
      clearInterval(activeQuiz.timerId);
      activeQuiz.timerId = null;
    }
    window.AntiCheatLock?.stop?.();
  }

  async function startVerificationQuiz() {
    const gateModalEl = document.getElementById('itclGateModal');
    if (gateModalEl && window.bootstrap?.Modal) {
      window.bootstrap.Modal.getInstance(gateModalEl)?.hide();
    }

    const qBody = document.getElementById('itclQuizBody');
    const quizModalEl = document.getElementById('itclQuizModal');
    if (!qBody || !quizModalEl) return;

    qBody.innerHTML = `<div class="text-center py-4 text-slate-600"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Starting 10-question verification quiz...</div>`;
    const modal = window.bootstrap.Modal.getOrCreateInstance(quizModalEl);
    modal.show();

    try {
      const res = await window.API.post('/itcl/quiz/start', {}, { auth: true });
      if (!res || !res.success || !res.data) {
        qBody.innerHTML = `<div class="alert alert-warning mb-0">${esc(res?.message || 'Unable to start quiz.')}</div>`;
        return;
      }

      activeQuiz = {
        attemptId: res.data.attemptId,
        deadlineMs: new Date(res.data.deadline).getTime(),
        questions: res.data.questions || [],
        answers: {},
        violations: 0,
        timerId: null,
      };

      const renderQuestions = () => {
        const html = activeQuiz.questions.map((q, idx) => `
          <div class="p-3 rounded-3 border bg-white mb-3" style="border-color:#E2E8F0;">
            <div class="fw-semibold text-slate-900 mb-2">${idx + 1}. ${esc(q.question)}</div>
            <div class="d-flex flex-column gap-2">
              ${q.options.map((opt, oi) => `
                <label class="d-flex align-items-start gap-2 p-2 rounded border" style="cursor:pointer;border-color:#E2E8F0;background:#F8FAFC;">
                  <input type="radio" class="form-check-input mt-1" name="itcl_${esc(q.id)}" value="${oi}" />
                  <span class="small text-slate-700">${esc(opt)}</span>
                </label>`).join('')}
            </div>
          </div>`).join('');
        qBody.innerHTML = `
          <div id="itclQuizAlert"></div>
          ${html}
          <div class="d-flex justify-content-end gap-2 pt-2">
            <button type="button" class="btn btn-primary px-4" id="btnSubmitItclQuiz">Submit Verification Quiz</button>
          </div>`;

        qBody.querySelectorAll('input[type="radio"]').forEach((inp) => {
          inp.addEventListener('change', () => {
            const qId = inp.name.replace(/^itcl_/, '');
            activeQuiz.answers[qId] = Number(inp.value);
          });
        });
        document.getElementById('btnSubmitItclQuiz')?.addEventListener('click', submitVerificationQuiz);
      };

      renderQuestions();

      const timerEl = document.getElementById('itclQuizTimer');
      activeQuiz.timerId = setInterval(() => {
        if (!activeQuiz) return;
        const leftSec = Math.max(0, Math.floor((activeQuiz.deadlineMs - Date.now()) / 1000));
        const m = String(Math.floor(leftSec / 60)).padStart(2, '0');
        const s = String(leftSec % 60).padStart(2, '0');
        if (timerEl) timerEl.textContent = `${m}:${s}`;
        if (leftSec <= 0) {
          submitVerificationQuiz();
        }
      }, 1000);

      if (window.AntiCheatLock?.start) {
        window.AntiCheatLock.start({
          onViolation: () => {
            if (!activeQuiz) return;
            activeQuiz.violations += 1;
            const alertBox = document.getElementById('itclQuizAlert');
            if (alertBox) {
              alertBox.innerHTML = `<div class="alert alert-danger py-2 small">Focus warning (${activeQuiz.violations}/3): switching tabs during verification is tracked.</div>`;
            }
          },
        });
      }
    } catch (err) {
      qBody.innerHTML = `<div class="alert alert-warning mb-0">${esc(err.message || 'Retake cooldown active.')}</div>`;
    }
  }

  async function submitVerificationQuiz() {
    if (!activeQuiz) return;
    const payload = {
      attemptId: activeQuiz.attemptId,
      answers: activeQuiz.answers,
      violations: activeQuiz.violations,
    };
    const submitBtn = document.getElementById('btnSubmitItclQuiz');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Scoring...';
    }
    stopQuizTimer();

    const qBody = document.getElementById('itclQuizBody');
    try {
      const res = await window.API.post('/itcl/quiz/submit', payload, { auth: true });
      const data = res?.data || {};
      activeQuiz = null;

      if (data.passed) {
        qBody.innerHTML = `
          <div class="text-center py-4">
            <i class="bi bi-patch-check-fill text-success" style="font-size:3rem;"></i>
            <h4 class="fw-bold text-slate-900 mt-2">Verified! Score: ${data.score}/${data.total} (${data.percent}%)</h4>
            <p class="text-slate-600 mb-3">Coding-language basics verified. Your coding roadmap is now unlocked.</p>
            <button type="button" class="btn btn-primary px-4" id="btnItclContinueRoadmap">Continue to Roadmap</button>
          </div>`;
        document.getElementById('btnItclContinueRoadmap')?.addEventListener('click', () => {
          window.bootstrap.Modal.getInstance(document.getElementById('itclQuizModal'))?.hide();
          if (pendingEnrollment?.retryCallback) {
            const cb = pendingEnrollment.retryCallback;
            pendingEnrollment = null;
            cb();
          } else {
            showTab('careers');
          }
        });
      } else {
        qBody.innerHTML = `
          <div class="text-center py-4">
            <i class="bi bi-exclamation-circle-fill text-warning" style="font-size:3rem;"></i>
            <h4 class="fw-bold text-slate-900 mt-2">Score: ${data.score}/${data.total} (${data.percent}%) — Needs ${data.passPercent}%</h4>
            <p class="text-slate-600 mb-3">We highlighted your weak fundamentals in the 4-week ITCL tab. Retake unlocks after 24 hours or as soon as you finish all 4 ITCL weeks.</p>
            <button type="button" class="btn btn-primary px-4" id="btnItclGoToBasics">Open ITCL Coding Basics</button>
          </div>`;
        document.getElementById('btnItclGoToBasics')?.addEventListener('click', () => {
          window.bootstrap.Modal.getInstance(document.getElementById('itclQuizModal'))?.hide();
          showTab('itcl');
        });
      }
    } catch (err) {
      qBody.innerHTML = `<div class="alert alert-danger mb-0">${esc(err.message || 'Submission failed.')}</div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('tabCareerMatches')?.addEventListener('click', () => showTab('careers'));
    document.getElementById('tabItclBasics')?.addEventListener('click', () => showTab('itcl'));
    document.getElementById('btnItclYesBasics')?.addEventListener('click', chooseLearnBasics);
    document.getElementById('btnItclNoQuiz')?.addEventListener('click', startVerificationQuiz);
    document.getElementById('itclQuizModal')?.addEventListener('hidden.bs.modal', stopQuizTimer);
  });

  window.ITCL = {
    showTab,
    openGateModal,
    loadItclStatus,
    startVerificationQuiz,
  };
})();
