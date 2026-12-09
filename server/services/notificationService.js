import pool from '../db/pool.js';

const LIST_LIMIT = 30;
const RETENTION = "interval '90 days'";

function unique(ids) {
  return [...new Set(ids)];
}

async function notifyFriendRequest(actorId, username) {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, type, actor_id)
     SELECT u.id, 'friend_request', $1 FROM users u
     WHERE u.username = $2 AND u.id <> $1
     ON CONFLICT (user_id, type, actor_id) WHERE review_id IS NULL DO NOTHING
     RETURNING user_id`,
    [actorId, username]
  );
  return result.rows.map((row) => row.user_id);
}

async function notifyFriendAccepted(actorId, username) {
  const cleared = await pool.query(
    `DELETE FROM notifications n
     USING users u
     WHERE u.username = $2
       AND n.user_id = $1 AND n.actor_id = u.id AND n.type = 'friend_request'
     RETURNING n.user_id`,
    [actorId, username]
  );

  const created = await pool.query(
    `INSERT INTO notifications (user_id, type, actor_id)
     SELECT u.id, 'friend_accepted', $1 FROM users u
     WHERE u.username = $2 AND u.id <> $1
     ON CONFLICT (user_id, type, actor_id) WHERE review_id IS NULL
     DO UPDATE SET created_at = NOW(), read_at = NULL
     RETURNING user_id`,
    [actorId, username]
  );

  return unique([...cleared.rows, ...created.rows].map((row) => row.user_id));
}

async function clearFriendRequest(actorId, username) {
  const result = await pool.query(
    `DELETE FROM notifications n
     USING users u
     WHERE u.username = $2
       AND n.user_id = $1 AND n.actor_id = u.id AND n.type = 'friend_request'
     RETURNING n.user_id`,
    [actorId, username]
  );
  return unique(result.rows.map((row) => row.user_id));
}

async function clearFriendship(actorId, username) {
  const result = await pool.query(
    `DELETE FROM notifications n
     USING users u
     WHERE u.username = $2
       AND n.type IN ('friend_request', 'friend_accepted')
       AND ((n.user_id = $1 AND n.actor_id = u.id) OR (n.user_id = u.id AND n.actor_id = $1))
     RETURNING n.user_id`,
    [actorId, username]
  );
  return unique(result.rows.map((row) => row.user_id));
}

async function notifyHelpful(voterId, reviewId) {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, type, actor_id, review_id)
     SELECT r.user_id, 'review_helpful', $1, r.id FROM reviews r
     WHERE r.id = $2 AND r.user_id <> $1
     ON CONFLICT (user_id, type, actor_id, review_id) WHERE review_id IS NOT NULL DO NOTHING
     RETURNING user_id`,
    [voterId, reviewId]
  );
  return result.rows.map((row) => row.user_id);
}

async function clearHelpful(voterId, reviewId) {
  const result = await pool.query(
    `DELETE FROM notifications
     WHERE type = 'review_helpful' AND actor_id = $1 AND review_id = $2
     RETURNING user_id`,
    [voterId, reviewId]
  );
  return unique(result.rows.map((row) => row.user_id));
}

async function safely(label, work) {
  try {
    return await work();
  } catch (error) {
    console.error(`Notification (${label}) failed:`, error.message);
    return [];
  }
}

export function afterFriendChange(action, actorId, username, status) {
  return safely(`friend ${action}`, () => {
    switch (action) {
      case 'send':
        return status === 'friends'
          ? notifyFriendAccepted(actorId, username)
          : notifyFriendRequest(actorId, username);
      case 'accept':
        return notifyFriendAccepted(actorId, username);
      case 'decline':
        return clearFriendRequest(actorId, username);
      case 'remove':
        return clearFriendship(actorId, username);
      default:
        return [];
    }
  });
}

export function afterHelpfulChange(voted, voterId, reviewId) {
  return safely('helpful', () =>
    voted ? notifyHelpful(voterId, reviewId) : clearHelpful(voterId, reviewId)
  );
}

export async function listNotifications(userId) {
  const result = await pool.query(
    `WITH groups AS (
       SELECT n.type, n.review_id,
              MAX(n.id) AS id,
              MAX(n.created_at) AS created_at,
              BOOL_OR(n.read_at IS NULL) AS unread,
              COUNT(*)::int AS actor_count,
              (ARRAY_AGG(n.actor_id ORDER BY n.created_at DESC, n.id DESC))[1] AS actor_id
       FROM notifications n
       WHERE n.user_id = $1 AND n.created_at > NOW() - ${RETENTION}
       GROUP BY n.type, n.review_id, CASE WHEN n.type = 'review_helpful' THEN NULL ELSE n.actor_id END
     )
     SELECT g.*, u.username, u.first_name, u.last_name, u.avatar_url,
            t.tmdb_id, t.media_type, t.title
     FROM groups g
     JOIN users u ON u.id = g.actor_id
     LEFT JOIN reviews r ON r.id = g.review_id
     LEFT JOIN titles t ON t.id = r.title_id
     ORDER BY g.created_at DESC, g.id DESC
     LIMIT $2`,
    [userId, LIST_LIMIT]
  );

  return result.rows.map((row) => ({
    id: row.id,
    type: row.type,
    actor: {
      username: row.username,
      firstName: row.first_name,
      lastName: row.last_name,
      avatarUrl: row.avatar_url,
    },
    others: row.actor_count - 1,
    review: row.review_id
      ? {
          id: row.review_id,
          title: { tmdbId: row.tmdb_id, mediaType: row.media_type, title: row.title },
        }
      : null,
    createdAt: row.created_at,
    unread: row.unread,
  }));
}

export async function countUnread(userId) {
  const result = await pool.query(
    `SELECT COUNT(DISTINCT
              CASE WHEN type = 'review_helpful' THEN 'review:' || review_id
                   ELSE type || ':' || actor_id END
            )::int AS count
     FROM notifications
     WHERE user_id = $1 AND read_at IS NULL AND created_at > NOW() - ${RETENTION}`,
    [userId]
  );
  return result.rows[0].count;
}

export async function markAllRead(userId) {
  const result = await pool.query(
    'UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL',
    [userId]
  );
  return result.rowCount;
}

export async function deleteOldNotifications() {
  const result = await pool.query(`DELETE FROM notifications WHERE created_at < NOW() - ${RETENTION}`);
  return result.rowCount;
}