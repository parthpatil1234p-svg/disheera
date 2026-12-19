/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
require('../server/utils/domMatrixPolyfill');

/**
 * api/index.js — Vercel Serverless Function Bridge
 * Disheera Technologies Inc. · Enterprise Distributed Architecture
 */
process.env.VERCEL = process.env.VERCEL || '1';

const app = require('../server/server');

module.exports = app;
