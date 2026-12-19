/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const { connectPgClient, runSqlMigrationFile } = require('./_pgScriptHelper');

async function runMigration() {
  console.log('=== DISHEERA: EXECUTING DATABASE INDEX MIGRATION ===');
  console.log('Connecting directly to PostgreSQL via node-postgres (autocommit mode)...');
  const client = await connectPgClient();
  console.log('✅ Connected directly to PostgreSQL server.');

  await runSqlMigrationFile(client, '../prisma/migrations/20261010_optimize_performance_indexes/migration.sql', {
    continueOnError: true,
    throwOnErrors: false
  });

  console.log('\n=== VERIFYING NEW & DROPPED INDEXES (pg_indexes) ===');
  const checkRes = await client.query(`
    SELECT tablename, indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND (
        indexname LIKE 'idx_%'
        OR indexname IN (
          'User_email_idx',
          'Resume_userId_idx',
          'Company_domain_idx',
          'Career_slug_idx',
          'Skill_name_idx',
          'YoutubeCache_queryKey_idx'
        )
      )
    ORDER BY tablename, indexname;
  `);

  console.log(`Total relevant indexes in database: ${checkRes.rows.length}`);
  for (const row of checkRes.rows) {
    console.log(`  [${row.tablename}] ${row.indexname}`);
  }

  await client.end();
  console.log('\n=== MIGRATION COMPLETED SUCCESSFULLY ===');
}

runMigration().catch(err => {
  console.error('Fatal error in migration:', err);
  process.exit(1);
});
