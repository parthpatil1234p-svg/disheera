/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 */
/**
 * sync-server.js — Syncs ../server source into ./app for Firebase Cloud Functions deployment.
 * Excludes node_modules, .env* secrets, runtime uploads/data, and git metadata.
 */
const fs = require('fs');
const path = require('path');

const SERVER_DIR = path.resolve(__dirname, '..', 'server');
const DEST_DIR = path.resolve(__dirname, 'app');

const EXCLUDED_DIRS = new Set(['node_modules', '.git', 'uploads', 'logs', 'tests', '.amplify']);
const EXCLUDED_FILES = new Set(['.env', '.env.local', '.env.production', '.env.development', 'call_logs.json', 'support_tickets.json', 'radar_overrides.json']);

function copyRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      copyRecursive(path.join(src, entry.name), path.join(dest, entry.name));
    } else if (entry.isFile()) {
      if (EXCLUDED_FILES.has(entry.name) || entry.name.startsWith('.env.')) continue;
      fs.copyFileSync(path.join(src, entry.name), path.join(dest, entry.name));
    }
  }
}

if (fs.existsSync(DEST_DIR)) {
  fs.rmSync(DEST_DIR, { recursive: true, force: true });
}
copyRecursive(SERVER_DIR, DEST_DIR);
console.log(`Synced backend source from ${SERVER_DIR} -> ${DEST_DIR}`);
