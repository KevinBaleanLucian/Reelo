import bcrypt from 'bcrypt';
import pool from '../db/pool.js';
import { signToken } from '../utils/jwt.js';
import { getTitle } from '../services/titleService.js';
import { TmdbError } from '../utils/tmdb.js';
import { getAccount } from '../services/userService.js';
import { loginAccountLimiter, loginKey } from '../middleware/rateLimits.js';

const SALT_ROUNDS = 12;

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();

function toPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    country: row.country,
    createdAt: row.created_at,
  };
}

function duplicateErrors(constraint) {
  if (constraint?.includes('email')) return { email: 'This email is already registered' };
  if (constraint?.includes('username')) return { username: 'This username is taken' };
  return undefined;
}

async function getUserGenres(userId) {
  const result = await pool.query(
    `SELECT g.id, g.tmdb_id, g.name
     FROM user_genres ug
     JOIN genres g ON g.id = ug.genre_id
     WHERE ug.user_id = $1
     ORDER BY g.name`,
    [userId]
  );
  return result.rows.map((g) => ({ id: g.id, tmdbId: g.tmdb_id, name: g.name }));
}

export async function register(req, res) {
  const { firstName, lastName, username, email, password, dateOfBirth, country, genreIds, favoriteTitle } =
    req.body;

  if (genreIds.length > 0) {
    const found = await pool.query('SELECT id FROM genres WHERE id = ANY($1::int[])', [genreIds]);

    if (found.rows.length !== genreIds.length) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: { genreIds: 'One or more genres are invalid' },
      });
    }
  }

  const existing = await pool.query(
    'SELECT email, username FROM users WHERE lower(email) = lower($1) OR lower(username) = lower($2)',
    [email, username]
  );

  if (existing.rows.length > 0) {
    const errors = {};
    for (const row of existing.rows) {
      if (sameText(row.email, email)) errors.email = 'This email is already registered';
      if (sameText(row.username, username)) errors.username = 'This username is taken';
    }
    return res.status(409).json({ message: 'Account already exists', errors });
  }

  let favoriteTitleId = null;

  if (favoriteTitle) {
    try {
      const title = await getTitle(favoriteTitle.tmdbId, favoriteTitle.mediaType);
      favoriteTitleId = title.id;
    } catch (err) {
      if (err instanceof TmdbError && err.status === 404) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: { favoriteTitle: 'We couldn’t find this title' },
        });
      }
      throw err;
    }
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO users
         (username, first_name, last_name, email, password_hash, date_of_birth, country, favorite_title_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, username, first_name, last_name, email, country, created_at`,
      [username, firstName, lastName, email, passwordHash, dateOfBirth ?? null, country || null, favoriteTitleId]
    );

    const user = result.rows[0];

    if (genreIds.length > 0) {
      await client.query(
        `INSERT INTO user_genres (user_id, genre_id)
         SELECT $1, UNNEST($2::int[])`,
        [user.id, genreIds]
      );
    }

    await client.query('COMMIT');

    return res.status(201).json({
      user: { ...toPublicUser(user), genres: await getUserGenres(user.id) },
    });
  } catch (err) {
    await client.query('ROLLBACK');

    if (err.code === '23505') {
      return res.status(409).json({ message: 'Account already exists', errors: duplicateErrors(err.constraint) });
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function login(req, res) {
  const { email, password, rememberMe } = req.body;

  const result = await pool.query(
    `SELECT id, username, first_name, last_name, email, country, created_at, password_hash
     FROM users
     WHERE lower(email) = lower($1)`,
    [email]
  );
  const user = result.rows[0];

  const passwordMatches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !passwordMatches) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = signToken(user.id, rememberMe ? process.env.JWT_EXPIRES_IN || '7d' : '1d');
  await loginAccountLimiter.resetKey(loginKey(req));

  return res.json({
    token,
    user: toPublicUser(user),
  });
}

export async function getMe(req, res) {
  const user = await getAccount(req.user.id);

  if (!user) {
    return res.status(401).json({ message: 'Invalid token' });
  }

  return res.json({ user });
}