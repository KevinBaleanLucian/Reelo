import { spawn } from 'node:child_process';
import { chmod, mkdir, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const SYSTEM_CERTS = '/etc/ssl/cert.pem';
const BACKUP_DIR = process.env.BACKUP_DIR ?? path.join(os.homedir(), 'ReeloBackups');

function stamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    `${pad(date.getHours())}${pad(date.getMinutes())}`,
  ].join('-');
}

const source = process.env.DATABASE_URL;
if (!source) {
  console.error('DATABASE_URL is not set. Read it first with: read -s "DATABASE_URL?Neon connection string: "');
  process.exit(1);
}

const url = new URL(source);
url.searchParams.delete('channel_binding');
url.searchParams.set('sslmode', 'verify-full');
url.searchParams.set('sslrootcert', SYSTEM_CERTS);

await mkdir(BACKUP_DIR, { recursive: true, mode: 0o700 });
const file = path.join(BACKUP_DIR, `reelo-${stamp()}.dump`);

console.log(`Backing up ${url.hostname}/${url.pathname.slice(1)} …`);

const child = spawn(
  'pg_dump',
  ['--format=custom', '--no-owner', '--no-privileges', `--file=${file}`, `--dbname=${url}`],
  { stdio: 'inherit' }
);

child.on('error', (error) => {
  console.error(`Could not start pg_dump: ${error.message}`);
  process.exitCode = 1;
});

child.on('exit', async (code) => {
  if (code !== 0) {
    console.error(`pg_dump failed (exit code ${code}). No backup was saved.`);
    process.exitCode = 1;
    return;
  }

  await chmod(file, 0o600);
  const { size } = await stat(file);
  console.log(`Backup saved: ${file} (${(size / 1024).toFixed(1)} kB)`);
});