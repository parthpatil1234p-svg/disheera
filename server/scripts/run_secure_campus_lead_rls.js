/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const { connectPgClient, runSqlMigrationFile } = require('./_pgScriptHelper');

async function main() {
  console.log('=== DISHEERA: SECURING CAMPUS LEAD RLS INSERT POLICY ===');
  const client = await connectPgClient();
  console.log('✅ Connected to database.');

  await runSqlMigrationFile(client, '../prisma/migrations/20261018_secure_campus_lead_rls/migration.sql');

  console.log('\n=== VERIFYING CAMPUS LEAD POLICIES IN pg_policies ===');
  const res = await client.query(`
    SELECT
      schemaname,
      tablename,
      policyname,
      cmd,
      roles,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'CampusLead';
  `);

  console.table(res.rows);

  const insertPol = res.rows.find(r => r.cmd === 'INSERT');
  if (insertPol && insertPol.with_check && insertPol.with_check !== 'true') {
    console.log('🎉 VERIFICATION SUCCESSFUL: CampusLead INSERT policy is properly constrained!');
    console.log(`WITH CHECK expression: ${insertPol.with_check}`);
  } else {
    throw new Error('Verification failed: WITH CHECK is still permissive or missing.');
  }

  await client.end();
}

main().catch(err => {
  console.error('\nFatal error executing migration:', err);
  process.exit(1);
});
