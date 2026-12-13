import 'dotenv/config';
import pool from '../db/pool.js';
import { runMigrations } from '../db/migrate.js';

const baseline = process.argv.includes('--baseline');

async function tableExists(client, name) {
  const result = await client.query('SELECT to_regclass($1) AS found', [`public.${name}`]);
  return result.rows[0].found !== null;
}

const client = await pool.connect();
try {
  const tracked = await tableExists(client, 'schema_migrations');
  const hasData = await tableExists(client, 'users');

  if (!tracked && hasData && !baseline) {
    console.error('This database was set up before migrations were tracked.');
    console.error('If it already has every migration, run once: npm run db:migrate -- --baseline');
    process.exitCode = 1;
  } else {
    const count = await runMigrations(client, { baseline });
    if (baseline) console.log(`Marked ${count} migrations as already applied.`);
    else console.log(count > 0 ? `Applied ${count} migrations.` : 'The database is up to date.');
  }
} finally {
  client.release();
  await pool.end();
}