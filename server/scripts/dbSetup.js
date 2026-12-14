import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from '../db/pool.js';
import { runMigrations } from '../db/migrate.js';
import { readSql } from '../db/sqlFile.js';

const DB_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../db');

const client = await pool.connect();
try {
  const {rows} = await client.query('SELECT current_database() AS name');
  const name = rows[0].name;
  const existing = await client.query("SELECT to_regclass('public.users') AS found");

  if (existing.rows[0].found !== null) {
    console.error(`The database "${name}" already has tables.`);
    console.error('db:setup only fills an empty database. Use npm run db:migrate instead.');
    process.exitCode = 1;
  } else {
    await client.query(await readSql(path.join(DB_DIR, 'schema.sql')));
    await client.query('SET search_path TO public');
    await client.query(await readSql(path.join(DB_DIR, 'seed.sql')));
    await client.query('SET search_path TO public');

    const count = await runMigrations(client);
    console.log(`Database "${name}" is ready (${count} newer migrations applied).`);
  }
} finally {
  client.release();
  await pool.end();
}