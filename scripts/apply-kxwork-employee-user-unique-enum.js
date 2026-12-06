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
  'src/database/postgres/prisma/migrations/20261206030000_kxwork_employee_user_unique_and_employment_type_enum/migration.sql'
);

const c = new Client({
  connectionString: process.env.DIRECT_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await c.connect();
  await c.query(readFileSync(sqlPath, 'utf8'));

  console.log('APPLIED.');
  const vals = await c.query(
    `SELECT enumlabel FROM pg_enum
     WHERE enumtypid = '"KxWorkHistoryChangeType"'::regtype
     ORDER BY enumsortorder`
  );
  console.log('Enum values:');
  console.table(vals.rows);

  const idx = await c.query(
    `SELECT indexname, indexdef FROM pg_indexes
     WHERE tablename = 'kxwork_employees' AND indexname LIKE '%userId%'`
  );
  console.log('userId indexes:');
  console.table(idx.rows);
} catch (err) {
  console.error('FAIL:', err.message);
  process.exitCode = 1;
} finally {
  await c.end();
}