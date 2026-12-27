/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * scripts/ensure_github_unique_index.js
 * Checks for duplicate non-null User.githubId values and creates a partial
 * unique index to close concurrent race conditions on the 1:1 GitHub limit.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { connectPrisma, prisma } = require('../config/prisma');

async function main() {
  await connectPrisma();

  const dupes = await prisma.$queryRaw`
    SELECT "githubId", COUNT(*)::int AS cnt
    FROM "User"
    WHERE "githubId" IS NOT NULL AND "githubId" <> ''
    GROUP BY "githubId"
    HAVING COUNT(*) > 1
  `;

  if (Array.isArray(dupes) && dupes.length > 0) {
    console.warn('⚠️ Found duplicate githubId rows — resolve these before adding unique index:');
    console.table(dupes);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }

  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_user_github_id_unique"
    ON "User" ("githubId")
    WHERE "githubId" IS NOT NULL AND "githubId" <> '';
  `);

  console.log('✅ Partial unique index "idx_user_github_id_unique" verified on "User"("githubId") (0 duplicates).');
  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

main().catch((err) => {
  console.error('[ensure_github_unique_index] FAILED:', err.message);
  process.exit(1);
});
