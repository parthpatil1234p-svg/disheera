/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const { connectPgClient, runSqlMigrationFile } = require('./_pgScriptHelper');

async function main() {
  console.log('=== DISHEERA: EXECUTING RLS INITPLAN OPTIMIZATION & POLICY DEDUPLICATION ===');
  const client = await connectPgClient();
  console.log('✅ Connected to database.');

  await runSqlMigrationFile(client, '../prisma/migrations/20261018_optimize_rls_initplan_and_deduplicate/migration.sql');

  console.log('\n=== 1. AUDITING FOR MULTIPLE PERMISSIVE POLICIES ===');
  const dupesRes = await client.query(`
    SELECT
      schemaname,
      tablename,
      roles,
      cmd,
      count(*) AS policy_count,
      array_agg(policyname) AS policies
    FROM (
      SELECT
        schemaname,
        tablename,
        policyname,
        cmd,
        unnest(roles) AS roles
      FROM pg_policies
      WHERE schemaname = 'public' AND permissive = 'PERMISSIVE'
    ) p
    GROUP BY schemaname, tablename, roles, cmd
    HAVING count(*) > 1
    ORDER BY tablename, roles, cmd;
  `);

  if (dupesRes.rows.length === 0) {
    console.log('🎉 0 MULTIPLE PERMISSIVE POLICIES FOUND! Supabase database linter 0006 is 100% clean.');
  } else {
    console.warn(`⚠️ Notice: Found ${dupesRes.rows.length} actions with multiple permissive policies:`);
    console.table(dupesRes.rows);
  }

  console.log('\n=== 2. AUDITING FOR UNCACHED auth.uid() CALLS (auth_rls_initplan) ===');
  const initPlanRes = await client.query(`
    SELECT
      schemaname,
      tablename,
      policyname,
      cmd,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        (qual ~* 'auth\\.[a-z_]+\\(\\)' AND NOT qual ~* '\\(select auth\\.[a-z_]+\\(\\)\\)')
        OR (with_check ~* 'auth\\.[a-z_]+\\(\\)' AND NOT with_check ~* '\\(select auth\\.[a-z_]+\\(\\)\\)')
      );
  `);

  if (initPlanRes.rows.length === 0) {
    console.log('🎉 0 UNCACHED auth.*() CALLS FOUND! Supabase database linter 0003 is 100% clean.');
  } else {
    console.warn(`⚠️ Notice: Still found ${initPlanRes.rows.length} policies without InitPlan:`);
    console.table(initPlanRes.rows);
  }

  console.log('\n=== CURRENT PUBLIC RLS POLICIES SUMMARY ===');
  const polCountRes = await client.query(`
    SELECT tablename, count(*) as total_policies
    FROM pg_policies
    WHERE schemaname = 'public'
    GROUP BY tablename
    ORDER BY tablename;
  `);
  console.table(polCountRes.rows);

  await client.end();
}

main().catch(err => {
  console.error('\nFatal error executing migration:', err);
  process.exit(1);
});
