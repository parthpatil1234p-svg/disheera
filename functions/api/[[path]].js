/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
import { proxyToBackend } from '../../lib/cfProxy.js';

export function onRequest(context) {
  return proxyToBackend(context);
}
