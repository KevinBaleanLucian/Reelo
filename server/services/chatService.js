import pool from '../db/pool.js';
import { areFriends } from './friendService.js';
import { HttpError } from '../utils/httpError.js';

const PAGE_SIZE = 30;
const CONVERSATION_LIMIT = 50;

function directKey(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function toMessage(row) {
  const deleted = row.deleted_at !== null;
  return {
    id: row.id,
    conversationId: row.conversation_id,
    sender: row.sender_username ?? null,
    body: deleted ? null : row.body,
    deleted,
    createdAt: row.created_at,
  };
}

function toPerson(row, prefix = '') {
  return {
    username: row[`${prefix}username`],
    firstName: row[`${prefix}first_name`],
    lastName: row[`${prefix}last_name`],
    avatarUrl: row[`${prefix}avatar_url`],
  };
}

const MESSAGE_COLUMNS = `
  m.id, m.conversation_id, m.body, m.created_at, m.deleted_at, u.username AS sender_username
`;

async function findUser(username) {
  const result = await pool.query(
    'SELECT id, username, first_name, last_name, avatar_url FROM users WHERE username = $1',
    [username]
  );
  if (!result.rows[0]) throw new HttpError(404, 'User not found');
  return result.rows[0];
}

async function requireParticipant(userId, conversationId, client = pool) {
  const result = await client.query(
    'SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
    [conversationId, userId]
  );
  if (!result.rows[0]) throw new HttpError(404, 'Conversation not found');
}

export async function getParticipantIds(conversationId) {
  const result = await pool.query(
    'SELECT user_id FROM conversation_participants WHERE conversation_id = $1',
    [conversationId]
  );
  return result.rows.map((row) => row.user_id);
}

export async function sendMessage(userId, username, body) {
  const other = await findUser(username);

  if (other.id === userId) throw new HttpError(400, 'You can’t message yourself');
  if (!(await areFriends(userId, other.id))) {
    throw new HttpError(403, 'You can only message friends');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const conversation = await client.query(
      `INSERT INTO conversations (direct_key, is_group, created_by)
       VALUES ($1, false, $2)
       ON CONFLICT (direct_key) DO UPDATE SET direct_key = EXCLUDED.direct_key
       RETURNING id`,
      [directKey(userId, other.id), userId]
    );
    const conversationId = conversation.rows[0].id;

    await client.query(
      `INSERT INTO conversation_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)
       ON CONFLICT DO NOTHING`,
      [conversationId, userId, other.id]
    );

    const inserted = await client.query(
      `INSERT INTO messages (conversation_id, sender_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, conversation_id, body, created_at, deleted_at`,
      [conversationId, userId, body]
    );
    const row = inserted.rows[0];

    await client.query('UPDATE conversations SET last_message_at = $2 WHERE id = $1', [
      conversationId,
      row.created_at,
    ]);

    await client.query(
      `UPDATE conversation_participants SET last_read_message_id = $3
       WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId, row.id]
    );

    await client.query('COMMIT');

    const sender = await pool.query('SELECT username FROM users WHERE id = $1', [userId]);

    return {
      message: toMessage({ ...row, sender_username: sender.rows[0].username }),
      participantIds: [userId, other.id],
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listConversations(userId) {
  const result = await pool.query(
    `SELECT c.id, c.last_message_at,
            u.username, u.first_name, u.last_name, u.avatar_url,
            lm.id AS last_id, lm.body AS last_body, lm.deleted_at AS last_deleted_at,
            lm.created_at AS last_created_at, su.username AS last_sender,
            (SELECT COUNT(*)::int FROM messages m
              WHERE m.conversation_id = c.id
                AND m.deleted_at IS NULL
                AND m.sender_id IS DISTINCT FROM $1
                AND m.id > COALESCE(me.last_read_message_id, 0)) AS unread,
            EXISTS (
              SELECT 1 FROM friendships f
              WHERE f.status = 'accepted'
                AND ((f.requester_id = $1 AND f.receiver_id = u.id)
                  OR (f.requester_id = u.id AND f.receiver_id = $1))
            ) AS can_message
     FROM conversation_participants me
     JOIN conversations c ON c.id = me.conversation_id AND c.is_group = false
     JOIN conversation_participants them
       ON them.conversation_id = c.id AND them.user_id <> me.user_id
     JOIN users u ON u.id = them.user_id
     LEFT JOIN LATERAL (
       SELECT m.id, m.body, m.deleted_at, m.created_at, m.sender_id
       FROM messages m WHERE m.conversation_id = c.id
       ORDER BY m.id DESC LIMIT 1
     ) lm ON true
     LEFT JOIN users su ON su.id = lm.sender_id
     WHERE me.user_id = $1 AND lm.id IS NOT NULL
     ORDER BY c.last_message_at DESC, c.id DESC
     LIMIT $2`,
    [userId, CONVERSATION_LIMIT]
  );

  return result.rows.map((row) => ({
    id: row.id,
    with: toPerson(row),
    lastMessage: {
      id: row.last_id,
      sender: row.last_sender ?? null,
      body: row.last_deleted_at ? null : row.last_body,
      deleted: row.last_deleted_at !== null,
      createdAt: row.last_created_at,
    },
    unread: row.unread,
    canMessage: row.can_message,
  }));
}

export async function getConversationWith(userId, username) {
  const other = await findUser(username);
  if (other.id === userId) throw new HttpError(400, 'You can’t message yourself');

  const result = await pool.query(
    `SELECT c.id, them.last_read_message_id AS their_last_read
     FROM conversations c
     JOIN conversation_participants them ON them.conversation_id = c.id AND them.user_id = $2
     WHERE c.direct_key = $1`,
    [directKey(userId, other.id), other.id]
  );

  return {
    id: result.rows[0]?.id ?? null,
    with: toPerson(other),
    theirLastReadId: result.rows[0]?.their_last_read ?? null,
    canMessage: await areFriends(userId, other.id),
  };
}

export async function listMessages(userId, conversationId, { before } = {}) {
  await requireParticipant(userId, conversationId);

  const result = await pool.query(
    `SELECT ${MESSAGE_COLUMNS}
     FROM messages m LEFT JOIN users u ON u.id = m.sender_id
     WHERE m.conversation_id = $1 AND ($2::int IS NULL OR m.id < $2)
     ORDER BY m.id DESC
     LIMIT $3`,
    [conversationId, before ?? null, PAGE_SIZE + 1]
  );

  const hasMore = result.rows.length > PAGE_SIZE;
  const rows = result.rows.slice(0, PAGE_SIZE).reverse();

  return { messages: rows.map(toMessage), hasMore };
}

export async function deleteMessage(userId, messageId) {
  const result = await pool.query(
    `UPDATE messages SET deleted_at = NOW()
     WHERE id = $1 AND sender_id = $2 AND deleted_at IS NULL
     RETURNING conversation_id`,
    [messageId, userId]
  );

  if (result.rows[0]) {
    const conversationId = result.rows[0].conversation_id;
    return { conversationId, messageId, participantIds: await getParticipantIds(conversationId) };
  }

  const existing = await pool.query('SELECT sender_id, deleted_at, conversation_id FROM messages WHERE id = $1', [
    messageId,
  ]);
  const row = existing.rows[0];

  if (!row) throw new HttpError(404, 'Message not found');
  if (row.sender_id !== userId) throw new HttpError(403, 'You can only delete your own messages');

  return { conversationId: row.conversation_id, messageId, participantIds: [] };
}

export async function markRead(userId, conversationId, messageId) {
  await requireParticipant(userId, conversationId);

  const result = await pool.query(
    `UPDATE conversation_participants p
     SET last_read_message_id = $3
     WHERE p.conversation_id = $1 AND p.user_id = $2
       AND EXISTS (SELECT 1 FROM messages m WHERE m.id = $3 AND m.conversation_id = $1)
       AND (p.last_read_message_id IS NULL OR p.last_read_message_id < $3)
     RETURNING last_read_message_id`,
    [conversationId, userId, messageId]
  );

  return {
    changed: result.rowCount > 0,
    lastReadId: result.rows[0]?.last_read_message_id ?? null,
    participantIds: result.rowCount > 0 ? await getParticipantIds(conversationId) : [],
  };
}

export async function countUnread(userId) {
  const result = await pool.query(
    `SELECT COUNT(DISTINCT m.conversation_id)::int AS conversations
     FROM conversation_participants me
     JOIN messages m ON m.conversation_id = me.conversation_id
     WHERE me.user_id = $1
       AND m.deleted_at IS NULL
       AND m.sender_id IS DISTINCT FROM $1
       AND m.id > COALESCE(me.last_read_message_id, 0)`,
    [userId]
  );
  return result.rows[0].conversations;
}