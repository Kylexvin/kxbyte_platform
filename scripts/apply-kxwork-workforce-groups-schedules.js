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
  'src/database/postgres/prisma/migrations/20261206030001_kxwork_workforce_groups_and_schedules/migration.sql'
);

const c = new Client({
  connectionString: process.env.DIRECT_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await c.connect();
  await c.query(readFileSync(sqlPath, 'utf8'));

  console.log('APPLIED.');
  for (const t of [
    'kxwork_workforce_groups',
    'kxwork_workforce_group_memberships',
    'kxwork_schedules',
    'kxwork_schedule_days',
    'kxwork_schedule_breaks',
  ]) {
    const cols = await c.query(
      `SELECT column_name, data_type, is_nullable
       FROM information_schema.columns
       WHERE table_name = $1
       ORDER BY ordinal_position`,
      [t]
    );
    console.log(`\n${t} (${cols.rows.length} cols):`);
    console.table(cols.rows);
  }
} catch (err) {
  console.error('FAIL:', err.message);
  process.exitCode = 1;
} finally {
  await c.end();
}