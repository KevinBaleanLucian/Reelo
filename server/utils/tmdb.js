import { createCache } from './cache.js';

const BASE_URL = 'https://api.themoviedb.org/3';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const cache = createCache({ maxEntries: 1000 });

export class TmdbError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'TmdbError';
    this.status = status;
  }
}

function ttlFor(path) {
  if (path.startsWith('/genre/')) return 24 * HOUR;
  if (path.startsWith('/search/')) return 10 * MINUTE;
  if (/^\/(movie|tv)\/\d+/.test(path)) return 6 * HOUR;
  return 30 * MINUTE;
}

function buildUrl(path, params) {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set('language', 'en-US');

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  }

  url.searchParams.sort();
  return url;
}

async function request(url, path) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error('TMDB_API_KEY is not set in .env');
  }

  const withKey = new URL(url);
  withKey.searchParams.set('api_key', apiKey);

  let response;
  try {
    response = await fetch(withKey, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw new TmdbError('Could not reach TMDB', 502);
  }

  if (!response.ok) {
    const status = response.status === 404 ? 404 : 502;
    throw new TmdbError(`TMDB responded with ${response.status} for ${path}`, status);
  }

  return response.json();
}

export async function tmdbFetch(path, params = {}) {
  const url = buildUrl(path, params);
  const key = url.pathname + url.search;

  const data = await cache.remember(key, ttlFor(path), () => request(url, path));
  return structuredClone(data);
}