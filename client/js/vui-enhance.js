/*
 * vui-enhance.js
 * Progressive Light-Theme VengeanceUI / 21st.dev micro-interactions for Disheera HTML pages.
 * Zero conflicts with Auth, AntiCheat, API, or Bootstrap/Tailwind logic.
 */
(function () {
  'use strict';

  var REDUCED_MOTION =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Cursor Spotlight Glow Tracking via Event Delegation (supports dynamic cards)
  var CARD_SELECTOR =
    '.vui-glow-card, .vui-bento-card, .atlas-card, .support-card, .legal-section-card, .job-card, .recommendation-card, .plan-card';

  if (!REDUCED_MOTION) {
    document.addEventListener(
      'pointermove',
      function (e) {
        if (!e.target || typeof e.target.closest !== 'function') return;
        var card = e.target.closest(CARD_SELECTOR);
        if (!card) return;
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--vui-mx', Math.round(e.clientX - rect.left) + 'px');
        card.style.setProperty('--vui-my', Math.round(e.clientY - rect.top) + 'px');
      },
      { passive: true }
    );
  }

  // 2. Smooth Count-Up for StatsCounter ([data-vui-count] & .vui-counter[data-target])
  function initCounters() {
    if (REDUCED_MOTION || typeof IntersectionObserver === 'undefined') return;
    var counters = document.querySelectorAll('.vui-counter[data-target], [data-vui-count]');
    if (!counters.length) return;

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          if (el.dataset.vuiCounted === '1') return;
          el.dataset.vuiCounted = '1';
          io.unobserve(el);

          var raw = el.getAttribute('data-vui-count') || el.getAttribute('data-target') || '';
          var prefix = el.getAttribute('data-prefix') || '';
          var suffix = el.getAttribute('data-suffix') || '';
          var target = parseFloat(raw);
          if (isNaN(target) || target <= 0) return;

          var isFloat = raw.indexOf('.') !== -1;
          var duration = 700;
          var start = performance.now();

          function tick(now) {
            var p = Math.min(1, (now - start) / duration);
            var eased = 1 - Math.pow(1 - p, 3);
            var val = target * eased;
            el.textContent = prefix + (isFloat ? val.toFixed(1) : Math.round(val)) + suffix;
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = prefix + raw + suffix;
          }
          requestAnimationFrame(tick);
        });
      },
      { threshold: 0.2 }
    );

    counters.forEach(function (el) {
      io.observe(el);
    });
  }

  // 3. VengeanceUI HighlightGrid Interactive Hover Matrix
  function initHighlightGrids() {
    var grids = document.querySelectorAll('[data-vui-highlight-grid]');
    if (!grids.length) return;

    grids.forEach(function (frame) {
      var slider = frame.querySelector('.vui-hg-slider');
      var cells = Array.prototype.slice.call(frame.querySelectorAll('.vui-hg-cell'));
      if (!slider || !cells.length) return;

      var activeCell = cells[0];

      function moveTo(cell, immediate) {
        if (!cell) return;
        activeCell = cell;
        cells.forEach(function (c) {
          c.classList.toggle('is-hg-active', c === cell);
        });
        var crect = frame.getBoundingClientRect();
        var rect = cell.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        if (immediate) slider.style.transitionDuration = '0ms';
        else slider.style.transitionDuration = '240ms';

        slider.style.opacity = '1';
        slider.style.width = rect.width + 'px';
        slider.style.height = rect.height + 'px';
        slider.style.transform =
          'translate(' + (rect.left - crect.left) + 'px, ' + (rect.top - crect.top) + 'px)';
        slider.style.backgroundColor = cell.getAttribute('data-color') || '#2563EB';
      }

      cells.forEach(function (cell) {
        cell.addEventListener('pointerenter', function () {
          moveTo(cell, false);
        });
        cell.addEventListener('focus', function () {
          moveTo(cell, false);
        });
      });

      requestAnimationFrame(function () {
        moveTo(activeCell, true);
      });

      if (typeof ResizeObserver !== 'undefined') {
        var ro = new ResizeObserver(function () {
          moveTo(activeCell, true);
        });
        ro.observe(frame);
      }
      window.addEventListener('resize', function () {
        moveTo(activeCell, true);
      });
    });
  }

  // 4. VengeanceUI Command Search Modal (Ctrl+K / Cmd+K Light Theme)
  function getUserRole() {
    try {
      var rawUser = localStorage.getItem((window.CONFIG && window.CONFIG.USER_KEY) || 'careerpath_user');
      if (rawUser) {
        var parsed = JSON.parse(rawUser);
        return parsed && parsed.role ? String(parsed.role).toLowerCase() : null;
      }
    } catch (_) {}
    return null;
  }

  function initCommandPalette() {
    var path = (window.location.pathname || '').toLowerCase();
    if (path.indexOf('assessment') !== -1 || path.indexOf('razorpay-checkout') !== -1) return;
    if (document.getElementById('vui-cmd-overlay')) return;

    var role = getUserRole();
    var actions = [
      { title: 'Home — Disheera Career OS', tag: 'Public', kw: 'landing main tracks', href: 'index.html', icon: 'bi-house-door' },
      { title: '97 Skill Reality-Check & Code Chamber', tag: 'Assessment', kw: 'quiz mcq coding test bug', href: 'quiz.html', icon: 'bi-patch-check' },
      { title: 'Verified Jobs & Talent Radar', tag: 'Careers', kw: 'job openings hiring apply recruiter', href: 'jobs.html', icon: 'bi-briefcase' },
      { title: 'Public Cryptographic Credential Verify', tag: 'Registry', kw: 'certificate sha256 validate audit', href: 'verify.html', icon: 'bi-shield-check' },
      { title: 'Verifiable Skill Passport', tag: 'Portfolio', kw: 'resume github viva badges', href: 'passport.html', icon: 'bi-award' },
      { title: 'Resume Studio & ATS Matcher', tag: 'Tools', kw: 'cv pdf export ats', href: 'resume-builder.html', icon: 'bi-file-earmark-person' },
      { title: 'Support & Grievance Redressal Desk', tag: 'Help', kw: 'ticket whatsapp arya voice', href: 'support.html', icon: 'bi-life-preserver' },
      { title: 'Security Architecture & DPDP Governance', tag: 'Trust', kw: 'privacy terms compliance', href: 'security.html', icon: 'bi-shield-lock' },
    ];

    if (role === 'recruiter') {
      actions.unshift({ title: 'Recruiter Talent Radar & Hiring OS', tag: 'Recruiter', href: 'recruiter-dashboard.html', icon: 'bi-building' });
    } else if (role === 'college_tpo') {
      actions.unshift({ title: 'Campus TPO Cockpit & NAAC Reports', tag: 'Campus', href: 'tpo-dashboard.html', icon: 'bi-mortarboard' });
    } else if (role === 'admin' || role === 'tester') {
      actions.unshift(
        { title: 'Student Career Dashboard', tag: 'Student', href: 'dashboard.html', icon: 'bi-grid-1x2' },
        { title: 'Recruiter Talent Radar', tag: 'Recruiter', href: 'recruiter-dashboard.html', icon: 'bi-building' },
        { title: 'Campus TPO Cockpit', tag: 'Campus', href: 'tpo-dashboard.html', icon: 'bi-mortarboard' }
      );
    } else {
      actions.unshift(
        { title: 'Student Career Dashboard', tag: 'Student', href: 'dashboard.html', icon: 'bi-grid-1x2' },
        { title: 'Active Learning Roadmap', tag: 'Student', href: 'roadmap.html', icon: 'bi-signpost-split' },
        { title: 'AI Career Recommendations', tag: 'Student', href: 'recommendations.html', icon: 'bi-compass' }
      );
      if (!role) {
        actions.push(
          { title: 'Recruiter Portal (Sign In Required)', tag: 'Enterprise', href: 'recruiter-dashboard.html', icon: 'bi-building' },
          { title: 'Campus TPO Portal & AISHE Login', tag: 'Campus', href: 'tpo-login.html', icon: 'bi-mortarboard' }
        );
      }
    }

    var overlay = document.createElement('div');
    overlay.id = 'vui-cmd-overlay';
    overlay.className = 'vui-cmd-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Quick Navigation Command Palette');
    overlay.innerHTML =
      '<div class="vui-cmd-modal">' +
      '<div class="vui-cmd-head">' +
      '<i class="bi bi-search text-primary"></i>' +
      '<input id="vui-cmd-input" class="vui-cmd-input" type="text" placeholder="Jump to Skill Check, Verified Jobs, Passport, Verify ID..." autocomplete="off" />' +
      '<span class="vui-cmd-kbd">ESC</span>' +
      '</div>' +
      '<div id="vui-cmd-list" class="vui-cmd-list"></div>' +
      '</div>';
    document.body.appendChild(overlay);

    var input = document.getElementById('vui-cmd-input');
    var listEl = document.getElementById('vui-cmd-list');
    var selectedIdx = 0;

    function render(query) {
      var q = (query || '').trim().toLowerCase();
      var matches = actions.filter(function (a) {
        if (!q) return true;
        var hay = (a.title + ' ' + a.tag + ' ' + (a.kw || '')).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      if (!matches.length) {
        listEl.innerHTML = '<div class="p-3 text-center text-muted small">No matching routes found.</div>';
        return;
      }
      if (selectedIdx >= matches.length) selectedIdx = 0;
      listEl.innerHTML = matches
        .map(function (a, i) {
          return (
            '<a class="vui-cmd-item' +
            (i === selectedIdx ? ' is-selected' : '') +
            '" href="' +
            a.href +
            '">' +
            '<span class="d-inline-flex align-items-center gap-2"><i class="bi ' +
            a.icon +
            ' text-primary"></i><span>' +
            a.title +
            '</span></span>' +
            '<span class="vui-cmd-kbd">' +
            a.tag +
            '</span></a>'
          );
        })
        .join('');
    }

    window.vuiOpenCommandPalette = function () {
      overlay.classList.add('is-open');
      selectedIdx = 0;
      input.value = '';
      render('');
      setTimeout(function () {
        input.focus();
      }, 20);
    };

    function closePalette() {
      overlay.classList.remove('is-open');
    }

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closePalette();
    });

    input.addEventListener('input', function () {
      selectedIdx = 0;
      render(input.value);
    });

    input.addEventListener('keydown', function (e) {
      var items = listEl.querySelectorAll('.vui-cmd-item');
      if (e.key === 'ArrowDown' && items.length) {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % items.length;
        render(input.value);
      } else if (e.key === 'ArrowUp' && items.length) {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + items.length) % items.length;
        render(input.value);
      } else if (e.key === 'Enter' && items.length) {
        e.preventDefault();
        var target = items[selectedIdx] || items[0];
        if (target && target.href) window.location.href = target.href;
      } else if (e.key === 'Escape') {
        closePalette();
      }
    });

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (overlay.classList.contains('is-open')) closePalette();
        else window.vuiOpenCommandPalette();
      } else if (e.key === 'Escape' && overlay.classList.contains('is-open')) {
        closePalette();
      }
    });
  }

  // 3. Inject Light-Theme GlassDock Portal Bar cleanly into Footer flow (skip exam lock pages)
  function initQuickDock() {
    var path = (window.location.pathname || '').toLowerCase();
    // Skip active proctored/exam or minimal error/checkout surfaces where distraction is unwanted
    if (
      path.indexOf('assessment') !== -1 ||
      path.indexOf('razorpay-checkout') !== -1 ||
      document.getElementById('vui-role-dock')
    ) {
      return;
    }

    var currentFile = path.split('/').pop() || 'index.html';
    if (currentFile === '') currentFile = 'index.html';
    if (currentFile.indexOf('.html') === -1) currentFile += '.html';

    // Respect stored role cleanly without exposing unauthorized shortcuts to students/recruiters
    var userRole = null;
    try {
      var rawUser = localStorage.getItem((window.CONFIG && window.CONFIG.USER_KEY) || 'careerpath_user');
      if (rawUser) {
        var parsed = JSON.parse(rawUser);
        userRole = parsed && parsed.role ? String(parsed.role).toLowerCase() : null;
      }
    } catch (_) {}

    var items = [
      { href: 'index.html', label: 'Home', icon: 'bi-house-door' },
      { href: 'quiz.html', label: 'Skill Check', icon: 'bi-patch-check' },
      { href: 'jobs.html', label: 'Verified Jobs', icon: 'bi-briefcase' },
      { href: 'verify.html', label: 'Verify ID', icon: 'bi-shield-check' },
    ];

    if (userRole === 'recruiter') {
      items.push({ href: 'recruiter-dashboard.html', label: 'Recruiter Portal', icon: 'bi-building' });
    } else if (userRole === 'college_tpo') {
      items.push({ href: 'tpo-dashboard.html', label: 'Campus TPO', icon: 'bi-mortarboard' });
    } else if (userRole === 'admin' || userRole === 'tester') {
      items.push({ href: 'dashboard.html', label: 'Student', icon: 'bi-grid-1x2' });
      items.push({ href: 'recruiter-dashboard.html', label: 'Recruiter', icon: 'bi-building' });
      items.push({ href: 'tpo-dashboard.html', label: 'Campus TPO', icon: 'bi-mortarboard' });
    } else {
      items.push({ href: 'dashboard.html', label: 'Student Portal', icon: 'bi-grid-1x2' });
      if (!userRole) {
        items.push({ href: 'recruiter-dashboard.html', label: 'Recruiters', icon: 'bi-building' });
        items.push({ href: 'tpo-login.html', label: 'Campus TPO', icon: 'bi-mortarboard' });
      }
    }
    items.push({ href: 'support.html', label: 'Support', icon: 'bi-life-preserver' });

    var section = document.createElement('section');
    section.id = 'vui-role-dock';
    section.className = 'vui-dock-section';
    section.setAttribute('aria-label', 'Platform Quick Navigation');

    var linksHtml = items
      .map(function (it) {
        var isCurrent = currentFile === it.href ? ' is-current' : '';
        return (
          '<a class="vui-dock-pill' +
          isCurrent +
          '" href="' +
          it.href +
          '">' +
          '<i class="bi ' +
          it.icon +
          '"></i><span>' +
          it.label +
          '</span></a>'
        );
      })
      .join('');

    section.innerHTML =
      '<div class="vui-glass-dock">' +
      '<div class="vui-dock-brand"><i class="bi bi-compass-fill text-primary"></i><span>Disheera OS</span></div>' +
      '<div class="vui-dock-links">' +
      linksHtml +
      '<button type="button" class="vui-dock-pill" onclick="window.vuiOpenCommandPalette && window.vuiOpenCommandPalette()" title="Command Search (Ctrl+K)"><i class="bi bi-command"></i><span>Ctrl+K</span></button>' +
      '</div>' +
      '</div>';

    var footer = document.querySelector('footer');
    if (footer && footer.parentNode) {
      footer.parentNode.insertBefore(section, footer);
    } else if (document.body) {
      document.body.appendChild(section);
    }
  }

  function boot() {
    initCounters();
    initHighlightGrids();
    initCommandPalette();
    initQuickDock();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
