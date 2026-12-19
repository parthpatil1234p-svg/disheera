/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 */
/**
 * dh-drawer.js — Accessible Mobile Navigation Drawer Controller (DESIGN.md §4)
 * Focus-safe slide-over drawer with Esc, backdrop click, and body scroll lock.
 */
(function () {
  'use strict';

  function initDrawers() {
    var toggles = document.querySelectorAll('[data-dh-drawer-target]');
    if (!toggles.length) return;

    toggles.forEach(function (btn) {
      var targetId = btn.getAttribute('data-dh-drawer-target');
      var drawer = targetId ? document.getElementById(targetId) : null;
      var backdrop = targetId ? document.getElementById(targetId + 'Backdrop') : null;
      if (!drawer) return;

      var closeBtn = drawer.querySelector('[data-dh-drawer-close]');
      var lastTrigger = null;

      function openDrawer() {
        lastTrigger = document.activeElement;
        drawer.classList.add('is-open');
        drawer.setAttribute('aria-hidden', 'false');
        if (backdrop) backdrop.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
        if (closeBtn) closeBtn.focus();
      }

      function closeDrawer() {
        drawer.classList.remove('is-open');
        drawer.setAttribute('aria-hidden', 'true');
        if (backdrop) backdrop.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        if (lastTrigger && typeof lastTrigger.focus === 'function') {
          lastTrigger.focus();
        }
      }

      btn.addEventListener('click', function () {
        if (drawer.classList.contains('is-open')) closeDrawer();
        else openDrawer();
      });

      if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
      if (backdrop) backdrop.addEventListener('click', closeDrawer);

      drawer.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', closeDrawer);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
          closeDrawer();
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDrawers);
  } else {
    initDrawers();
  }
})();
