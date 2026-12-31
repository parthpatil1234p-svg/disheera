/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * Disheera™ UI Runtime (dh-ui.js)
 * Zero-dependency UI shell runtime:
 * - Light/Dark theme persistence (localStorage["dh-theme"])
 * - Collapsible workspace rail + mobile drawer/more sheet
 * - Ctrl+K Command Palette
 * - Zero-Bootstrap Modal / Collapse / Tab / Alert compatibility shim
 * - 6-box OTP input handler
 * - Dynamic Bootstrap-Icon / Material-Symbol -> Local Lucide SVG hydrator
 */
(function () {
  "use strict";

  const ICON_BASE = (function () {
    const scripts = document.getElementsByTagName("script");
    for (let i = scripts.length - 1; i >= 0; i--) {
      const src = scripts[i].getAttribute("src") || "";
      if (src.includes("dh-ui.js")) {
        return src.replace(/js\/dh-ui\.js(?:\?.*)?$/, "assets/icons/lucide.svg");
      }
    }
    return "assets/icons/lucide.svg";
  })();

  const BI_TO_LUCIDE = {
    "bi-check": "check",
    "bi-check2": "check",
    "bi-check-lg": "check",
    "bi-check-all": "check-check",
    "bi-check-circle": "check-circle-2",
    "bi-check-circle-fill": "check-circle-2",
    "bi-patch-check": "badge-check",
    "bi-patch-check-fill": "badge-check",
    "bi-shield-check": "shield-check",
    "bi-shield-fill-check": "shield-check",
    "bi-shield-exclamation": "shield-alert",
    "bi-shield-lock": "shield",
    "bi-shield": "shield",
    "bi-x": "x",
    "bi-x-lg": "x",
    "bi-x-circle": "circle-x",
    "bi-x-circle-fill": "circle-x",
    "bi-exclamation-triangle": "alert-triangle",
    "bi-exclamation-triangle-fill": "alert-triangle",
    "bi-exclamation-circle": "alert-circle",
    "bi-info-circle": "info",
    "bi-question-circle": "help-circle",
    "bi-arrow-right": "arrow-right",
    "bi-arrow-left": "arrow-left",
    "bi-arrow-up": "arrow-up",
    "bi-arrow-down": "arrow-down",
    "bi-arrow-up-right": "arrow-up-right",
    "bi-arrow-clockwise": "refresh-cw",
    "bi-arrow-repeat": "refresh-cw",
    "bi-chevron-right": "chevron-right",
    "bi-chevron-left": "chevron-left",
    "bi-chevron-down": "chevron-down",
    "bi-chevron-up": "chevron-up",
    "bi-plus": "plus",
    "bi-plus-lg": "plus",
    "bi-plus-circle": "plus-circle",
    "bi-dash": "minus",
    "bi-lock": "lock",
    "bi-lock-fill": "lock",
    "bi-unlock": "unlock",
    "bi-unlock-fill": "unlock",
    "bi-key": "key-round",
    "bi-search": "search",
    "bi-sliders": "sliders-horizontal",
    "bi-funnel": "filter",
    "bi-download": "download",
    "bi-upload": "upload",
    "bi-share": "share-2",
    "bi-printer": "printer",
    "bi-qr-code": "qr-code",
    "bi-clipboard-check": "clipboard-check",
    "bi-clipboard": "copy",
    "bi-copy": "copy",
    "bi-files": "copy",
    "bi-code-slash": "code-2",
    "bi-terminal": "terminal",
    "bi-play": "play",
    "bi-play-fill": "play",
    "bi-play-circle": "circle-play",
    "bi-pause-fill": "pause",
    "bi-volume-up": "volume-2",
    "bi-volume-mute": "volume-x",
    "bi-mic": "mic",
    "bi-mic-fill": "mic",
    "bi-mic-mute": "mic-off",
    "bi-camera": "camera",
    "bi-camera-video": "video",
    "bi-eye": "eye",
    "bi-eye-slash": "eye-off",
    "bi-clock": "clock",
    "bi-stopwatch": "clock",
    "bi-calendar": "calendar",
    "bi-calendar-event": "calendar",
    "bi-briefcase": "briefcase",
    "bi-building": "building-2",
    "bi-mortarboard": "graduation-cap",
    "bi-book": "book-open",
    "bi-journal-code": "file-code",
    "bi-file-earmark-text": "file-text",
    "bi-file-earmark-check": "file-check-2",
    "bi-file-earmark-code": "file-code",
    "bi-folder": "folder",
    "bi-layers": "layers",
    "bi-grid": "layout-grid",
    "bi-speedometer2": "layout-dashboard",
    "bi-house": "home",
    "bi-person": "user",
    "bi-person-check": "user-check",
    "bi-person-plus": "user-plus",
    "bi-people": "users",
    "bi-robot": "bot",
    "bi-cpu": "cpu",
    "bi-lightning": "zap",
    "bi-lightning-charge": "zap",
    "bi-lightning-charge-fill": "zap",
    "bi-fire": "flame",
    "bi-stars": "sparkles",
    "bi-magic": "sparkles",
    "bi-trophy": "trophy",
    "bi-award": "award",
    "bi-star": "star",
    "bi-star-fill": "star",
    "bi-bookmark": "bookmark",
    "bi-heart": "heart",
    "bi-hand-thumbs-up": "thumbs-up",
    "bi-bell": "bell",
    "bi-envelope": "mail",
    "bi-send": "send",
    "bi-chat-dots": "message-square",
    "bi-headphones": "headphones",
    "bi-phone": "phone",
    "bi-geo-alt": "map-pin",
    "bi-map": "map",
    "bi-compass": "compass",
    "bi-signpost-split": "git-branch",
    "bi-diagram-3": "network",
    "bi-graph-up": "trending-up",
    "bi-bar-chart": "bar-chart-3",
    "bi-activity": "activity",
    "bi-radar": "radar",
    "bi-bullseye": "target",
    "bi-globe": "globe",
    "bi-wifi": "wifi",
    "bi-server": "server",
    "bi-database": "database",
    "bi-credit-card": "credit-card",
    "bi-link-45deg": "link-2",
    "bi-box-arrow-up-right": "external-link",
    "bi-box-arrow-right": "log-out",
    "bi-box-arrow-in-right": "log-in",
    "bi-gear": "settings",
    "bi-wrench": "wrench",
    "bi-pencil": "pencil",
    "bi-pencil-square": "edit-3",
    "bi-trash": "trash-2",
    "bi-trash3": "trash-2",
    "bi-save": "save",
    "bi-list": "menu",
    "bi-list-check": "list-checks",
    "bi-three-dots": "more-horizontal",
    "bi-three-dots-vertical": "more-vertical",
    "bi-sun": "sun",
    "bi-moon": "moon",
    "bi-rocket-takeoff": "rocket",
    "bi-lightbulb": "lightbulb",
    "bi-hash": "hash"
  };

  function createSvgIcon(name, extraClasses) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "dh-icon dh-icon--sm " + (extraClasses || ""));
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", ICON_BASE + "#i-" + name);
    svg.appendChild(use);
    return svg;
  }

  function hydrateLegacyIcons(root) {
    const scope = root || document;
    if (!scope.querySelectorAll) return;

    scope.querySelectorAll("i[class*='bi-']").forEach((el) => {
      let mapped = "circle-dot";
      for (const cls of el.classList) {
        if (BI_TO_LUCIDE[cls]) {
          mapped = BI_TO_LUCIDE[cls];
          break;
        }
      }
      const extra = Array.from(el.classList).filter((c) => !c.startsWith("bi") && c !== "spin" && c !== "spinner-border");
      if (el.classList.contains("spin") || mapped === "loader-2") extra.push("dh-spin");
      const svg = createSvgIcon(mapped, extra.join(" "));
      if (el.parentNode) el.parentNode.replaceChild(svg, el);
    });

    scope.querySelectorAll(".material-symbols-outlined").forEach((el) => {
      const text = (el.textContent || "").trim().toLowerCase().replace(/_/g, "-");
      const fallback = BI_TO_LUCIDE["bi-" + text] || "sparkles";
      const svg = createSvgIcon(fallback, "");
      if (el.parentNode) el.parentNode.replaceChild(svg, el);
    });
  }

  /* ---------- Theme Toggle ---------- */
  function getTheme() {
    const cur = document.documentElement.getAttribute("data-theme");
    if (cur === "dark" || cur === "light") return cur;
    try {
      const saved = localStorage.getItem("dh-theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch (_) {}
    return "light";
  }

  function applyTheme(next) {
    const theme = next === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("dh-theme", theme);
    } catch (_) {}

    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      btn.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
      const use = btn.querySelector("use");
      if (use) {
        use.setAttribute("href", ICON_BASE + "#i-" + (theme === "dark" ? "sun" : "moon"));
      }
      const label = btn.querySelector("[data-theme-label]");
      if (label) label.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    });

    window.dispatchEvent(new CustomEvent("dh:theme-change", { detail: { theme } }));
  }

  function initTheme() {
    applyTheme(getTheme());
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-theme-toggle]");
      if (!btn) return;
      applyTheme(getTheme() === "dark" ? "light" : "dark");
    });
  }

  /* ---------- Workspace Rail & Mobile Sheet ---------- */
  function initRail() {
    const rail = document.querySelector("[data-rail]");
    if (rail) {
      try {
        if (localStorage.getItem("dh-rail-collapsed") === "true") {
          rail.setAttribute("data-collapsed", "true");
        }
      } catch (_) {}
    }

    document.addEventListener("click", (e) => {
      const railBtn = e.target.closest("[data-rail-toggle]");
      if (railBtn && rail) {
        const collapsed = rail.getAttribute("data-collapsed") === "true";
        const next = collapsed ? "false" : "true";
        rail.setAttribute("data-collapsed", next);
        try {
          localStorage.setItem("dh-rail-collapsed", next);
        } catch (_) {}
        return;
      }

      const mobileBtn = e.target.closest("[data-mobile-nav-toggle]");
      if (mobileBtn) {
        const targetSel = mobileBtn.getAttribute("data-mobile-nav-toggle");
        const target = targetSel ? document.querySelector(targetSel) : document.querySelector("[data-mobile-sheet]");
        if (target) {
          const open = target.getAttribute("data-open") === "true";
          target.setAttribute("data-open", open ? "false" : "true");
          target.hidden = open;
        }
      }
    });
  }

  /* ---------- Drawers & Modals (Zero-Bootstrap Shim) ---------- */
  const modalInstances = new WeakMap();

  function resolveEl(target) {
    if (!target) return null;
    if (typeof target === "string") {
      return target.startsWith("#") || target.startsWith(".")
        ? document.querySelector(target)
        : document.getElementById(target);
    }
    return target;
  }

  function fireModalEvent(el, name) {
    el.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable: true }));
  }

  function SimpleModal(el) {
    this._el = resolveEl(el);
    if (this._el) modalInstances.set(this._el, this);
  }

  SimpleModal.prototype.show = function () {
    const el = this._el;
    if (!el) return;
    fireModalEvent(el, "show.bs.modal");
    el.classList.add("show");
    el.setAttribute("data-open", "true");
    el.removeAttribute("hidden");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    const focusable = el.querySelector("input, select, textarea, button, [href]");
    if (focusable) setTimeout(() => focusable.focus(), 20);
    fireModalEvent(el, "shown.bs.modal");
  };

  SimpleModal.prototype.hide = function () {
    const el = this._el;
    if (!el) return;
    fireModalEvent(el, "hide.bs.modal");
    el.classList.remove("show");
    el.setAttribute("data-open", "false");
    el.setAttribute("aria-hidden", "true");
    if (!document.querySelector(".modal.show, .dh-modal[data-open='true']")) {
      document.body.classList.remove("modal-open");
    }
    fireModalEvent(el, "hidden.bs.modal");
  };

  SimpleModal.prototype.toggle = function () {
    if (!this._el) return;
    if (this._el.classList.contains("show") || this._el.getAttribute("data-open") === "true") {
      this.hide();
    } else {
      this.show();
    }
  };

  SimpleModal.prototype.dispose = function () {
    if (this._el) modalInstances.delete(this._el);
  };

  SimpleModal.getInstance = function (target) {
    const el = resolveEl(target);
    return el ? modalInstances.get(el) || null : null;
  };

  SimpleModal.getOrCreateInstance = function (target) {
    const el = resolveEl(target);
    if (!el) return new SimpleModal(null);
    return modalInstances.get(el) || new SimpleModal(el);
  };

  function SimpleCollapse(el, opts) {
    this._el = resolveEl(el);
    if (this._el && opts && opts.toggle !== false) {
      this.toggle();
    }
  }
  SimpleCollapse.prototype.show = function () {
    if (this._el) {
      this._el.classList.add("show");
      this._el.removeAttribute("hidden");
    }
  };
  SimpleCollapse.prototype.hide = function () {
    if (this._el) this._el.classList.remove("show");
  };
  SimpleCollapse.prototype.toggle = function () {
    if (this._el) this._el.classList.toggle("show");
  };
  SimpleCollapse.getInstance = function (target) {
    const el = resolveEl(target);
    return el ? new SimpleCollapse(el, { toggle: false }) : null;
  };
  SimpleCollapse.getOrCreateInstance = function (target) {
    return new SimpleCollapse(target, { toggle: false });
  };

  function SimpleTab(el) {
    this._el = resolveEl(el);
  }
  SimpleTab.prototype.show = function () {
    const btn = this._el;
    if (!btn) return;
    const container = btn.closest(".nav, .dh-tabs");
    if (container) {
      container.querySelectorAll(".nav-link, .dh-tab").forEach((t) => {
        t.classList.remove("active", "is-active");
        t.setAttribute("aria-selected", "false");
      });
    }
    btn.classList.add("active", "is-active");
    btn.setAttribute("aria-selected", "true");
    const targetSel = btn.getAttribute("data-bs-target") || btn.getAttribute("href");
    const pane = targetSel ? document.querySelector(targetSel) : null;
    if (pane && pane.parentElement) {
      pane.parentElement.querySelectorAll(":scope > .tab-pane").forEach((p) => {
        p.classList.remove("show", "active");
      });
      pane.classList.add("show", "active");
    }
    btn.dispatchEvent(new CustomEvent("shown.bs.tab", { bubbles: true }));
  };

  function SimpleAlert(el) {
    this._el = resolveEl(el);
  }
  SimpleAlert.prototype.close = function () {
    if (this._el) this._el.remove();
  };

  function SimpleNoop() {}
  SimpleNoop.prototype.show = function () {};
  SimpleNoop.prototype.hide = function () {};
  SimpleNoop.prototype.dispose = function () {};
  SimpleNoop.getInstance = function () { return null; };
  SimpleNoop.getOrCreateInstance = function () { return new SimpleNoop(); };

  window.bootstrap = window.bootstrap || {
    Modal: SimpleModal,
    Collapse: SimpleCollapse,
    Tab: SimpleTab,
    Alert: SimpleAlert,
    Tooltip: SimpleNoop,
    Popover: SimpleNoop,
    Offcanvas: SimpleModal
  };

  function initDeclarativeOverlays() {
    document.addEventListener("click", (e) => {
      const openModalBtn = e.target.closest("[data-bs-toggle='modal'], [data-dh-modal-open]");
      if (openModalBtn) {
        const sel = openModalBtn.getAttribute("data-bs-target") || openModalBtn.getAttribute("data-dh-modal-open") || openModalBtn.getAttribute("href");
        const modalEl = resolveEl(sel);
        if (modalEl) {
          e.preventDefault();
          SimpleModal.getOrCreateInstance(modalEl).show();
        }
        return;
      }

      const dismissModalBtn = e.target.closest("[data-bs-dismiss='modal'], [data-dh-modal-close]");
      if (dismissModalBtn) {
        const modalEl = dismissModalBtn.closest(".modal, .dh-modal");
        if (modalEl) SimpleModal.getOrCreateInstance(modalEl).hide();
        return;
      }

      if (e.target.classList && (e.target.classList.contains("modal") || e.target.classList.contains("dh-modal"))) {
        if (e.target.getAttribute("data-bs-backdrop") !== "static") {
          SimpleModal.getOrCreateInstance(e.target).hide();
        }
        return;
      }

      const collapseBtn = e.target.closest("[data-bs-toggle='collapse']");
      if (collapseBtn) {
        const sel = collapseBtn.getAttribute("data-bs-target") || collapseBtn.getAttribute("href");
        const target = resolveEl(sel);
        if (target) {
          e.preventDefault();
          target.classList.toggle("show");
          const expanded = target.classList.contains("show");
          collapseBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
        }
        return;
      }

      const tabBtn = e.target.closest("[data-bs-toggle='tab'], [data-bs-toggle='pill']");
      if (tabBtn) {
        e.preventDefault();
        new SimpleTab(tabBtn).show();
        return;
      }

      const alertDismiss = e.target.closest("[data-bs-dismiss='alert']");
      if (alertDismiss) {
        const alertEl = alertDismiss.closest(".alert, .dh-banner");
        if (alertEl) alertEl.remove();
        return;
      }

      const drawerOpen = e.target.closest("[data-drawer-open]");
      if (drawerOpen) {
        const sel = drawerOpen.getAttribute("data-drawer-open");
        const drawer = resolveEl(sel);
        const backdrop = document.querySelector("[data-drawer-backdrop]");
        if (drawer) {
          drawer.setAttribute("data-open", "true");
          drawer.removeAttribute("hidden");
          if (backdrop) backdrop.removeAttribute("hidden");
        }
        return;
      }

      const drawerClose = e.target.closest("[data-drawer-close], [data-drawer-backdrop]");
      if (drawerClose) {
        document.querySelectorAll(".dh-drawer[data-open='true']").forEach((d) => {
          d.setAttribute("data-open", "false");
        });
        document.querySelectorAll("[data-drawer-backdrop]").forEach((b) => {
          b.setAttribute("hidden", "");
        });
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const openModals = document.querySelectorAll(".modal.show, .dh-modal[data-open='true']");
        if (openModals.length) {
          const top = openModals[openModals.length - 1];
          if (top.getAttribute("data-bs-keyboard") !== "false") {
            SimpleModal.getOrCreateInstance(top).hide();
          }
        }
        document.querySelectorAll(".dh-drawer[data-open='true']").forEach((d) => d.setAttribute("data-open", "false"));
        document.querySelectorAll("[data-drawer-backdrop]").forEach((b) => b.setAttribute("hidden", ""));
      }
    });
  }

  /* ---------- Command Palette (Ctrl+K) ---------- */
  function initCommandPalette() {
    const existing = document.getElementById("dhCommandPalette");
    const defaultCommands = [
      { label: "Dashboard Overview", href: "dashboard.html", group: "Workspace" },
      { label: "Skill Assessment", href: "assessment.html", group: "Workspace" },
      { label: "Career Recommendations", href: "recommendations.html", group: "Workspace" },
      { label: "Learning Roadmap", href: "roadmap.html", group: "Workspace" },
      { label: "Skill Quiz Chamber", href: "quiz.html", group: "Assessment" },
      { label: "Verified Skill Passport", href: "passport.html", group: "Credentials" },
      { label: "Resume Builder", href: "resume-builder.html", group: "Credentials" },
      { label: "Jobs & Proximity Radar", href: "jobs.html", group: "Careers" },
      { label: "Verify Credential Publicly", href: "verify.html", group: "Trust" }
    ];

    function ensurePalette() {
      if (existing) return existing;
      let modal = document.getElementById("dhCommandPalette");
      if (modal) return modal;

      modal = document.createElement("div");
      modal.id = "dhCommandPalette";
      modal.className = "dh-modal dh-palette-modal";
      modal.setAttribute("aria-hidden", "true");
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-label", "Command palette");
      modal.innerHTML =
        '<div class="dh-palette">' +
        '  <div class="dh-palette-search">' +
        '    <svg class="dh-icon dh-icon--sm text-muted" aria-hidden="true"><use href="' + ICON_BASE + '#i-search"></use></svg>' +
        '    <input type="text" class="dh-palette-input" id="dhPaletteInput" placeholder="Jump to workspace, roadmap, quiz, or passport..." autocomplete="off">' +
        '    <span class="dh-kbd">ESC</span>' +
        '  </div>' +
        '  <div class="dh-palette-list" id="dhPaletteList"></div>' +
        '</div>';
      document.body.appendChild(modal);
      return modal;
    }

    function renderList(filterText) {
      const list = document.getElementById("dhPaletteList");
      if (!list) return;
      const q = (filterText || "").trim().toLowerCase();
      const items = defaultCommands.filter((c) => !q || c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
      list.innerHTML = items.length
        ? items
            .map(
              (c, i) =>
                '<button type="button" class="dh-palette-item" data-href="' +
                c.href +
                '" aria-selected="' +
                (i === 0 ? "true" : "false") +
                '"><span>' +
                c.label +
                '</span><span class="text-xs text-muted">' +
                c.group +
                "</span></button>"
            )
            .join("")
        : '<div class="p-4 text-sm text-muted text-center">No matching pages found.</div>';
    }

    function openPalette() {
      const modal = ensurePalette();
      renderList("");
      SimpleModal.getOrCreateInstance(modal).show();
      const input = document.getElementById("dhPaletteInput");
      if (input) {
        input.value = "";
        setTimeout(() => input.focus(), 20);
      }
    }

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-cmd-open]")) {
        e.preventDefault();
        openPalette();
        return;
      }
      const item = e.target.closest(".dh-palette-item[data-href]");
      if (item) {
        window.location.href = item.getAttribute("data-href");
      }
    });

    document.addEventListener("input", (e) => {
      if (e.target && e.target.id === "dhPaletteInput") {
        renderList(e.target.value);
      }
    });

    document.addEventListener("keydown", (e) => {
      const inFocusMode = !!document.querySelector(".dh-focus-shell");
      if (!inFocusMode && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
      }
    });
  }

  /* ---------- 6-Box OTP Group ---------- */
  function initOtpGroups() {
    document.querySelectorAll("[data-otp-group]").forEach((group) => {
      const targetId = group.getAttribute("data-otp-target");
      const hiddenInput = targetId ? document.getElementById(targetId) : null;
      const digits = Array.from(group.querySelectorAll(".dh-otp-digit"));

      function sync() {
        if (hiddenInput) hiddenInput.value = digits.map((d) => d.value.trim()).join("");
      }

      digits.forEach((input, idx) => {
        input.addEventListener("input", (e) => {
          const v = input.value.replace(/\D/g, "");
          input.value = v.slice(-1);
          sync();
          if (v && idx < digits.length - 1) digits[idx + 1].focus();
        });
        input.addEventListener("keydown", (e) => {
          if (e.key === "Backspace" && !input.value && idx > 0) {
            digits[idx - 1].focus();
          }
        });
        input.addEventListener("paste", (e) => {
          const text = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, digits.length);
          if (!text) return;
          e.preventDefault();
          text.split("").forEach((ch, i) => {
            if (digits[i]) digits[i].value = ch;
          });
          sync();
          const last = digits[Math.min(text.length, digits.length - 1)];
          if (last) last.focus();
        });
      });
    });
  }

  /* ---------- Toasts & Public API ---------- */
  function showToast(message, tone) {
    let region = document.getElementById("dhToastRegion");
    if (!region) {
      region = document.createElement("div");
      region.id = "dhToastRegion";
      region.className = "dh-toast-region";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    const toast = document.createElement("div");
    toast.className = "dh-toast" + (tone ? " dh-banner--" + tone : "");
    const span = document.createElement("span");
    span.textContent = message;
    toast.appendChild(span);
    region.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  /* ---------- Student Workspace Shell Mount (§4.4) ---------- */
  function handleWorkspaceLogout() {
    if (typeof window.logoutUser === "function") {
      window.logoutUser();
      return;
    }
    try {
      localStorage.removeItem("careerpath_token");
      localStorage.removeItem("careerpath_user");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    } catch (_) {}
    window.location.href = "login.html";
  }

  function mountWorkspace(pageKey, pageTitle, contextPill) {
    const rail = document.getElementById("dhWorkspaceRail");
    const topbar = document.getElementById("dhWorkspaceTopbar");
    const tabbar = document.getElementById("dhWorkspaceTabbar");

    const navItems = [
      { key: "dashboard", label: "Dashboard", href: "dashboard.html", icon: "home", section: "Learn" },
      { key: "assessment", label: "Diagnostic", href: "assessment.html", icon: "compass" },
      { key: "recommendations", label: "Career Fit", href: "recommendations.html", icon: "target" },
      { key: "roadmap", label: "Roadmap", href: "roadmap.html", icon: "map" },
      { key: "quiz", label: "Quizzes", href: "quiz.html", icon: "clipboard-check", section: "Prove" },
      { key: "passport", label: "Passport", href: "passport.html", icon: "badge-check" },
      { key: "resume-builder", label: "Resume", href: "resume-builder.html", icon: "file-text", section: "Apply" },
      { key: "jobs", label: "Jobs Radar", href: "jobs.html", icon: "briefcase" }
    ];

    let initial = "U";
    let userLabel = "Learner";
    try {
      const raw = localStorage.getItem("careerpath_user") || localStorage.getItem("user");
      if (raw) {
        const u = JSON.parse(raw);
        const n = u.name || u.email || "Learner";
        initial = String(n).trim().charAt(0).toUpperCase() || "U";
        userLabel = String(n).trim().split(" ")[0];
      }
    } catch (_) {}

    function svgUse(name, cls) {
      return '<svg class="dh-icon ' + (cls || "") + '" aria-hidden="true"><use href="' + ICON_BASE + "#i-" + name + '"></use></svg>';
    }

    if (rail && !rail.dataset.mounted) {
      rail.dataset.mounted = "1";
      let navHtml = "";
      for (const item of navItems) {
        if (item.section) {
          navHtml += '<div class="dh-rail-section">' + item.section + "</div>";
        }
        const active = item.key === pageKey ? ' aria-current="page"' : "";
        navHtml +=
          '<a href="' +
          item.href +
          '" class="dh-rail-link"' +
          active +
          ">" +
          svgUse(item.icon) +
          '<span class="dh-rail-label">' +
          item.label +
          "</span></a>";
      }
      rail.innerHTML =
        '<div class="dh-rail-head">' +
        '  <a href="index.html" class="dh-brand">' +
        '    <img src="assets/logo.svg" alt="Disheera" width="28" height="28" class="dh-brand-mark" />' +
        '    <span class="dh-brand-text">Disheera</span>' +
        "  </a>" +
        '  <button type="button" class="dh-btn dh-btn--ghost dh-btn--icon dh-btn--sm" data-rail-toggle aria-label="Collapse sidebar">' +
        svgUse("panel-left-close", "dh-icon--sm") +
        "  </button>" +
        "</div>" +
        '<nav class="dh-rail-nav" aria-label="Workspace navigation">' +
        navHtml +
        "</nav>" +
        '<div class="dh-rail-foot">' +
        '  <a href="verify.html" class="dh-rail-link">' +
        svgUse("shield-check") +
        '    <span class="dh-rail-label">Public Verify</span>' +
        "  </a>" +
        '  <button type="button" class="dh-rail-link" id="dhRailLogoutBtn">' +
        svgUse("log-out") +
        '    <span class="dh-rail-label">Sign out</span>' +
        "  </button>" +
        "</div>";
    }

    if (topbar && !topbar.dataset.mounted) {
      topbar.dataset.mounted = "1";
      topbar.innerHTML =
        '<div class="dh-cluster dh-cluster--sm">' +
        '  <h1 class="dh-topbar-title">' +
        (pageTitle || "Workspace") +
        "</h1>" +
        (contextPill ? '<span class="dh-pill dh-pill--primary dh-rail-meta">' + contextPill + "</span>" : "") +
        "</div>" +
        '<div class="dh-cluster dh-cluster--sm">' +
        '  <button type="button" class="dh-cmd-trigger" data-cmd-open aria-label="Open quick navigation">' +
        svgUse("search", "dh-icon--xs") +
        '    <span>Quick jump</span><span class="dh-kbd">Ctrl+K</span>' +
        "  </button>" +
        '  <button type="button" class="dh-btn dh-btn--secondary dh-btn--sm" id="dhMentorTrigger" title="Ask AI Career Mentor">' +
        svgUse("message-square", "dh-icon--sm") +
        '    <span class="dh-rail-label">Mentor</span>' +
        "  </button>" +
        '  <button type="button" class="dh-btn dh-btn--ghost dh-btn--icon dh-btn--sm" data-theme-toggle aria-label="Switch theme">' +
        svgUse("moon", "dh-icon--sm") +
        "  </button>" +
        '  <a href="dashboard.html" class="dh-avatar" title="' +
        userLabel +
        '" aria-label="Profile overview">' +
        initial +
        "</a>" +
        "</div>";
    }

    if (tabbar && !tabbar.dataset.mounted) {
      tabbar.dataset.mounted = "1";
      const tabs = [
        { key: "dashboard", label: "Home", href: "dashboard.html", icon: "home" },
        { key: "roadmap", label: "Roadmap", href: "roadmap.html", icon: "map" },
        { key: "quiz", label: "Quizzes", href: "quiz.html", icon: "clipboard-check" },
        { key: "passport", label: "Passport", href: "passport.html", icon: "badge-check" }
      ];
      let tabHtml = tabs
        .map(
          (t) =>
            '<a href="' +
            t.href +
            '" class="dh-tabbar-item"' +
            (t.key === pageKey ? ' aria-current="page"' : "") +
            ">" +
            svgUse(t.icon, "dh-icon--sm") +
            "<span>" +
            t.label +
            "</span></a>"
        )
        .join("");
      tabHtml +=
        '<button type="button" class="dh-tabbar-item" data-mobile-nav-toggle="#dhMoreSheet">' +
        svgUse("more-horizontal", "dh-icon--sm") +
        "<span>More</span></button>";
      tabbar.innerHTML = tabHtml;

      if (!document.getElementById("dhMoreSheet")) {
        const sheet = document.createElement("div");
        sheet.id = "dhMoreSheet";
        sheet.className = "dh-modal";
        sheet.hidden = true;
        sheet.setAttribute("role", "dialog");
        sheet.setAttribute("aria-label", "More workspace pages");
        sheet.innerHTML =
          '<div class="dh-dialog">' +
          '  <div class="dh-dialog-header">' +
          '    <span class="text-h3">Workspace Menu</span>' +
          '    <button type="button" class="dh-btn-close" data-mobile-nav-toggle="#dhMoreSheet" aria-label="Close">' +
          svgUse("x", "dh-icon--sm") +
          "    </button>" +
          "  </div>" +
          '  <div class="dh-dialog-body dh-stack dh-stack--sm">' +
          '    <a href="assessment.html" class="dh-rail-link">' + svgUse("compass") + "<span>Skill Diagnostic</span></a>" +
          '    <a href="recommendations.html" class="dh-rail-link">' + svgUse("target") + "<span>Career Fit &amp; Roles</span></a>" +
          '    <a href="resume-builder.html" class="dh-rail-link">' + svgUse("file-text") + "<span>Resume Studio</span></a>" +
          '    <a href="jobs.html" class="dh-rail-link">' + svgUse("briefcase") + "<span>Jobs &amp; Radar</span></a>" +
          '    <a href="verify.html" class="dh-rail-link">' + svgUse("shield-check") + "<span>Public Verify</span></a>" +
          "    <hr />" +
          '    <button type="button" class="dh-btn dh-btn--quiet-danger dh-btn--full" id="dhSheetLogoutBtn">' +
          svgUse("log-out", "dh-icon--sm") +
          "      <span>Sign out</span>" +
          "    </button>" +
          "  </div>" +
          "</div>";
        document.body.appendChild(sheet);
      }
    }

    const rLogout = document.getElementById("dhRailLogoutBtn");
    if (rLogout && !rLogout.dataset.bound) {
      rLogout.dataset.bound = "1";
      rLogout.addEventListener("click", handleWorkspaceLogout);
    }
    const sLogout = document.getElementById("dhSheetLogoutBtn");
    if (sLogout && !sLogout.dataset.bound) {
      sLogout.dataset.bound = "1";
      sLogout.addEventListener("click", handleWorkspaceLogout);
    }
    const mentorBtn = document.getElementById("dhMentorTrigger");
    if (mentorBtn && !mentorBtn.dataset.bound) {
      mentorBtn.dataset.bound = "1";
      mentorBtn.addEventListener("click", () => {
        const nudge = document.getElementById("cpChatNudge") || document.querySelector("[data-chat-toggle]");
        if (nudge) nudge.click();
        else window.DisheeraUI?.toast?.("AI Career Mentor opens on study workspace views.", "info");
      });
    }
  }

  window.DisheeraUI = {
    getTheme,
    applyTheme,
    hydrateLegacyIcons,
    mountWorkspace,
    openModal: (sel) => SimpleModal.getOrCreateInstance(sel).show(),
    closeModal: (sel) => SimpleModal.getOrCreateInstance(sel).hide(),
    toast: showToast
  };

  function boot() {
    const ws = document.body?.dataset?.dhWorkspace;
    if (ws) {
      mountWorkspace(ws, document.body.dataset.dhTitle, document.body.dataset.dhTerm);
    }
    initTheme();
    initRail();
    initDeclarativeOverlays();
    initCommandPalette();
    initOtpGroups();
    hydrateLegacyIcons(document.body);

    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === 1) hydrateLegacyIcons(n);
        });
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
