import 'dotenv/config';
import pool from '../db/pool.js';
import { sendMessage } from '../services/chatService.js';

const [idA, idB, countArg] = process.argv.slice(2);
const a = Number(idA);
const b = Number(idB);
const count = Number(countArg ?? 45);

if (!a || !b || !count) {
  console.log('Usage: node scripts/seedChat.js ID_A ID_B [COUNT]');
  process.exit(1);
}

try {
  const users = await pool.query('SELECT id, username FROM users WHERE id = ANY($1::int[])', [[a, b]]);
  const name = Object.fromEntries(users.rows.map((row) => [row.id, row.username]));

  const ids = [];
  for (let i = 1; i <= count; i += 1) {
    const [from, to] = i % 2 === 1 ? [a, b] : [b, a];
    const { message } = await sendMessage(from, name[to], `Seed message ${i}`);
    ids.push(message.id);
  }

  const third = Math.floor(count / 3);
  await pool.query(
    "UPDATE messages SET created_at = created_at - interval '2 days' WHERE id = ANY($1::int[])",
    [ids.slice(0, third)]
  );
  await pool.query(
    "UPDATE messages SET created_at = created_at - interval '1 day' WHERE id = ANY($1::int[])",
    [ids.slice(third, third * 2)]
  );

  console.log(`Sent ${count} messages between ${name[a]} and ${name[b]}`);
} finally {
  await pool.end();
}