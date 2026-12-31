#!/usr/bin/env node
/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * sync-design-tokens.mjs
 * Syncs canonical --dh-* tokens from frontend/src/styles/tokens.css
 * into client/css/tokens.css and admin-client/css/tokens.css.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CANONICAL_PATH = path.join(ROOT, 'frontend', 'src', 'styles', 'tokens.css');
const CLIENT_TOKENS_PATH = path.join(ROOT, 'client', 'css', 'tokens.css');
const ADMIN_TOKENS_PATH = path.join(ROOT, 'admin-client', 'css', 'tokens.css');

const canonicalCss = fs.readFileSync(CANONICAL_PATH, 'utf8').trim();
const START_MARKER = '/* === DH_TOKENS_START (auto-synced from frontend/src/styles/tokens.css) === */';
const END_MARKER = '/* === DH_TOKENS_END === */';

function injectTokens(targetPath, aliasBlock) {
  let existing = fs.existsSync(targetPath) ? fs.readFileSync(targetPath, 'utf8') : '';
  const startIdx = existing.indexOf(START_MARKER);
  const endIdx = existing.indexOf(END_MARKER);
  const wrapped = `${START_MARKER}\n${canonicalCss}\n${aliasBlock}\n${END_MARKER}`;

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    existing = `${existing.slice(0, startIdx)}${wrapped}${existing.slice(endIdx + END_MARKER.length)}`;
  } else {
    existing = `${wrapped}\n\n${existing}`;
  }
  fs.writeFileSync(targetPath, existing, 'utf8');
  console.log(`Synced --dh-* tokens -> ${path.relative(ROOT, targetPath)}`);
}

injectTokens(
  CLIENT_TOKENS_PATH,
  `:root {
  --color-background: var(--dh-canvas);
  --color-surface: var(--dh-card);
  --color-surface-muted: var(--dh-sunken);
  --color-surface-blue: var(--dh-primary-tint);
  --color-primary-600: var(--dh-primary);
  --color-primary-700: var(--dh-primary-hover);
  --color-success: var(--dh-verified);
  --color-success-bg: var(--dh-verified-bg);
  --color-warning: var(--dh-warning);
  --color-warning-bg: var(--dh-warning-bg);
  --color-danger: var(--dh-danger);
  --color-danger-bg: var(--dh-danger-bg);
}`
);

injectTokens(
  ADMIN_TOKENS_PATH,
  `:root {
  --bg: var(--dh-canvas);
  --surface: var(--dh-card);
  --surface-2: var(--dh-sunken);
  --border: var(--dh-border);
  --text: var(--dh-ink);
  --text-body: var(--dh-ink-2);
  --text-dim: var(--dh-ink-muted);
  --primary: var(--dh-primary);
  --primary-hover: var(--dh-primary-hover);
  --primary-soft: var(--dh-primary-tint);
  --success: var(--dh-verified);
  --warning: var(--dh-warning);
  --danger: var(--dh-danger);
}`
);
