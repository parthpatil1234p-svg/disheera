/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

/**
 * Connects directly to PostgreSQL via DIRECT_URL or DATABASE_URL.
 */
async function connectPgClient() {
  const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!directUrl) {
    throw new Error('Neither DIRECT_URL nor DATABASE_URL found in environment.');
  }
  const client = new Client({
    connectionString: directUrl,
    ssl: { rejectUnauthorized: process.env.DB_SSL_STRICT !== 'false' }
  });
  await client.connect();
  return client;
}

/**
 * Splits a SQL migration file into semicolon-delimited statements and executes them sequentially.
 */
async function runSqlMigrationFile(client, migrationRelPath, options = {}) {
  const { continueOnError = false, throwOnErrors = !continueOnError } = options;
  const migrationPath = path.join(__dirname, migrationRelPath);
  const rawSql = fs.readFileSync(migrationPath, 'utf8');

  const cleanSql = rawSql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  const statements = cleanSql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  console.log(`Found ${statements.length} SQL statements to execute.\n`);

  let executed = 0;
  let errors = 0;

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    const firstLine = stmt.replace(/\s+/g, ' ').substring(0, 85);
    process.stdout.write(`[${i + 1}/${statements.length}] ${firstLine}... `);
    try {
      const startTime = Date.now();
      await client.query(stmt);
      const elapsed = Date.now() - startTime;
      console.log(`✅ OK (${elapsed} ms)`);
      executed++;
    } catch (err) {
      console.log('❌ FAIL');
      console.error(`   Error: ${err.message}`);
      errors++;
      if (!continueOnError) throw err;
    }
  }

  console.log(`\nExecution finished: ${executed} succeeded, ${errors} failed.`);
  if (throwOnErrors && errors > 0) {
    throw new Error(`${errors} statements failed during migration.`);
  }
  return { executed, errors, total: statements.length };
}

module.exports = { connectPgClient, runSqlMigrationFile };
