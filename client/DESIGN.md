# Architectural & Visual Strategy

## 1. Detected Archetype & Layout Grammar
**Archetype: Hybrid EdTech Skill-Assessment & Credential Workspace** (student core), with B2B portals (Recruiter, Campus TPO) and a **Public Credential Registry** (`/verify`). The closest reference is a credential and career-progress product, not a marketing site.

Non-negotiable UX rules:
- **One navbar, one behavior.** Every page uses the same header component. Chrome budget is 64px on desktop and 56px on mobile, with a hamburger drawer below 992px. Nothing may overflow 390px.
- **Progress is the hero in the student core.** The gauge, route map and quiz state get the visual weight. Navigation stays quiet.
- **Trust signals are verifiable artifacts.** QR-verifiable passports, credential IDs and real match data count as trust. Uniform placeholders like `75%` and `₹5.0L - ₹9.2L` do not, so unauthenticated users see "Sign in to see your match" instead.
- **Public flows (`/verify`, `/jobs`, `/quiz`) work cold.** Lookup is a page-level hero form, never squeezed into the header.
- **Primary flow:** Land, register, assess, roadmap, quiz, passport. Verify is the one-field flow: Credential ID, then result.

## 2. Preservation vs. Fix Map

| Preserve (protected) | Fix (surgical) |
|---|---|
| `three-progress.js` radial gauge (36 ticks, 260° arc, `#2563EB → #0EA5E9 → #10B981`) | Navbar overflow on `/passport`, `/login`, `/register`, `/index` at 390px, plus missing hamburger |
| `roadmap-route-map.js` station track (horizontal desktop, vertical mobile) | `/verify` header-inline input (52.7px), moved to the page hero |
| `three-skill-orbit.js` (if re-mounted on Recommendations) | Remove the injected "Disheera OS" 9-pill dock from `vui-enhance.js` (keep the rest of the file) |
| `vui-enhance.js` spotlight (`--vui-mx/my`), `.vui-counter`, `.vui-shine-btn` | `/jobs`: broken gstatic favicons, double select arrows, uniform placeholder metrics |
| `hero-route-map.js`, `scroll-dissolve.js` (+ before/after SVGs), `typing-character-fx.js`, `animated-icons.js`, passport QR canvas | Google OAuth button: lost label and accessible name at 390px |
| `tokens.css` `--dh-*` "Ink & Signal" as the single source of truth | Malformed Google Fonts URL (`700;700`), stray Razorpay request on `/login` |
| Strictly light-mode identity | Bootstrap + Tailwind Play CDN + custom CSS cascade conflicts, resolved with `@layer` ordering and CDN removal |

## 3. Color & Contrast Rationale
Ink navy text (`#0B1220`) on a cool off-white canvas gives about 18:1, which suits long assessment and quiz sessions. Signal blue (`#2563EB`) is the single action color (5.2:1 on white for text and buttons). Because the gauge ends in green `#10B981`, which is only 2.5:1 on white, green *text* uses a darker `#047857` (5.5:1) while the bright green stays for the gauge arc and fills. Amber and red follow the same rule: bright for graphics, dark variant for text. Dark mode is specified as an opt-in token set only, since the live site has no toggle.

---

````markdown
# DESIGN.md — Disheera (CareerPath AI)

> Archetype: Hybrid EdTech Skill-Assessment & Credential Workspace + Recruiter/TPO portals + Public Verify Registry
> Mode: Preservation-first surgical redesign
> Stack: Vanilla HTML5 + CSS + ES6 IIFE JS MPA (`disheera/client/`, `disheera/admin-client/`). No framework.
> Theme: Light only. Dark tokens in §2 are opt-in and must NOT ship without a toggle.

---

## 1. Archetype Identity, Protected Assets & Anti-Slop Rules

### Identity: "Ink & Signal"
Deep ink text, one blue signal color for action, green for verified/progress. Flat surfaces, hairline borders, restrained shadow. Depth comes from borders and a single soft elevation, never glow.

### Protected (do not alter behavior, DOM contract or visuals)
| Asset | Notes |
|---|---|
| `js/three-progress.js` (`window.initProgressOrb`) | 36-tick, 260° arc, gradient `#2563EB → #0EA5E9 → #10B981`, rAF count-up, `prefers-reduced-motion`. Mounted on `dashboard.html`. |
| `js/roadmap-route-map.js` (`window.renderStudentRouteMap`) | Station track: horizontal desktop, vertical mobile, status colors, smooth-scroll week links. `three-roadmap-path.js` delegates to it. |
| `js/three-skill-orbit.js` (`window.initSkillOrbit`) | WebGL orbit with raycaster HUD and fallback container. If re-mounted on Recommendations, give it a framed 16:10 (desktop) / 4:5 (mobile) card. |
| `js/vui-enhance.js` + `css/vui-light-upgrade.css` | Spotlight (`--vui-mx/--vui-my`), `.vui-counter`, `.vui-rays-bg`, `.vui-shine-btn`. **Exception:** remove the injected "Platform Quick Navigation / Disheera OS" dock. |
| `hero-route-map.js`, `scroll-dissolve.js` (+ `state-before-skills.svg`, `state-after-roadmap.svg`), `typing-character-fx.js`, `animated-icons.js` | Keep as-is. |
| `passport.html` QR `<canvas>` | Must stay scannable: 4px quiet zone, black on white only. |
| `css/tokens.css` `--dh-*` | Canonical. `--vui-*` must alias to `--dh-*`, never redefine values. |

### Removed / Fixed
- Injected bottom dock in `vui-enhance.js`: delete the injection function and its CSS. Do not hide it with `display:none`.
- Tailwind Play CDN (`cdn.tailwindcss.com`): remove from every page. Replace any utility classes in use with `components.css` / `pages.css` rules.
- Employer favicons from `gstatic.com` on `/jobs`: replace with local initials avatars (§5).
- Uniform placeholder data (`75%`, `Verified Enterprise`, `₹5.0L - ₹9.2L / yr`, boilerplate "Active industrial hiring drive for…"): render only real fields. Missing data shows nothing or "Not disclosed". Never fabricate.
- Google Fonts URL: `wght@400;500;600;700;700` → `wght@400;500;600;700`. Prefer self-hosting in `assets/fonts/`.
- Razorpay script: load only on `razorpay-checkout.html`, never on `/login` or auth redirects.
- Double select arrows on `/jobs`: native arrow removed (§5).
- Header-inline Credential ID form on `/verify`: moved into the page hero.

### Banned AI-slop patterns (this archetype)
1. Identical metric/badge values repeated across cards.
2. Pill badges that restate status already visible elsewhere.
3. Duplicate nav (header + dock + footer carrying the same links).
4. Gradient hero blobs, neon glow, gradient text outside the preserved gauge.
5. Glassmorphism over content, and blur on any card.
6. Three-identical-icon feature grids.
7. Emoji as iconography.
8. Hover scale above 1.01 on cards.
9. Fake employer logos, fake counters, fake testimonials.

---

## 2. Color Tokens

Define once in `css/tokens.css`. `style.css`, `vui-light-upgrade.css` and `usability-overrides.css` consume these only.

### Light (shipping)
```css
:root {
  /* Surfaces */
  --dh-canvas:        #F8FAFC;
  --dh-surface:       #FFFFFF;
  --dh-surface-2:     #F1F5F9;   /* rails, table headers, sunken inputs */
  --dh-overlay:       rgba(11, 18, 32, 0.48);

  /* Borders: always 1px */
  --dh-border:        #E2E8F0;
  --dh-border-strong: #CBD5E1;

  /* Text */
  --dh-ink:           #0B1220;   /* ~18:1 on canvas */
  --dh-ink-2:         #334155;   /* ~10:1 */
  --dh-ink-3:         #5B6B80;   /* ~5.2:1, minimum for secondary text */
  --dh-ink-disabled:  #94A3B8;   /* non-essential only */

  /* Brand / action */
  --dh-primary:       #2563EB;   /* 5.2:1 on white; white text on it passes AA */
  --dh-primary-hover: #1D4ED8;
  --dh-primary-soft:  #EAF1FF;
  --dh-primary-fg:    #FFFFFF;
  --dh-sky:           #0EA5E9;   /* graphics only (gauge) */

  /* Progress / verified */
  --dh-success:       #10B981;   /* graphics and fills only */
  --dh-success-text:  #047857;   /* 5.5:1 for text */
  --dh-success-soft:  #E7F8F1;

  /* Semantic text/graphic pairs */
  --dh-warning:       #F59E0B;   /* graphics only */
  --dh-warning-text:  #92400E;   /* 7:1 */
  --dh-warning-soft:  #FEF3C7;
  --dh-danger:        #DC2626;   /* graphics + text on white (4.8:1) */
  --dh-danger-soft:   #FEE2E2;

  --dh-ring:          #2563EB;

  /* Elevation (only two levels) */
  --dh-shadow-1: 0 1px 2px rgba(11, 18, 32, .06);
  --dh-shadow-2: 0 4px 16px rgba(11, 18, 32, .08);

  /* Radius */
  --dh-r-sm: 6px; --dh-r-md: 10px; --dh-r-lg: 14px; --dh-r-pill: 999px;
}
```

### Dark (opt-in, do not ship without a toggle)
```css
[data-theme="dark"] {
  --dh-canvas: #0B1220; --dh-surface: #111A2E; --dh-surface-2: #16213A;
  --dh-border: #25324D; --dh-border-strong: #33425F;
  --dh-ink: #F1F5F9; --dh-ink-2: #CBD5E1; --dh-ink-3: #94A3B8;
  --dh-primary: #6EA0FF; --dh-primary-hover: #8BB4FF; --dh-primary-fg: #0B1220;
  --dh-primary-soft: #172647;
  --dh-success-text: #4ADE9E; --dh-warning-text: #FBBF24; --dh-danger: #F87171;
  --dh-ring: #8BB4FF;
  --dh-shadow-1: none; --dh-shadow-2: 0 1px 0 rgba(0,0,0,.5);
}
```

### CSS cascade contract (fixes the Bootstrap/Tailwind/custom conflict)
Every page declares layer order first, in `<head>` before any stylesheet:
```css
@layer reset, bootstrap, tokens, base, layout, components, pages, vui, overrides;
```
- `bootstrap.min.css` is imported into `@layer bootstrap` (`@import url(css/bootstrap.min.css) layer(bootstrap);`).
- `tokens.css` → `tokens`, `base.css` → `base`, `layout.css` → `layout`, `components.css` → `components`, page CSS → `pages`, `vui-light-upgrade.css` → `vui`, `usability-overrides.css` → `overrides`.
- Navbar, container and button rules live **only** in `layout.css` / `components.css`. Delete competing navbar/container rules from `style.css`, `vui-light-upgrade.css` and `usability-overrides.css`.
- Tailwind Play CDN: removed. No page may load two utility frameworks.

---

## 3. Typography & Scale

Use the existing local font family in `assets/fonts/` as `--dh-font-sans`. If none is present, fall back to the stack below. Mono is for IDs, scores and codes.

```css
--dh-font-sans: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--dh-font-mono: ui-monospace, "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace;
```

| Role | Size | Weight | Line-height | Tracking |
|---|---|---|---|---|
| Display (landing H1) | clamp(2.25rem, 5vw, 3.75rem) (36→60px) | 700 | 1.08 | -0.025em |
| H1 | clamp(1.75rem, 3vw, 2.25rem) (28→36px) | 700 | 1.15 | -0.02em |
| H2 | 1.5rem (24px) | 650 | 1.25 | -0.015em |
| H3 | 1.125rem (18px) | 600 | 1.35 | -0.01em |
| Body | 1rem (16px) | 400 | 1.6 | 0 |
| UI body | 0.9375rem (15px) | 400 | 1.5 | 0 |
| Label / button | 0.875rem (14px) | 600 | 1.2 | 0.005em |
| Caption | 0.8125rem (13px) | 400 | 1.4 | 0.01em |
| Eyebrow | 0.75rem (12px) | 600 | 1.2 | 0.08em, uppercase |
| Mono (IDs, scores) | 0.875rem (14px) | 500 | 1.4 | 0 |

Rules:
- `font-variant-numeric: tabular-nums` on `.vui-counter`, gauge numerals, quiz scores and timers, salary/match values, Credential IDs, table numerics and countdowns.
- Credential IDs render in mono, `letter-spacing: 0.04em`, `user-select: all`.
- Body line length caps at 70ch. Minimum text size is 12px (eyebrow only).
- Mobile (<640px): body stays 16px (prevents iOS input zoom), H1 1.75rem.

---

## 4. Layout Grid & Chrome Budgets

### Containers
- `--dh-container: 1200px` content, `1360px` for dashboards/tables. Side padding 24px (≥992px), 16px (<992px).
- Desktop spec width: **1440px**. Mobile spec width: **390px**. Zero horizontal scroll at both: test with `document.documentElement.scrollWidth <= innerWidth`.

### Chrome budgets (hard caps)
| Element | Desktop (≥992px) | Mobile (<992px) |
|---|---|---|
| Header (single component, all pages) | 64px | 56px |
| Page toolbar / filter bar | 52px, one row | horizontally scrollable chips, 44px |
| Footer | normal flow, no dock above it | same |
| Fixed chrome total | 64px | 56px (+ safe-area inset) |

### Header (the single navbar)
- Floating-pill style may remain on `/` desktop only, with `max-width: 1200px`, `top: 12px`, `height: 64px`. On mobile it becomes a full-width bar.
- Structure: `[brand] [primary nav] ··· [secondary actions] [CTA]`.
- Brand: logo + wordmark. **"CAREER PORTAL" subtitle hidden below 992px**, and never wraps (`white-space: nowrap`).
- CTA label never wraps: `white-space: nowrap`, text shortens to "Get Started" below 480px.
- Below 992px: all nav links, Campus TPO and Recruiter Portal collapse into a hamburger drawer (right-aligned, 44×44px). Header shows only brand + hamburger (+ compact CTA ≥360px).
- Header must never contain a form input. `/verify` lookup lives in the hero (below).
- `Home`, `Share`, `Dashboard`, `Roadmap`, `Passport`, `Resume` on `/passport`: primary links go into the nav/drawer; `Share` becomes an icon button (44px) in the page toolbar, not the header.

### Mobile drawer
Full-height sheet, `width: min(88vw, 360px)`, surface `--dh-surface`, 1px left border, links 48px tall, active link has a 3px `--dh-primary` left bar. Locks body scroll, traps focus, closes on Esc and backdrop.

### Page grammars
- **Student core pages:** 12-col grid, 24px gap. Main (8–9 cols) + context rail (3–4 cols). The rail stacks under main below 992px.
- **`/verify`:** centered column `max-width: 640px`. Hero holds the Credential ID form: input (flex 1, min-width 0) + Verify button; stacked on <480px.
- **`/jobs`:** toolbar one row (search, track select, workplace select, sort), then a 1/2/3-column card grid at 1/≥640/≥1100px.
- **`/passport`:** passport card max 720px, QR panel 160px square (120px mobile), actions row below.
- **Auth pages (`/login`, `/register`, `/tpo-login`):** single card `max-width: 440px`, 32px padding (24px mobile), header per budget above.

### 3D / motion framing
Gauge, route map and orbit sit in a `--dh-surface` card with 1px border, `--dh-r-lg`, 24px padding, never full-bleed, never over a gradient. Gauge min 220px, max 320px square. Route map scrolls inside its own `overflow-x: auto` container on desktop if overfull. Orbit canvas: aspect-ratio 16/10 (4/5 on mobile).

---

## 5. Component Blueprints & States

### Buttons
| Variant | Default | Hover | Active | Disabled |
|---|---|---|---|---|
| Primary | bg `--dh-primary`, text `--dh-primary-fg` | `--dh-primary-hover` | translateY(1px) | bg `--dh-surface-2`, text `--dh-ink-disabled` |
| Secondary | bg `--dh-surface`, 1px `--dh-border-strong`, text `--dh-ink` | bg `--dh-surface-2` | same + 1px shift | muted |
| Ghost | transparent, text `--dh-ink-2` | bg `--dh-surface-2` | same | muted |
| Destructive | bg `--dh-danger`, white text | darker 8% | same | muted |

Size: 44px height (mobile and primary actions), 36px compact (tables/toolbars). Padding 0 16px, radius `--dh-r-md`, label 14px/600, `white-space: nowrap`.
`.vui-shine-btn` shine sweep is allowed on Primary only; duration 600ms; disabled under reduced motion.

### OAuth button (Google)
- Always has a visible text label at every width: "Continue with Google" (≥480px), "Google" (<480px).
- Adds `aria-label="Continue with Google"`. Icon is `aria-hidden="true"`.
- Full width, 44px, secondary style.

### Inputs
- Height 44px, radius `--dh-r-md`, 1px `--dh-border-strong`, bg `--dh-surface`, text 16px.
- Placeholder `--dh-ink-3`, never truncated: parent flex children use `min-width: 0`, and inputs are never narrower than 160px.
- Label above, 13px/600 `--dh-ink-2`. Help/error text below, 13px.
- Error: border `--dh-danger`, message with an icon plus text (never color alone).
- Credential ID input: mono, `inputmode="text"`, `autocapitalize="characters"`, `autocomplete="off"`.

### Select (fixes double arrows)
```css
select.dh-select {
  appearance: none; -webkit-appearance: none; -moz-appearance: none;
  background: var(--dh-surface) url("assets/icons/chevron-down.svg") no-repeat right 12px center / 16px;
  padding: 0 40px 0 12px; height: 44px;
}
```
Remove any `▼` pseudo-element, wrapper glyph or Bootstrap `.form-select` background. Exactly one chevron.

### Cards
- bg `--dh-surface`, 1px `--dh-border`, `--dh-r-lg`, padding 24px (16px mobile), `--dh-shadow-1`.
- Hover (interactive cards only): border → `--dh-border-strong`, `--dh-shadow-2`, translateY(-1px). Spotlight via `--vui-mx/--vui-my` at ≤ 6% primary tint.
- **Job card:** avatar 40px square (see below), title (H3), company, one-line meta row (location · workplace · type). Match % appears only for authenticated users with a computed score, otherwise a "Sign in to see match" text link. Salary only if present. No repeated badges.
- **Job avatar (replaces gstatic favicons):** `<span class="dh-avatar">` with the company's first 1–2 letters, bg `--dh-primary-soft`, text `--dh-primary`, radius `--dh-r-md`, 600 weight. Optional local logo from `assets/` only; on image error, fall back to initials.
- **Credential result card (`/verify`):** success state uses `--dh-success-soft` bg, 1px `--dh-success`, check icon, holder, skill, issued date (tabular-nums), Credential ID (mono). Invalid state uses `--dh-danger-soft` with plain-language reason.

### Tabs / chips
- Tablist: 1px bottom border; tab height 44px; inactive text `--dh-ink-2`; active text `--dh-ink` with a 2px `--dh-primary` underline. Never rely on color alone for active state (also 600 weight).
- Category chips (`/quiz`, `/jobs`): horizontal `overflow-x: auto`, `scrollbar-width: none`, `scroll-snap-type: x proximity`, 8px gap, fade-edge mask on overflow. No visible scrollbar.

### Navigation (primary links)
Link 14px/500 `--dh-ink-2`, hover `--dh-ink` + bg `--dh-surface-2`, active `--dh-ink` + 2px `--dh-primary` underline (desktop) or left bar (drawer). Hit area 44px.

### Modals / drawers
Overlay `--dh-overlay`, panel `--dh-surface`, 1px border, `--dh-r-lg`, `--dh-shadow-2`, max-width 520px (bottom sheet on <640px, top radius 16px). Focus trap, Esc closes, restores focus to trigger, `role="dialog"` + `aria-modal="true"`.

### Focus & accessibility
```css
:focus-visible { outline: 2px solid var(--dh-ring); outline-offset: 2px; border-radius: inherit; }
```
Never `outline: none` without replacement. Targets ≥ 44×44px on touch. Icon-only buttons require `aria-label`. All form controls have programmatic names. Status uses icon + text.

### Skeleton loaders
Block bg `--dh-surface-2`, shimmer gradient `--dh-surface-2 → #E9EEF5 → --dh-surface-2`, 1400ms linear infinite, radius matches target. Job card skeleton: avatar circle + 2 text bars + meta bar. Disabled under reduced motion (static block).

### Badges (semantic only)
Allowed: status (Verified, Passed, In progress, Locked) and counts. Style: 12px/600, padding 2px 8px, `--dh-r-pill`, soft bg + text-variant color. A badge may not repeat a value shown within the same card.

---

## 6. Motion & 3D Integration Rules

### Tokens
```css
--dh-ease-out:    cubic-bezier(0.2, 0.8, 0.2, 1);
--dh-ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
--dh-dur-fast:    120ms;   /* hover, press */
--dh-dur-base:    200ms;   /* tabs, dropdowns, focus */
--dh-dur-slow:    320ms;   /* drawer, modal, accordions */
--dh-dur-reveal:  600ms;   /* scroll reveals, shine */
```

### Rules
- Animate `transform` and `opacity` only. No animating `width/height/top/left` on layout-critical elements.
- UI transitions use `--dh-ease-out`. Drawer/modal open uses `--dh-dur-slow`; close is 80% of that.
- **Preserved physics stay untouched:** gauge rAF count-up (~1200ms ease-out), route-map smooth-scroll, orbit raycaster/hover HUD, `scroll-dissolve` scrubber (scroll-linked, no time easing), `typing-character-fx`. Only wrap them in the framing rules in §4 and add reduced-motion guards where missing.
- `.vui-counter`: triggers once via `IntersectionObserver` (threshold 0.4), 900ms, `tabular-nums`.
- Spotlight tint ≤ 6% opacity, pointer devices only (`@media (hover: hover) and (pointer: fine)`).
- Page entry: a single 200ms fade + 8px translate on the main content; no staggered cascades over 6 items.
- `@media (prefers-reduced-motion: reduce)`: all durations → 0.01ms, no shine, no spotlight, no counter animation (show final value), gauge renders final state instantly, orbit pauses auto-rotate, skeleton shimmer off, smooth-scroll off.
- Never autoplay motion that lasts longer than 5s without a pause control.

---

## Acceptance Checklist (Antigravity must verify before finishing)
1. At 390px, `/`, `/login`, `/register`, `/passport`, `/verify`, `/jobs`, `/quiz`, `/tpo-login`: `scrollWidth <= 390`, hamburger visible and functional, no clipped or overlapping header items.
2. `/verify` Credential ID input is ≥ 160px wide at 390px with the full placeholder visible.
3. No "Disheera OS" dock on any page.
4. No request to `gstatic.com`, `cdn.tailwindcss.com` or `api.razorpay.com` outside `razorpay-checkout.html`. Zero failed font requests.
5. Google OAuth button has a visible label and accessible name at 390px.
6. Each `<select>` shows exactly one chevron.
7. `/jobs` shows no fabricated uniform metrics for unauthenticated users.
8. Gauge, route map, orbit, spotlight, counters and QR canvas behave exactly as before.
9. All text pairs meet WCAG AA (4.5:1 body, 3:1 large and UI graphics), and `:focus-visible` is visible on every control.
````

Two things to confirm before running this in Antigravity:
- **Fonts:** the audit doesn't name the font in `tokens.css`. If `assets/fonts/` contains a family you want to keep, set it as `--dh-font-sans`.
- **Dock Ctrl+K:** the file removes the dock but doesn't say whether to keep the `Ctrl+K` shortcut. Tell me if you want a proper command palette spec for it instead.