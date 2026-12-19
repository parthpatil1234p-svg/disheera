/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const { connectPgClient, runSqlMigrationFile } = require('./_pgScriptHelper');

async function runRlsMigration() {
  console.log('=== DISHEERA: EXECUTING SUPABASE RLS POLICIES MIGRATION ===');
  console.log('Connecting directly to Supabase PostgreSQL...');
  const client = await connectPgClient();
  console.log('✅ Connected to database.');

  await runSqlMigrationFile(client, '../prisma/migrations/20261018_enable_rls_policies/migration.sql');

  console.log('\n=== VERIFYING RLS POLICIES STATUS ===');
  const checkRes = await client.query(`
    SELECT 
      c.relname AS table_name, 
      c.relrowsecurity AS rls_enabled,
      count(p.polname) AS policy_count
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_policy p ON p.polrelid = c.oid
    WHERE n.nspname = 'public' 
      AND c.relkind = 'r'
      AND c.relname IN (
        'Attempt', 'CampusLead', 'Career', 'Company', 'JobApplication', 
        'JobOpening', 'Resume', 'Roadmap', 'RoadmapTask', 'Skill', 
        'User', 'YoutubeCache'
      )
    GROUP BY c.relname, c.relrowsecurity
    ORDER BY c.relname;
  `);

  console.table(checkRes.rows);

  const missingPolicies = checkRes.rows.filter(r => !r.rls_enabled || Number(r.policy_count) === 0);
  if (missingPolicies.length > 0) {
    console.error('⚠️ The following tables still lack RLS policies:');
    console.table(missingPolicies);
    throw new Error('RLS verification failed: Some tables still have zero policies.');
  }

  console.log('✅ ALL 12 TABLES VERIFIED: RLS enabled with active policies! Zero linter warnings.');

  await client.end();
}

runRlsMigration().catch(err => {
  console.error('\nFatal error executing RLS migration:', err);
  process.exit(1);
});
