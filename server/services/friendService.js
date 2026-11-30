import pool from '../db/pool.js';
import { HttpError } from '../utils/httpError.js';

const COOLDOWN_DAYS = 7;
const PAGE_SIZE = 24;
const REQUEST_LIMIT = 50;

async function findUser(username, client = pool) {
  const result = await client.query('SELECT id FROM users WHERE username = $1', [username]);
  if (!result.rows[0]) throw new HttpError(404, 'User not found');
  return result.rows[0].id;
}

async function findRelation(client, a, b, { lock = false } = {}) {
  const result = await client.query(
    `SELECT requester_id, receiver_id, status, updated_at
     FROM friendships
     WHERE (requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1)
     ${lock ? 'FOR UPDATE' : ''}`,
    [a, b]
  );
  return result.rows[0] ?? null;
}

export function describeRelation(row, viewerId) {
  if (!row || row.status === 'declined') return 'none';
  if (row.status === 'accepted') return 'friends';
  return row.requester_id === viewerId ? 'outgoing' : 'incoming';
}

async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getRelationStatus(viewerId, otherId) {
  if (!viewerId || viewerId === otherId) return null;
  return describeRelation(await findRelation(pool, viewerId, otherId), viewerId);
}

export async function areFriends(a, b) {
  return (await getRelationStatus(a, b)) === 'friends';
}

async function trySend(userId, otherId) {
  return withTransaction(async (client) => {
    const row = await findRelation(client, userId, otherId, { lock: true });

    if (!row) {
      await client.query(
        `INSERT INTO friendships (requester_id, receiver_id, status) VALUES ($1, $2, 'pending')`,
        [userId, otherId]
      );
      return 'outgoing';
    }

    if (row.status === 'accepted') return 'friends';

    if (row.status === 'pending') {
      if (row.requester_id === userId) return 'outgoing';

      await client.query(
        `UPDATE friendships SET status = 'accepted', updated_at = NOW()
         WHERE requester_id = $1 AND receiver_id = $2`,
        [otherId, userId]
      );
      return 'friends';
    }

    if (row.requester_id === userId) {
      const waitUntil = new Date(row.updated_at).getTime() + COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
      if (Date.now() < waitUntil) {
        throw new HttpError(429, 'You can send a new request to this person later.');
      }

      await client.query(
        `UPDATE friendships SET status = 'pending', updated_at = NOW()
         WHERE requester_id = $1 AND receiver_id = $2`,
        [userId, otherId]
      );
      return 'outgoing';
    }

    await client.query('DELETE FROM friendships WHERE requester_id = $1 AND receiver_id = $2', [
      otherId,
      userId,
    ]);
    await client.query(
      `INSERT INTO friendships (requester_id, receiver_id, status) VALUES ($1, $2, 'pending')`,
      [userId, otherId]
    );
    return 'outgoing';
  });
}

export async function sendRequest(userId, username) {
  const otherId = await findUser(username);
  if (otherId === userId) throw new HttpError(400, 'You can’t add yourself as a friend');

  try {
    return await trySend(userId, otherId);
  } catch (error) {
    if (error.code === '23505') return trySend(userId, otherId);
    throw error;
  }
}

export async function acceptRequest(userId, username) {
  const otherId = await findUser(username);

  return withTransaction(async (client) => {
    const row = await findRelation(client, userId, otherId, { lock: true });

    if (row?.status === 'accepted') return 'friends';

    if (row?.status !== 'pending' || row.requester_id !== otherId) {
      throw new HttpError(404, 'There’s no friend request from this person');
    }

    await client.query(
      `UPDATE friendships SET status = 'accepted', updated_at = NOW()
       WHERE requester_id = $1 AND receiver_id = $2`,
      [otherId, userId]
    );
    return 'friends';
  });
}

export async function declineRequest(userId, username) {
  const otherId = await findUser(username);

  return withTransaction(async (client) => {
    const row = await findRelation(client, userId, otherId, { lock: true });

    if (row?.status === 'declined' && row.requester_id === otherId) return 'none';

    if (row?.status !== 'pending' || row.requester_id !== otherId) {
      throw new HttpError(404, 'There’s no friend request from this person');
    }

    await client.query(
      `UPDATE friendships SET status = 'declined', updated_at = NOW()
       WHERE requester_id = $1 AND receiver_id = $2`,
      [otherId, userId]
    );
    return 'none';
  });
}

export async function removeRelation(userId, username) {
  const otherId = await findUser(username);

  await pool.query(
    `DELETE FROM friendships
     WHERE ((requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1))
       AND (status = 'accepted' OR (status = 'pending' AND requester_id = $1))`,
    [userId, otherId]
  );

  return 'none';
}

function toPerson(row) {
  return {
    username: row.username,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url,
  };
}

export async function countFriends(userId) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count FROM friendships
     WHERE status = 'accepted' AND (requester_id = $1 OR receiver_id = $1)`,
    [userId]
  );
  return result.rows[0].count;
}

export async function listFriends(username, { page = 1 } = {}) {
  const userId = await findUser(username);

  const result = await pool.query(
    `SELECT u.username, u.first_name, u.last_name, u.avatar_url, f.updated_at AS since,
            COUNT(*) OVER () AS total
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.requester_id = $1 THEN f.receiver_id ELSE f.requester_id END
     WHERE f.status = 'accepted' AND (f.requester_id = $1 OR f.receiver_id = $1)
     ORDER BY f.updated_at DESC, u.username
     LIMIT $2 OFFSET $3`,
    [userId, PAGE_SIZE, (page - 1) * PAGE_SIZE]
  );

  let total = result.rows.length > 0 ? Number(result.rows[0].total) : 0;
  if (result.rows.length === 0 && page > 1) total = await countFriends(userId);

  return {
    page,
    totalPages: Math.ceil(total / PAGE_SIZE),
    totalResults: total,
    results: result.rows.map((row) => ({ ...toPerson(row), friendsSince: row.since })),
  };
}

export async function listRequests(userId) {
  const [incoming, outgoing] = await Promise.all([
    pool.query(
      `SELECT u.username, u.first_name, u.last_name, u.avatar_url, f.created_at
       FROM friendships f JOIN users u ON u.id = f.requester_id
       WHERE f.receiver_id = $1 AND f.status = 'pending'
       ORDER BY f.created_at DESC
       LIMIT $2`,
      [userId, REQUEST_LIMIT]
    ),
    pool.query(
      `SELECT u.username, u.first_name, u.last_name, u.avatar_url, f.created_at
       FROM friendships f JOIN users u ON u.id = f.receiver_id
       WHERE f.requester_id = $1 AND f.status = 'pending'
       ORDER BY f.created_at DESC
       LIMIT $2`,
      [userId, REQUEST_LIMIT]
    ),
  ]);

  const toRequest = (row) => ({ ...toPerson(row), sentAt: row.created_at });

  return {
    incoming: incoming.rows.map(toRequest),
    outgoing: outgoing.rows.map(toRequest),
  };
}