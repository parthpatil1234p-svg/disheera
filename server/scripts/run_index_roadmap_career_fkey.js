/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const { connectPgClient, runSqlMigrationFile } = require('./_pgScriptHelper');

async function main() {
  console.log('=== DISHEERA: CREATING COVERING INDEX FOR ROADMAP CAREER_ID FK ===');
  const client = await connectPgClient();
  console.log('✅ Connected to database.');

  await runSqlMigrationFile(client, '../prisma/migrations/20261018_index_roadmap_career_fkey/migration.sql');

  console.log('\n=== VERIFYING ROADMAP FOREIGN KEY COVERING INDEX ===');
  const res = await client.query(`
    SELECT
      c.relname AS table_name,
      i.relname AS index_name,
      pg_get_indexdef(x.indexrelid) AS index_def
    FROM pg_index x
    JOIN pg_class c ON c.oid = x.indrelid
    JOIN pg_class i ON i.oid = x.indexrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' 
      AND c.relname = 'Roadmap' 
      AND i.relname = 'Roadmap_careerId_idx';
  `);

  if (res.rows.length > 0) {
    console.log('🎉 COVERING INDEX SUCCESSFULLY CREATED AND VERIFIED:');
    console.table(res.rows);
  } else {
    throw new Error('Verification failed: Roadmap_careerId_idx was not found.');
  }

  await client.end();
}

main().catch(err => {
  console.error('\nFatal error executing migration:', err);
  process.exit(1);
});
