import pool from '../db/pool.js';
import { getTitle } from './titleService.js';
import { HttpError } from '../utils/httpError.js';
import { TmdbError } from '../utils/tmdb.js';
import { countFriends,getRelationStatus } from './friendService.js';

const PAGE_SIZE = 10;

function favoriteFromRow(row) {
  return row.fav_tmdb_id
    ? {
        tmdbId: row.fav_tmdb_id,
        mediaType: row.fav_media_type,
        title: row.fav_title,
        posterPath: row.fav_poster_path,
        backdropPath: row.fav_backdrop_path,
        releaseDate: row.fav_release_date,
      }
    : null;
}

const USER_COLUMNS = `
  u.id, u.username, u.first_name, u.last_name, u.email, u.date_of_birth,
  u.country, u.city, u.bio, u.avatar_url, u.favorite_title_id, u.created_at,
  t.tmdb_id AS fav_tmdb_id, t.media_type AS fav_media_type, t.title AS fav_title,
  t.poster_path AS fav_poster_path, t.release_date AS fav_release_date,
  t.backdrop_path AS fav_backdrop_path
`;

async function getUserGenres(userId) {
  const result = await pool.query(
    `SELECT g.id, g.tmdb_id, g.name
     FROM user_genres ug JOIN genres g ON g.id = ug.genre_id
     WHERE ug.user_id = $1
     ORDER BY g.name`,
    [userId]
  );
  return result.rows.map((row) => ({ id: row.id, tmdbId: row.tmdb_id, name: row.name }));
}

export async function getAccount(userId) {
  const result = await pool.query(
    `SELECT ${USER_COLUMNS}
     FROM users u LEFT JOIN titles t ON t.id = u.favorite_title_id
     WHERE u.id = $1`,
    [userId]
  );

  const row = result.rows[0];
  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    dateOfBirth: row.date_of_birth,
    country: row.country,
    city: row.city,
    bio: row.bio,
    avatarUrl: row.avatar_url,
    favoriteTitleId: row.favorite_title_id,
    favoriteTitle: favoriteFromRow(row),
    createdAt: row.created_at,
    genres: await getUserGenres(row.id),
  };
}

export async function getPublicProfile(username, viewerId = null) {
  const result = await pool.query(
    `SELECT ${USER_COLUMNS},
            (SELECT COUNT(*)::int FROM reviews r WHERE r.user_id = u.id) AS review_count,
            (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.user_id = u.id) AS average_rating
     FROM users u LEFT JOIN titles t ON t.id = u.favorite_title_id
     WHERE u.username = $1`,
    [username]
  );

  const row = result.rows[0];
  if (!row) throw new HttpError(404, 'Profile not found');

  const isOwn = viewerId !== null && viewerId === row.id;
  const friendship = await getRelationStatus(viewerId, row.id);

  return {
    username: row.username,
    firstName: row.first_name,
    lastName: row.last_name,
    city: row.city,
    country: row.country,
    bio: row.bio,
    avatarUrl: row.avatar_url,
    joinedAt: row.created_at,
    favoriteTitle: favoriteFromRow(row),
    genres: await getUserGenres(row.id),
    stats: {
      reviews: row.review_count,
      averageRating: row.average_rating === null ? null : Number(row.average_rating),
      friends: await countFriends(row.id),
    },
    isOwn,
    friendship,
  };
}


export async function listUserReviews(username, { page = 1 }) {
  const user = await pool.query('SELECT id FROM users WHERE username = $1', [username]);
  if (!user.rows[0]) throw new HttpError(404, 'Profile not found');

  const userId = user.rows[0].id;

  const result = await pool.query(
    `SELECT r.id, r.rating, r.review_text, r.contains_spoilers, r.created_at, r.updated_at,
            t.tmdb_id, t.media_type, t.title, t.poster_path, t.release_date,
            (SELECT COUNT(*)::int FROM review_helpful h WHERE h.review_id = r.id) AS helpful_count,
            COUNT(*) OVER () AS total
     FROM reviews r JOIN titles t ON t.id = r.title_id
     WHERE r.user_id = $1
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT $2 OFFSET $3`,
    [userId, PAGE_SIZE, (page - 1) * PAGE_SIZE]
  );

  let total = result.rows.length > 0 ? Number(result.rows[0].total) : 0;
  if (result.rows.length === 0 && page > 1) {
    const count = await pool.query('SELECT COUNT(*)::int AS total FROM reviews WHERE user_id = $1', [userId]);
    total = count.rows[0].total;
  }

  return {
    page,
    totalPages: Math.ceil(total / PAGE_SIZE),
    totalResults: total,
    results: result.rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      text: row.review_text,
      containsSpoilers: row.contains_spoilers,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      helpfulCount: row.helpful_count,
      title: {
        tmdbId: row.tmdb_id,
        mediaType: row.media_type,
        title: row.title,
        posterPath: row.poster_path,
        releaseDate: row.release_date,
      },
    })),
  };
}

const COLUMN_FOR = {
  firstName: 'first_name',
  lastName: 'last_name',
  city: 'city',
  country: 'country',
  bio: 'bio',
};

export async function updateProfile(userId, values) {
  let favoriteTitleId;

  if (values.favoriteTitle) {
    try {
      const title = await getTitle(values.favoriteTitle.tmdbId, values.favoriteTitle.mediaType);
      favoriteTitleId = title.id;
    } catch (error) {
      if (error instanceof TmdbError && error.status === 404) {
        throw Object.assign(new HttpError(400, 'Validation failed'), {
          errors: { favoriteTitle: 'We couldn’t find this title' },
        });
      }
      throw error;
    }
  } else if (values.favoriteTitle === null) {
    favoriteTitleId = null;
  }

  if (values.genreIds && values.genreIds.length > 0) {
    const found = await pool.query('SELECT id FROM genres WHERE id = ANY($1::int[])', [values.genreIds]);
    if (found.rows.length !== values.genreIds.length) {
      throw Object.assign(new HttpError(400, 'Validation failed'), {
        errors: { genreIds: 'One or more genres are invalid' },
      });
    }
  }

  const sets = [];
  const params = [];

  for (const [field, column] of Object.entries(COLUMN_FOR)) {
    if (values[field] !== undefined) {
      params.push(values[field]);
      sets.push(`${column} = $${params.length}`);
    }
  }

  if (favoriteTitleId !== undefined) {
    params.push(favoriteTitleId);
    sets.push(`favorite_title_id = $${params.length}`);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    params.push(userId);
    await client.query(
      `UPDATE users SET ${[...sets, 'updated_at = NOW()'].join(', ')} WHERE id = $${params.length}`,
      params
    );

    if (values.genreIds) {
      await client.query('DELETE FROM user_genres WHERE user_id = $1', [userId]);
      if (values.genreIds.length > 0) {
        await client.query(
          'INSERT INTO user_genres (user_id, genre_id) SELECT $1, UNNEST($2::int[])',
          [userId, values.genreIds]
        );
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return getAccount(userId);
}

const SEARCH_PAGE_SIZE = 20;
const FULL_NAME_SQL = "lower(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, ''))";

function escapeLike(text) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function relationFor(row, viewerId) {
  if (row.friend_status === 'accepted') return 'friends';
  if (row.friend_status === 'pending') return row.requester_id === viewerId ? 'outgoing' : 'incoming';
  return 'none';
}

export async function searchUsers(viewerId, query, page = 1) {
  const term = query.trim().toLowerCase();
  const escaped = escapeLike(term);

  const result = await pool.query(
    `SELECT u.username, u.first_name, u.last_name, u.avatar_url,
            f.status AS friend_status, f.requester_id,
            COUNT(*) OVER ()::int AS total
     FROM users u
     LEFT JOIN friendships f
       ON (f.requester_id = $1 AND f.receiver_id = u.id)
       OR (f.requester_id = u.id AND f.receiver_id = $1)
     WHERE u.id <> $1
       AND (lower(u.username) LIKE $2 OR ${FULL_NAME_SQL} LIKE $2)
     ORDER BY
       (lower(u.username) = $3) DESC,
       (lower(u.username) LIKE $4) DESC,
       (${FULL_NAME_SQL} LIKE $4) DESC,
       lower(u.username)
     LIMIT $5 OFFSET $6`,
    [viewerId, `%${escaped}%`, term, `${escaped}%`, SEARCH_PAGE_SIZE, (page - 1) * SEARCH_PAGE_SIZE]
  );

  const totalResults = result.rows[0]?.total ?? 0;

  return {
    results: result.rows.map((row) => ({
      username: row.username,
      firstName: row.first_name,
      lastName: row.last_name,
      avatarUrl: row.avatar_url,
      friendship: relationFor(row, viewerId),
    })),
    page,
    totalPages: Math.ceil(totalResults / SEARCH_PAGE_SIZE),
    totalResults,
  };
}