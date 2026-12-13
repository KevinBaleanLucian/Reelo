import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSql } from './sqlFile.js';

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

export async function listMigrations() {
  const files = await readdir(MIGRATIONS_DIR);
  return files.filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
}

export async function runMigrations(client, { baseline = false, log = console.log } = {}) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const result = await client.query('SELECT name FROM public.schema_migrations');
  const done = new Set(result.rows.map((row) => row.name));

  let count = 0;
  for (const file of await listMigrations()) {
    if (done.has(file)) continue;

    if (!baseline) {
      log(`Applying ${file}`);
      await client.query(await readSql(path.join(MIGRATIONS_DIR, file)));
    }

    await client.query('INSERT INTO public.schema_migrations (name) VALUES ($1)', [file]);
    count += 1;
  }

  return count;
}