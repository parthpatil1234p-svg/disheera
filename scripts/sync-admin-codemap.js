#!/usr/bin/env node
/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * sync-admin-codemap.js
 * Copies the latest .show-my-code/ outputs into admin-client/codemap/
 * so the team always has an up-to-date interactive Architecture Map,
 * Hinglish explainer video, PDF report, and SVG/PNG exports inside Admin Panel.
 *
 * Usage:
 *   node scripts/sync-admin-codemap.js
 *   npm run codemap:sync
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '.show-my-code');
const DEST = path.join(ROOT, 'admin-client', 'codemap');

const ASSETS = [
  'index.html',
  'video.mp4',
  'video.jpg',
  'report.pdf',
  'map.png',
  'map-light.png',
  'map.svg',
];

function getGitInfo() {
  try {
    const commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
    const lastMessage = execSync('git log -1 --pretty=%s', { cwd: ROOT, encoding: 'utf8' }).trim();
    return { commit, branch, lastMessage };
  } catch {
    return { commit: 'unknown', branch: 'main', lastMessage: '' };
  }
}

function injectAdminBackButton(html) {
  const marker = '<!-- disheera-admin-back-pill -->';
  if (html.includes(marker)) return html;

  const snippet = `${marker}
<style>
  .disheera-admin-return {
    position: fixed;
    left: 16px;
    bottom: 16px;
    z-index: 99999;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-radius: 9999px;
    background: #ffffff;
    color: #0f172a;
    border: 1px solid #cbd5e1;
    box-shadow: 0 10px 25px -8px rgba(15, 23, 42, 0.22);
    font-family: Inter, system-ui, -apple-system, sans-serif;
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
    transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
  }
  .disheera-admin-return:hover {
    transform: translateY(-1px);
    background: #eff6ff;
    border-color: #2563eb;
    color: #2563eb;
  }
  @media (max-width: 640px) {
    .disheera-admin-return { left: 10px; bottom: 10px; padding: 6px 12px; font-size: 11px; }
  }
</style>
<a class="disheera-admin-return" href="../index.html" title="Return to Disheera Admin Panel">
  <span aria-hidden="true">&#8592;</span>
  <span>Admin Panel</span>
</a>
</body>`;

  if (html.includes('</body>')) {
    return html.replace('</body>', snippet);
  }
  return html + '\n' + snippet;
}

function main() {
  if (!fs.existsSync(SRC)) {
    console.error(`[codemap:sync] Missing source directory: ${SRC}`);
    console.error('[codemap:sync] Run /show-my-code first to generate .show-my-code/ outputs.');
    process.exit(1);
  }

  fs.mkdirSync(DEST, { recursive: true });

  const copied = [];
  const skipped = [];

  for (const file of ASSETS) {
    const srcFile = path.join(SRC, file);
    const destFile = path.join(DEST, file);
    if (!fs.existsSync(srcFile)) {
      skipped.push(file);
      continue;
    }

    if (file === 'index.html') {
      const rawHtml = fs.readFileSync(srcFile, 'utf8');
      fs.writeFileSync(destFile, injectAdminBackButton(rawHtml), 'utf8');
    } else {
      fs.copyFileSync(srcFile, destFile);
    }
    copied.push(file);
  }

  let stats = null;
  let parts = null;
  let layers = null;
  const codemapPath = path.join(SRC, 'codemap.json');
  if (fs.existsSync(codemapPath)) {
    try {
      const cm = JSON.parse(fs.readFileSync(codemapPath, 'utf8'));
      stats = cm.project?.stats || null;
      parts = Array.isArray(cm.nodes) ? cm.nodes.length : null;
      layers = Array.isArray(cm.layers) ? cm.layers.length : null;
    } catch {
      // Ignore malformed JSON metadata
    }
  }

  const meta = {
    updatedAt: new Date().toISOString(),
    git: getGitInfo(),
    stats,
    parts,
    layers,
    assets: copied,
  };
  fs.writeFileSync(path.join(DEST, 'meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

  console.log(`[codemap:sync] Synced ${copied.length} asset(s) to admin-client/codemap/`);
  console.log(`  Copied:  ${copied.join(', ')}`);
  if (skipped.length) console.log(`  Skipped: ${skipped.join(', ')}`);
  console.log(`  Commit:  ${meta.git.commit} (${meta.git.branch})`);
}

main();
