/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * code-slots.js — Light-Theme Vanilla Port of React Bits <CodeSlots />
 * Exposes window.DisheeraCodeSlots.mount(container, options)
 */
(function () {
  'use strict';

  const digitsOf = (raw) => String(raw == null ? '' : raw).replace(/\D/g, '');
  const firstEmptyOf = (slots) => {
    const idx = slots.indexOf('');
    return idx === -1 ? slots.length - 1 : idx;
  };
  const isFull = (slots) => slots.every(Boolean);

  function mount(container, opts) {
    if (!container) return null;
    const options = Object.assign(
      {
        length: 6,
        defaultValue: '',
        slotSize: 46,
        gap: 6,
        radius: 12,
        rise: 8,
        cascade: 24,
        accentColor: '#059669',
        inkColor: '#2563EB',
        slotColor: '#FFFFFF',
        digitColor: '#0F172A',
        dangerColor: '#DC2626',
        ariaLabel: 'One-time verification code',
        autoFocus: false,
        disabled: false,
        onChange: null,
        onComplete: null,
      },
      opts || {}
    );

    const length = options.length;
    const initial = digitsOf(options.defaultValue).slice(0, length);
    let slots = Array.from({ length }, (_, i) => initial[i] || '');
    let active = firstEmptyOf(slots);
    let focused = false;
    let status = 'idle';
    let draining = false;
    let drainTimer = null;
    let lastHandledKeyAt = 0;
    const srId = `cs-sr-${Math.random().toString(36).slice(2, 9)}`;

    container.innerHTML = '';
    const root = document.createElement('div');
    root.className = `code-slots${options.className ? ' ' + options.className : ''}`;
    const height = Math.round(options.slotSize * 1.18);
    root.style.setProperty('--cs-accent', options.accentColor);
    root.style.setProperty('--cs-ink', options.inkColor);
    root.style.setProperty('--cs-slot', options.slotColor);
    root.style.setProperty('--cs-digit', options.digitColor);
    root.style.setProperty('--cs-danger', options.dangerColor);
    root.style.setProperty('--cs-height', `${height}px`);
    root.style.setProperty('--cs-gap', `${options.gap}px`);
    root.style.setProperty('--cs-radius', `${Math.min(options.radius, options.slotSize / 2)}px`);
    root.style.setProperty('--cs-font', `${Math.round(options.slotSize * 0.48)}px`);
    root.style.setProperty('--cs-rise', `${options.rise}px`);

    const row = document.createElement('div');
    row.className = 'code-slots__row';
    row.dataset.status = status;

    const input = document.createElement('input');
    input.className = 'code-slots__input';
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'one-time-code';
    input.setAttribute('pattern', '[0-9]*');
    input.setAttribute('aria-label', options.ariaLabel);
    input.setAttribute('aria-describedby', srId);
    input.disabled = Boolean(options.disabled);

    const cellsWrap = document.createElement('div');
    cellsWrap.className = 'code-slots__cells';

    const slotEls = [];
    for (let i = 0; i < length; i++) {
      const s = document.createElement('span');
      s.className = 'code-slots__slot';
      s.setAttribute('aria-hidden', 'true');
      cellsWrap.appendChild(s);
      slotEls.push(s);
    }

    const wash = document.createElement('span');
    wash.className = 'code-slots__wash';
    wash.setAttribute('aria-hidden', 'true');
    wash.innerHTML = `<span class="code-slots__check"><svg width="${Math.round(options.slotSize * 0.6)}" height="${Math.round(options.slotSize * 0.6)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg></span>`;

    const caret = document.createElement('span');
    caret.className = 'code-slots__caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.innerHTML = '<span class="code-slots__caret-line"></span>';

    const sr = document.createElement('span');
    sr.id = srId;
    sr.className = 'code-slots__sr';
    sr.setAttribute('aria-live', 'polite');

    row.append(input, cellsWrap, wash, caret);
    root.append(row, sr);
    container.appendChild(root);

    function render(landIndices, drainIndices) {
      const landSet = new Set(landIndices || []);
      const drainSet = new Set(drainIndices || []);
      const busy = options.disabled || status === 'success';
      const editing = focused && !busy && status === 'idle';

      root.dataset.focused = editing ? 'true' : 'false';
      root.dataset.disabled = options.disabled ? 'true' : 'false';
      row.dataset.status = status;
      row.dataset.disabled = options.disabled ? 'true' : 'false';
      input.value = slots.join('');
      input.readOnly = status === 'success';
      input.setAttribute('aria-invalid', status === 'error' ? 'true' : 'false');

      for (let i = 0; i < length; i++) {
        const el = slotEls[i];
        const ch = slots[i];
        const isActive = editing && i === active;
        el.dataset.active = isActive ? 'true' : 'false';
        el.dataset.filled = ch && !isActive ? 'true' : 'false';

        if (!ch && !drainSet.has(i)) {
          el.innerHTML = isActive ? '' : '<span class="code-slots__dash"></span>';
          continue;
        }

        let digitEl = el.querySelector('.code-slots__digit');
        if (!digitEl) {
          el.innerHTML = '';
          digitEl = document.createElement('span');
          digitEl.className = 'code-slots__digit';
          el.appendChild(digitEl);
        }
        if (ch) digitEl.textContent = ch;

        if (drainSet.has(i)) {
          digitEl.dataset.draining = 'true';
          digitEl.dataset.landed = 'false';
        } else if (landSet.has(i)) {
          digitEl.dataset.landed = 'false';
          digitEl.dataset.draining = 'false';
          const delay = Math.max(0, landIndices.indexOf(i)) * options.cascade;
          setTimeout(() => {
            requestAnimationFrame(() => {
              digitEl.dataset.landed = 'true';
            });
          }, delay);
        } else {
          digitEl.dataset.landed = 'true';
          digitEl.dataset.draining = 'false';
        }
      }

      const showCaret = editing && !slots[active];
      caret.dataset.show = showCaret ? 'true' : 'false';
      caret.style.left = `calc((100% + var(--cs-gap)) * ${(active + 0.5) / length} - var(--cs-gap) / 2 - 1px)`;

      sr.textContent =
        status === 'success'
          ? 'Code accepted'
          : status === 'error'
            ? 'Code rejected. Try again.'
            : `${slots.filter(Boolean).length} of ${length} digits entered`;
    }

    function emit(prev, landIndices) {
      const code = slots.join('');
      render(landIndices);
      if (typeof options.onChange === 'function') options.onChange(code);
      if (!isFull(prev) && isFull(slots) && typeof options.onComplete === 'function') {
        options.onComplete(code);
      }
    }

    function insertDigits(raw, fromIdx) {
      if (options.disabled || status === 'success' || draining) return;
      const digits = digitsOf(raw);
      if (!digits) return;
      const prev = slots.slice();
      const landed = [];
      let i = typeof fromIdx === 'number' ? fromIdx : active;
      for (const ch of digits) {
        if (i >= length) break;
        slots[i] = ch;
        landed.push(i);
        i++;
      }
      if (!landed.length) return;
      if (status === 'error') status = 'idle';
      active = Math.min(i, length - 1);
      emit(prev, landed);
    }

    function clearSlot(idx, stepBack) {
      if (!slots[idx]) {
        if (stepBack) {
          active = idx;
          render();
        }
        return;
      }
      const prev = slots.slice();
      slots[idx] = '';
      if (stepBack) active = idx;
      emit(prev, []);
    }

    input.addEventListener('keydown', (e) => {
      if (options.disabled || status === 'success' || draining || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        lastHandledKeyAt = Date.now();
        insertDigits(e.key, active);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        lastHandledKeyAt = Date.now();
        if (slots[active]) clearSlot(active, false);
        else if (active > 0) clearSlot(active - 1, true);
      } else if (e.key === 'Delete') {
        e.preventDefault();
        lastHandledKeyAt = Date.now();
        clearSlot(active, false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        active = Math.max(0, active - 1);
        render();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        active = Math.min(length - 1, active + 1);
        render();
      } else if (e.key === 'Home') {
        e.preventDefault();
        active = 0;
        render();
      } else if (e.key === 'End') {
        e.preventDefault();
        active = length - 1;
        render();
      }
    });

    input.addEventListener('paste', (e) => {
      if (options.disabled || status === 'success' || draining) return;
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text');
      const digits = digitsOf(text);
      insertDigits(digits, digits.length >= length ? 0 : active);
    });

    input.addEventListener('input', (e) => {
      if (options.disabled || status === 'success' || draining) return;
      if ((e.inputType === 'insertText' || e.inputType === 'deleteContentBackward') && Date.now() - lastHandledKeyAt < 50) {
        input.value = slots.join('');
        return;
      }
      const incoming = e.data != null ? e.data : input.value;
      const digits = digitsOf(incoming);
      if (e.inputType === 'deleteContentBackward') {
        if (slots[active]) clearSlot(active, false);
        else if (active > 0) clearSlot(active - 1, true);
        return;
      }
      if (digits) insertDigits(digits, digits.length >= length ? 0 : active);
      else input.value = slots.join('');
    });

    row.addEventListener('mousedown', (e) => {
      if (options.disabled) return;
      e.preventDefault();
      if (!draining && status !== 'success') {
        const rect = row.getBoundingClientRect();
        const slotPitch = (rect.width + options.gap) / length;
        const idx = Math.floor((e.clientX - rect.left + options.gap / 2) / slotPitch);
        active = Math.max(0, Math.min(idx, firstEmptyOf(slots)));
        render();
      }
      input.focus();
    });

    input.addEventListener('focus', () => { focused = true; render(); });
    input.addEventListener('blur', () => { focused = false; render(); });

    render();
    if (options.autoFocus) setTimeout(() => input.focus(), 60);

    return {
      getValue: () => slots.join(''),
      setValue(val) {
        const prev = slots.slice();
        const clean = digitsOf(val).slice(0, length);
        slots = Array.from({ length }, (_, i) => clean[i] || '');
        active = firstEmptyOf(slots);
        emit(prev, slots.map((c, i) => (c && c !== prev[i] ? i : -1)).filter((i) => i >= 0));
      },
      clear() {
        clearTimeout(drainTimer);
        draining = false;
        status = 'idle';
        root.classList.remove('cs-shaking');
        const prev = slots.slice();
        slots = Array.from({ length }, () => '');
        active = 0;
        emit(prev, []);
      },
      setStatus(nextStatus) {
        clearTimeout(drainTimer);
        if (nextStatus === 'error') {
          status = 'error';
          draining = true;
          root.classList.remove('cs-shaking');
          void root.offsetWidth;
          root.classList.add('cs-shaking');
          const filled = slots.map((c, i) => (c ? i : -1)).filter((i) => i >= 0).reverse();
          render([], filled);
          drainTimer = setTimeout(() => {
            root.classList.remove('cs-shaking');
            draining = false;
            status = 'idle';
            slots = Array.from({ length }, () => '');
            active = 0;
            render();
            if (typeof options.onChange === 'function') options.onChange('');
          }, 420 + filled.length * options.cascade);
        } else {
          draining = false;
          root.classList.remove('cs-shaking');
          status = nextStatus === 'success' ? 'success' : 'idle';
          render();
        }
      },
      focus: () => input.focus(),
    };
  }

  window.DisheeraCodeSlots = { mount };
})();
