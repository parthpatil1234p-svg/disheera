/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./client/index.html",
    "./client/js/vui-enhance.js",
    "./client/js/landing.js",
    "./client/js/dh-drawer.js"
  ],
  theme: {
    extend: {
      colors: {
        "primary": "#004ac6",
        "primary-container": "#2563eb",
        "primary-fixed": "#dbe1ff",
        "on-primary-fixed-variant": "#003ea8",
        "secondary": "#006d44",
        "secondary-container": "#7df7b6",
        "secondary-fixed": "#80fab9",
        "on-secondary-container": "#007147",
        "surface-pure": "#FFFFFF",
        "canvas-white": "#F7F9FD",
        "surface-muted": "#F1F4FA",
        "border-whisper": "#E2E8F0",
        "border-outline": "#CBD5E1",
        "slate-body": "#334155",
        "slate-caption": "#475569",
        "on-background": "#0F172A",
        "blue-soft": "#EFF6FF",
        "emerald-soft": "#ECFDF5",
        "coral-danger": "#DC4B4B"
      },
      fontFamily: {
        "display": ["Outfit", "sans-serif"],
        "headline-lg": ["Outfit", "sans-serif"],
        "headline-md": ["Outfit", "sans-serif"],
        "headline-sm": ["Outfit", "sans-serif"],
        "body-base": ["Inter", "sans-serif"],
        "body-sm": ["Inter", "sans-serif"],
        "body-sm-medium": ["Inter", "sans-serif"],
        "caption": ["Inter", "sans-serif"],
        "code-base": ["Inter", "monospace"],
        "code-sm": ["Inter", "monospace"]
      },
      fontSize: {
        "display": ["48px", { lineHeight: "56px", letterSpacing: "-0.02em", fontWeight: "700" }],
        "headline-lg": ["32px", { lineHeight: "40px", letterSpacing: "-0.02em", fontWeight: "600" }],
        "headline-md": ["24px", { lineHeight: "32px", letterSpacing: "-0.015em", fontWeight: "600" }],
        "headline-sm": ["20px", { lineHeight: "28px", letterSpacing: "-0.01em", fontWeight: "600" }],
        "body-base": ["16px", { lineHeight: "25.6px", fontWeight: "400" }],
        "body-sm": ["14px", { lineHeight: "22.4px", fontWeight: "400" }],
        "body-sm-medium": ["14px", { lineHeight: "22.4px", fontWeight: "500" }],
        "caption": ["12px", { lineHeight: "16px", letterSpacing: "0.02em", fontWeight: "600" }],
        "code-base": ["14px", { lineHeight: "20px", fontWeight: "500" }],
        "code-sm": ["12px", { lineHeight: "16px", fontWeight: "500" }]
      },
      spacing: {
        "space-xs": "0.25rem",
        "space-sm": "0.5rem",
        "space-md": "1rem",
        "space-lg": "1.5rem",
        "space-xl": "2rem",
        "space-2xl": "3rem",
        "margin-mobile": "1rem",
        "margin": "1.5rem"
      }
    }
  },
  plugins: []
};
