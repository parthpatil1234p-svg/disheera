/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 */
/**
 * Firebase Cloud Functions v2 Entry Point for Disheera Backend API.
 * Lazily loads ./app/server so Firebase CLI deployment analysis never boots DB pools at parse time.
 */
process.env.FIREBASE_FUNCTIONS = process.env.FIREBASE_FUNCTIONS || '1';

const { onRequest } = require('firebase-functions/v2/https');

let cachedApp = null;
function getApp() {
  if (!cachedApp) {
    cachedApp = require('./app/server');
  }
  return cachedApp;
}

exports.api = onRequest(
  {
    region: 'asia-south1',
    memory: '1GiB',
    timeoutSeconds: 60,
    cors: false
  },
  (req, res) => getApp()(req, res)
);
