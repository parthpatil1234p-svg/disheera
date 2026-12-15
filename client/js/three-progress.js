/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * three-progress.js — 21st.dev Precision Radial Tick-Gauge + VengeanceUI Animated Number
 *
 * Upgraded Light-Theme segmented 36-tick radial arc gauge:
 * - 0%   = Open 260-degree radial arc with crisp #E2E8F0 slate ticks
 * - >0%  = Staggered gradient tick activation (#2563EB -> #0EA5E9 -> #10B981)
 * - Keeps 100% API & DOM compatibility with window.initProgressOrb and #bearingDegreeReadout
 */

(function () {
  const TOTAL_TICKS = 36;
  const START_ANGLE = -220; // degrees (left-bottom)
  const SWEEP_ANGLE = 260;  // degrees (open architectural arc)

  const STEP_COLORS = [
    '#2563EB', '#2563EB', '#2563EB', '#1D4ED8', '#2563EB', '#3B82F6',
    '#3B82F6', '#0284C7', '#0284C7', '#0EA5E9', '#0EA5E9', '#06B6D4',
    '#06B6D4', '#0D9488', '#0D9488', '#10B981', '#10B981', '#059669'
  ];

  function tickColorForIndex(i) {
    const ratio = i / Math.max(1, TOTAL_TICKS - 1);
    const idx = Math.min(STEP_COLORS.length - 1, Math.floor(ratio * STEP_COLORS.length));
    return STEP_COLORS[idx];
  }

  function animateValue(el, targetPct) {
    if (!el) return;
    const reduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prev = parseInt((el.dataset.vuiCurrentPct || el.textContent || '0').replace(/\D/g, ''), 10) || 0;
    el.dataset.vuiCurrentPct = String(targetPct);
    if (reduced || prev === targetPct) {
      el.textContent = `${targetPct}%`;
      return;
    }
    const start = performance.now();
    const dur = 650;
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(prev + (targetPct - prev) * eased);
      el.textContent = `${val}%`;
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = `${targetPct}%`;
    }
    requestAnimationFrame(step);
  }

  function initProgressOrb(containerId, percentage = 0) {
    const container =
      typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    if (!container) return;

    const clampedPct = Math.max(0, Math.min(100, Math.round(Number(percentage) || 0)));
    const filledTicks = Math.round((clampedPct / 100) * TOTAL_TICKS);

    let statusColor = '#64748B';
    let statusLabel = 'NOT STARTED';
    if (clampedPct >= 100) {
      statusColor = '#059669';
      statusLabel = 'GOAL COMPLETED';
    } else if (clampedPct > 0) {
      statusColor = '#2563EB';
      statusLabel = 'IN PROGRESS';
    }

    // Preserve external HTML pill update if present in DOM
    const externalPill = document.getElementById('bearingDegreeReadout');
    if (externalPill) {
      externalPill.textContent = `${clampedPct}% Completed`;
      externalPill.className = `badge font-monospace px-2 py-1 shadow-sm ${
        clampedPct >= 100
          ? 'bg-success text-white'
          : clampedPct > 0
            ? 'bg-primary text-white'
            : 'bg-light text-secondary border'
      }`;
    }

    // Sync optional linear progress strip below gauge
    const cardRoot = container.closest('.journey-canvas-card') || container.parentElement;
    const linearFill = cardRoot ? cardRoot.querySelector('[data-vui-gauge-bar]') : null;
    if (linearFill) {
      linearFill.style.width = `${clampedPct}%`;
    }

    // Update existing mounted SVG in place to prevent flicker
    const existingSvg = container.querySelector('.vui-radial-gauge-svg');
    if (existingSvg) {
      const bars = existingSvg.querySelectorAll('.vui-tick-bar');
      bars.forEach((bar, idx) => {
        const isOn = idx < filledTicks;
        bar.setAttribute('fill', isOn ? tickColorForIndex(idx) : '#E2E8F0');
        bar.setAttribute('opacity', isOn ? '1' : '0.85');
      });
      animateValue(existingSvg.querySelector('#gaugeValueText'), clampedPct);
      const statusEl = existingSvg.querySelector('#gaugeStatusText');
      if (statusEl) {
        statusEl.textContent = statusLabel;
        statusEl.setAttribute('fill', statusColor);
      }
      return;
    }

    // Build 36 radial precision tick bars inside clean 220x185 SVG
    const cx = 110;
    const cy = 98;
    const innerR = 64;
    const outerR = 78;
    let ticksSvg = '';

    for (let i = 0; i < TOTAL_TICKS; i++) {
      const deg = START_ANGLE + (i / (TOTAL_TICKS - 1)) * SWEEP_ANGLE;
      const isMajor = i === 0 || i === Math.floor(TOTAL_TICKS / 2) || i === TOTAL_TICKS - 1;
      const r1 = isMajor ? innerR - 3 : innerR;
      const r2 = isMajor ? outerR + 3 : outerR;
      const isOn = i < filledTicks;
      const fill = isOn ? tickColorForIndex(i) : '#E2E8F0';
      const delay = (i * 14).toFixed(0);
      ticksSvg += `<rect class="vui-tick-bar" data-idx="${i}" x="${(cx + r1).toFixed(2)}" y="${(cy - 1.8).toFixed(2)}" width="${(r2 - r1).toFixed(2)}" height="3.6" rx="1.8" transform="rotate(${deg.toFixed(1)} ${cx} ${cy})" fill="${fill}" opacity="${isOn ? '1' : '0.85'}" style="transition: fill 260ms ease ${delay}ms, opacity 260ms ease ${delay}ms;" />`;
    }

    // Clean inner subtle ring + center stats (Light Theme 21st.dev Radial Progress)
    container.innerHTML = `
      <div class="vui-gauge-wrap">
        <svg viewBox="0 0 220 176" class="vui-radial-gauge-svg" width="100%" style="display:block; max-width:268px; margin:0 auto; overflow:visible;">
          <circle cx="${cx}" cy="${cy}" r="54" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1" />
          <g aria-hidden="true">${ticksSvg}</g>
          <text id="gaugeValueText" x="${cx}" y="${cy + 4}" font-size="34" font-family="'Outfit', sans-serif" font-weight="800" fill="#0F172A" text-anchor="middle" style="font-variant-numeric: tabular-nums; letter-spacing: -0.03em;">${clampedPct}%</text>
          <text id="gaugeStatusText" x="${cx}" y="${cy + 24}" font-size="10" font-family="'Inter', sans-serif" font-weight="700" fill="${statusColor}" text-anchor="middle" style="letter-spacing: 0.08em;">${statusLabel}</text>
          <text x="48" y="160" font-size="10" font-family="'Inter', sans-serif" font-weight="600" fill="#64748B" text-anchor="middle">0%</text>
          <text x="172" y="160" font-size="10" font-family="'Inter', sans-serif" font-weight="600" fill="#64748B" text-anchor="middle">100%</text>
        </svg>
      </div>
    `;
  }

  window.initProgressOrb = initProgressOrb;
})();
