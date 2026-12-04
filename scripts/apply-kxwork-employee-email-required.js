// scripts/apply-kxwork-employee-email-required.js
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
  'src/database/postgres/prisma/migrations/20261204030001_kxwork_employee_email_required/migration.sql'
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
  const cols = await c.query(
    `SELECT column_name, data_type, is_nullable
     FROM information_schema.columns
     WHERE table_name = 'kxwork_employees' AND column_name = 'email'`
  );
  console.log('email column:');
  console.table(cols.rows);

  const idx = await c.query(
    `SELECT indexname, indexdef
     FROM pg_indexes
     WHERE tablename = 'kxwork_employees' AND indexname LIKE '%email%'`
  );
  console.log('email indexes:');
  console.table(idx.rows);
} catch (err) {
  console.error('FAIL:', err.message);
  process.exitCode = 1;
} finally {
  await c.end();
}