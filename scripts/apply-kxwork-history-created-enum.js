// scripts/apply-kxwork-history-created-enum.js
import 'dotenv/config';
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const { Client } = pg;
const __dirname = dirname(fileURLToPath(import.meta.url));
const sqlPath = join(
  __dirname,
  '..',
  'src/database/postgres/prisma/migrations/20261204030002_kxwork_history_created_enum/migration.sql'
);

const c = new Client({
  connectionString: process.env.DIRECT_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await c.connect();
  const sql = readFileSync(sqlPath, 'utf8');
  await c.query(sql);

  console.log('APPLIED.');
  const vals = await c.query(
    `SELECT enumlabel FROM pg_enum
     WHERE enumtypid = '"KxWorkHistoryChangeType"'::regtype
     ORDER BY enumsortorder`
  );
  console.log('Enum values:');
  console.table(vals.rows);
} catch (err) {
  console.error('FAIL:', err.message);
  process.exitCode = 1;
} finally {
  await c.end();
}