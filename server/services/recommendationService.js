import pool from '../db/pool.js';
import { tmdbFetch } from '../utils/tmdb.js';
import { normalizeListItem } from './titleService.js';

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHED = 300;
const ROW_SIZE = 20;
const MIN_ROW = 5;
const MAX_SEED_ROWS = 2;

const MOVIE_GENRES = new Set([28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37]);
const TV_GENRES = new Set([10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10763, 10764, 10765, 10766, 10767, 10768, 37]);

const MOVIE_TO_TV = { 28: 10759, 12: 10759, 878: 10765, 14: 10765, 10752: 10768 };
const TV_TO_MOVIE = { 10759: [28, 12], 10765: [878, 14], 10768: [10752] };

const cache = new Map();

function cachedFetch(path, params = {}) {
  const key = `${path}?${new URLSearchParams(params)}`;
  const hit = cache.get(key);

  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.promise;

  const promise = tmdbFetch(path, params).catch((error) => {
    cache.delete(key);
    throw error;
  });

  cache.set(key, { promise, at: Date.now() });
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value);

  return promise;
}

function splitGenres(tmdbIds) {
  const movie = new Set();
  const tv = new Set();

  for (const id of tmdbIds) {
    if (MOVIE_GENRES.has(id)) movie.add(id);
    if (TV_GENRES.has(id)) tv.add(id);
    if (MOVIE_TO_TV[id]) tv.add(MOVIE_TO_TV[id]);
    for (const equivalent of TV_TO_MOVIE[id] ?? []) movie.add(equivalent);
  }

  return { movie: [...movie], tv: [...tv] };
}

async function loadSignals(userId) {
  const [chosen, seeds, favorite, owned] = await Promise.all([
    pool.query(
      `SELECT g.tmdb_id FROM user_genres ug JOIN genres g ON g.id = ug.genre_id WHERE ug.user_id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT t.tmdb_id, t.media_type, t.title
       FROM reviews r JOIN titles t ON t.id = r.title_id
       WHERE r.user_id = $1 AND r.rating >= 8
       ORDER BY r.rating DESC, r.updated_at DESC
       LIMIT $2`,
      [userId, MAX_SEED_ROWS]
    ),
    pool.query(
      `SELECT t.tmdb_id, t.media_type, t.title
       FROM users u JOIN titles t ON t.id = u.favorite_title_id
       WHERE u.id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT t.media_type, t.tmdb_id FROM watchlist w JOIN titles t ON t.id = w.title_id WHERE w.user_id = $1
       UNION
       SELECT t.media_type, t.tmdb_id FROM reviews r JOIN titles t ON t.id = r.title_id WHERE r.user_id = $1`,
      [userId]
    ),
  ]);

  let genres = chosen.rows.map((row) => row.tmdb_id);
  let genreSource = 'chosen';

  if (genres.length === 0) {
    const inferred = await pool.query(
      `SELECT g.tmdb_id, COUNT(*) AS uses
       FROM title_genres tg
       JOIN genres g ON g.id = tg.genre_id
       WHERE tg.title_id IN (
         SELECT title_id FROM reviews WHERE user_id = $1 AND rating >= 7
         UNION
         SELECT title_id FROM watchlist WHERE user_id = $1
       )
       GROUP BY g.tmdb_id
       ORDER BY uses DESC
       LIMIT 3`,
      [userId]
    );
    genres = inferred.rows.map((row) => row.tmdb_id);
    genreSource = 'activity';
  }

  const toSeed = (row, reason) => ({
    tmdbId: row.tmdb_id,
    mediaType: row.media_type,
    title: row.title,
    reason,
  });

  return {
    genres,
    genreSource,
    seeds: seeds.rows.map((row) => toSeed(row, 'rated')),
    favorite: favorite.rows[0] ? toSeed(favorite.rows[0], 'favorite') : null,
    excluded: new Set(owned.rows.map((row) => `${row.media_type}:${row.tmdb_id}`)),
  };
}

function keep(items, excluded, extraSkip = new Set()) {
  const seen = new Set();
  const result = [];

  for (const item of items) {
    const key = `${item.mediaType}:${item.tmdbId}`;
    if (!item.posterPath || excluded.has(key) || extraSkip.has(key) || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length === ROW_SIZE) break;
  }

  return result;
}

function interleave(first, second) {
  const result = [];
  for (let i = 0; i < Math.max(first.length, second.length); i += 1) {
    if (first[i]) result.push(first[i]);
    if (second[i]) result.push(second[i]);
  }
  return result;
}

async function pickedForYou(signals) {
  const { movie, tv } = splitGenres(signals.genres);
  if (movie.length === 0 && tv.length === 0) return null;

  const request = (mediaType, ids, minVotes) =>
    ids.length === 0
      ? Promise.resolve([])
      : cachedFetch(`/discover/${mediaType}`, {
          with_genres: ids.join('|'),
          sort_by: 'popularity.desc',
          'vote_count.gte': minVotes,
          include_adult: 'false',
        }).then((data) => data.results.map((item) => normalizeListItem(item, mediaType)));

  const [movies, series] = await Promise.all([request('movie', movie, 300), request('tv', tv, 150)]);
  const items = keep(interleave(movies, series), signals.excluded);

  return items.length >= MIN_ROW
    ? { id: 'picked', kind: 'genres', genreSource: signals.genreSource, items }
    : null;
}

async function becauseOf(seed, signals) {
  const data = await cachedFetch(`/${seed.mediaType}/${seed.tmdbId}/recommendations`);
  const items = keep(
    data.results.map((item) => normalizeListItem(item, seed.mediaType)),
    signals.excluded,
    new Set([`${seed.mediaType}:${seed.tmdbId}`])
  );

  return items.length >= MIN_ROW
    ? { id: `because-${seed.mediaType}-${seed.tmdbId}`, kind: 'because', seed, items }
    : null;
}

export async function getRecommendations(userId) {
  const signals = await loadSignals(userId);

  const seeds = [...signals.seeds];
  if (
    signals.favorite &&
    seeds.length < MAX_SEED_ROWS + 1 &&
    !seeds.some((seed) => seed.tmdbId === signals.favorite.tmdbId && seed.mediaType === signals.favorite.mediaType)
  ) {
    seeds.push(signals.favorite);
  }

  const settled = await Promise.allSettled([pickedForYou(signals), ...seeds.map((seed) => becauseOf(seed, signals))]);
  const rows = settled.filter((result) => result.status === 'fulfilled' && result.value).map((result) => result.value);

  return {
    rows,
    signals: {
      hasGenres: signals.genres.length > 0,
      hasRatings: signals.seeds.length > 0,
      hasFavorite: Boolean(signals.favorite),
    },
  };
}