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
const crypto = require('crypto');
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
  // 1. Replace the native sidebar footer ("Made with Show My Code") with a Back to Admin Panel link
  const origFoot = [
    "    var foot = h('div', 'sb-foot');",
    "    if (o.brandIcon) {",
    "      var img = h('img');",
    "      attrs(img, { src: o.brandIcon, alt: '', width: 16, height: 16 });",
    "      foot.appendChild(img);",
    "    } else foot.appendChild(brandMark(16));",
    "    var made = h('span', null, 'Made with ');",
    "    made.appendChild(h('b', null, 'Show My Code'));",
    "    foot.appendChild(made);",
  ].join('\n');

  const newFoot = [
    "    var foot = h('a', 'sb-foot disheera-sb-home');",
    "    attrs(foot, { href: '../', title: 'Return to Disheera Admin Panel' });",
    "    foot.appendChild(h('span', 'disheera-sb-arrow', '\\u2190'));",
    "    var back = h('span', null, 'Back to ');",
    "    back.appendChild(h('b', null, 'Admin Panel'));",
    "    foot.appendChild(back);",
  ].join('\n');

  let out = html.replace(origFoot, newFoot);

  // 2. Add minimal styling so the sidebar footer link feels completely native
  const marker = '<!-- disheera-admin-sb-home-style -->';
  if (!out.includes(marker)) {
    const styleSnippet = `${marker}
<style>
  .disheera-sb-home {
    text-decoration: none;
    cursor: pointer;
    border-radius: 6px;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .disheera-sb-home:hover {
    background: rgba(37, 99, 235, 0.14);
    color: var(--text, #f8fafc);
  }
  .disheera-sb-home:hover b {
    color: #3b82f6;
  }
  .disheera-sb-arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 5px;
    background: #2563eb;
    color: #ffffff;
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    flex-shrink: 0;
  }
</style>
</head>`;
    out = out.includes('</head>') ? out.replace('</head>', styleSnippet) : out + styleSnippet;
  }

  // 3. Recompute SHA-256 CSP hashes for all inline <style> and executable <script> tags
  //    so the page's strict <meta http-equiv="Content-Security-Policy"> allows our edits.
  const styleHashes = [];
  for (const m of out.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    const hash = crypto.createHash('sha256').update(m[1], 'utf8').digest('base64');
    styleHashes.push(`'sha256-${hash}'`);
  }
  const scriptHashes = [];
  for (const m of out.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1] || '';
    if (/type\s*=\s*["']application\/json["']/i.test(attrs)) continue;
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const hash = crypto.createHash('sha256').update(m[2], 'utf8').digest('base64');
    scriptHashes.push(`'sha256-${hash}'`);
  }

  out = out.replace(
    /(<meta\s+http-equiv="Content-Security-Policy"\s+content=")([^"]+)(")/i,
    (full, pre, content, post) => {
      let updated = content;
      if (scriptHashes.length) {
        updated = updated.replace(/script-src\s+[^;]+/i, `script-src ${scriptHashes.join(' ')}`);
      }
      if (styleHashes.length) {
        updated = updated.replace(/style-src\s+[^;]+/i, `style-src ${styleHashes.join(' ')}`);
      }
      return `${pre}${updated}${post}`;
    }
  );

  return out;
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
