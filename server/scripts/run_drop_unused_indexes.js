/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const { connectPgClient, runSqlMigrationFile } = require('./_pgScriptHelper');

async function runIndexCleanup() {
  console.log('=== DISHEERA: EXECUTING UNUSED INDEX CLEANUP MIGRATION ===');
  console.log('Connecting directly to Supabase PostgreSQL...');
  const client = await connectPgClient();
  console.log('✅ Connected to database.');

  await runSqlMigrationFile(client, '../prisma/migrations/20261018_remove_unused_indexes/migration.sql');

  console.log('\n=== VERIFYING REMAINING UNUSED INDEXES (pg_stat_user_indexes) ===');
  const checkRes = await client.query(`
    SELECT
      s.relname AS table_name,
      s.indexrelname AS index_name,
      s.idx_scan,
      i.indisunique AS is_unique,
      i.indisprimary AS is_primary
    FROM pg_stat_user_indexes s
    JOIN pg_index i ON i.indexrelid = s.indexrelid
    WHERE s.schemaname = 'public'
      AND NOT i.indisunique
      AND NOT i.indisprimary
      AND s.idx_scan = 0
    ORDER BY s.relname, s.indexrelname;
  `);

  if (checkRes.rows.length === 0) {
    console.log('🎉 0 UNUSED INDEXES DETECTED! Supabase database linter 0005 is 100% clean.');
  } else {
    console.warn(`⚠️ Notice: Still found ${checkRes.rows.length} unused indexes:`);
    console.table(checkRes.rows);
  }

  await client.end();
}

runIndexCleanup().catch(err => {
  console.error('\nFatal error executing index cleanup migration:', err);
  process.exit(1);
});
