/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const assert = require('assert');
const { revokeToken, revokeAllUserTokens, isTokenRevoked } = require('../server/utils/jwtRevocation');

(async () => {
  const tok1 = 'hdr.payload.sig_test_1';
  assert.strictEqual(await isTokenRevoked(tok1, { id: 'u1', iat: 100 }), false);

  await revokeToken(tok1, Math.floor(Date.now() / 1000) + 3600);
  assert.strictEqual(await isTokenRevoked(tok1, { id: 'u1', iat: 100 }), true);

  const tok2 = 'hdr.payload.sig_test_2';
  await revokeAllUserTokens('u2');
  const now = Math.floor(Date.now() / 1000);
  assert.strictEqual(await isTokenRevoked(tok2, { id: 'u2', iat: now - 10 }), true);
  assert.strictEqual(await isTokenRevoked(tok2, { id: 'u2', iat: now + 60 }), false);

  console.log('SUCCESS: Distributed JWT revocation unit assertions passed.');
  process.exit(0);
})();
