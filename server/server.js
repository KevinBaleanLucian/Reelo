import 'dotenv/config';
import http from 'node:http';
import { checkEnv } from './config/env.js';
import app from './app.js';
import pool from './db/pool.js';
import { initSocket } from './socket/index.js';
import { deleteOldNotifications } from './services/notificationService.js';

checkEnv();

const server = http.createServer(app);
initSocket(server);

const PORT = process.env.PORT || 5001;
const DAY = 24 * 60 * 60 * 1000;

async function cleanNotifications() {
  try {
    const removed = await deleteOldNotifications();
    if (removed > 0) console.log(`Removed ${removed} old notifications`);
  } catch (error) {
    console.error('Notification cleanup failed:', error.message);
  }
}

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Database connected');
  } catch (err) {
    console.error('Could not connect to the database:', err.message);
    process.exit(1);
  }

  server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });

  cleanNotifications();
  setInterval(cleanNotifications, DAY).unref();
}

let closing = false;

async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`${signal} received, closing the server`);

  setTimeout(() => process.exit(1), 10_000).unref();

  server.close();
  server.closeIdleConnections();
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();