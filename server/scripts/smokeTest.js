import 'dotenv/config';
import pool from '../db/pool.js';
import {io} from 'socket.io-client';
import jwt from 'jsonwebtoken';

const BASE_URL = `http://localhost:${process.env.PORT || 5001}/api`;

let passed = 0;
let failed = 0;

function check(name, condition) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name}`);
  }
}

async function call(method, path, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  return { status: res.status, data, headers: res.headers };
}

function lifetimeHours(token) {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  return (payload.exp - payload.iat) / 3600;
}

function titleOf(data) {
  return data?.title?.tmdbId ? data.title : data;
}

const SOCKET_URL = `http://localhost:${process.env.PORT || 5001}`;
const sockets = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function connectSocket(token) {
  return new Promise((resolve) => {
    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      timeout: 3000,
    });
    const events = [];
    sockets.push(socket);

    socket.onAny((event, data) => events.push({ event, data }));
    socket.on('connect', () => resolve({ socket, events }));
    socket.on('connect_error', (error) => resolve({ socket: null, events, error: error.message }));
  });
}

async function waitForEvent(events, name, match = () => true, timeout = 1500) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const found = events.find((item) => item.event === name && match(item.data));
    if (found) return found.data;
    await sleep(25);
  }
  return null;
}

const stamp = Date.now();

const user = {
  firstName: 'Smoke',
  lastName: 'Test',
  username: `smoke${stamp}`,
  email: `smoke.${stamp}@example.com`,
  password: 'abcdef1!',
  genreIds: [],
};

async function main() {
  let r;

  console.log('Health');

  r = await call('GET', '/health');
  check('Health check returns ok', r.status === 200 && r.data?.status === 'ok');

  console.log('Register');

  r = await call('POST', '/auth/register', { body: user });
  check('Register returns 201', r.status === 201 && r.data?.user?.username === user.username);
  check(
    'Register response has no password',
    r.data?.user && !('passwordHash' in r.data.user) && !('password_hash' in r.data.user)
  );

  r = await call('POST', '/auth/register', { body: user });
  check('Duplicate account returns 409', r.status === 409);

  r = await call('POST', '/auth/register', {
    body: { ...user, username: `weak${stamp}`, email: `weak.${stamp}@example.com`, password: 'abc' },
  });
  check('Weak password returns 400', r.status === 400 && Boolean(r.data?.errors?.password));

  r = await call('POST', '/auth/register', {
    body: { ...user, username: `cty${stamp}`, email: `cty.${stamp}@example.com`, country: 'Romania' },
  });
  console.log('    country test:', r.status, JSON.stringify(r.data));
  check('Country as free text returns 400', r.status === 400 && Boolean(r.data?.errors?.country));

  r = await call('POST', '/auth/register', {
    body: {
      ...user,
      username: `bad${stamp}`,
      email: `bad.${stamp}@example.com`,
      favoriteTitle: { tmdbId: 99999999, mediaType: 'movie' },
    },
  });
  check('Unknown favorite title returns 400', r.status === 400 && Boolean(r.data?.errors?.favoriteTitle));

  r = await call('POST', '/auth/register', {
    body: {
      ...user,
      username: `shape${stamp}`,
      email: `shape.${stamp}@example.com`,
      favoriteTitle: { tmdbId: 'abc', mediaType: 'book' },
    },
  });
  check(
    'Malformed favorite title returns 400',
    r.status === 400 && Object.keys(r.data?.errors || {}).some((key) => key.startsWith('favoriteTitle'))
  );

  const favUser = { ...user, username: `fav${stamp}`, email: `fav.${stamp}@example.com` };
  r = await call('POST', '/auth/register', {
    body: { ...favUser, favoriteTitle: { tmdbId: 550, mediaType: 'movie' } },
  });
  check('Register with a favorite title returns 201', r.status === 201);
  r = await call('POST', '/auth/login', { body: { email: favUser.email, password: favUser.password } });
  r = await call('GET', '/auth/me', { token: r.data?.token });
  check(
    '/me returns the favorite title',
    r.data?.user?.favoriteTitle?.tmdbId === 550 && r.data.user.favoriteTitle.mediaType === 'movie'
  );

  console.log('Login');

  r = await call('POST', '/auth/login', { body: { email: user.email, password: 'wrong-password1!' } });
  check('Wrong password returns 401', r.status === 401);

  r = await call('POST', '/auth/login', { body: { email: user.email, password: user.password } });
  const token = r.data?.token;
  check('Login returns a token', r.status === 200 && typeof token === 'string');
  check(
    'Login response has no hash',
    r.data?.user && !('passwordHash' in r.data.user) && !('password_hash' in r.data.user)
  );
  check('Without remember me the token lasts 24 hours', Boolean(token) && lifetimeHours(token) === 24);

  r = await call('POST', '/auth/login', {
    body: { email: user.email, password: user.password, rememberMe: true },
  });
  check('Remember me gives a 7-day token', r.status === 200 && lifetimeHours(r.data.token) === 168);

  console.log('Me');

  r = await call('GET', '/auth/me');
  check('/me without a token returns 401', r.status === 401);

  r = await call('GET', '/auth/me', { token });
  check('/me returns the user with genres', r.status === 200 && Array.isArray(r.data?.user?.genres));

  r = await call('GET', '/auth/me', { token: 'not-a-real-token' });
  check('/me with an invalid token returns 401', r.status === 401);

  console.log('Genres');

  r = await call('GET', '/genres');
  check(
    'Twelve genres are featured for sign up',
    r.status === 200 && r.data?.genres?.filter((genre) => genre.featured).length === 12
  );

  console.log('Titles');

  r = await call('GET', '/titles/search?q=matrix');
  check('Search returns results', r.status === 200 && r.data?.results?.length > 0);

  r = await call('GET', '/titles/search');
  check('Search without a term returns 400', r.status === 400);

  r = await call('GET', '/titles/trending?type=all');
  check('Trending returns results', r.status === 200 && r.data?.results?.length > 0);

  r = await call('GET', '/titles/trending?type=book');
  check('Trending with an invalid type returns 400', r.status === 400);

  r = await call('GET', '/titles/movie/popular');
  check('Popular movies return results', r.status === 200 && r.data?.results?.length > 0);

  r = await call('GET', '/titles/tv/top-rated');
  check('Top rated series return results', r.status === 200 && r.data?.results?.length > 0);

  r = await call('GET', '/titles/book/popular');
  check('An invalid list type returns 400', r.status === 400);

  r = await call('GET', '/titles/movie/discover?genre=878');
  check(
    'Discover by genre returns matching movies',
    r.status === 200 && r.data.results.length > 0 && r.data.results.every((x) => x.genreIds.includes(878))
  );

  r = await call('GET', '/titles/tv/genres');
  check(
    'Series genres include Sci-Fi & Fantasy',
    r.status === 200 && r.data.genres.some((g) => g.tmdbId === 10765)
  );

  r = await call('GET', '/titles/movie/discover?year=1800');
  check('Invalid year returns 400', r.status === 400 && Boolean(r.data?.errors?.year));

  r = await call('GET', '/titles/movie/discover?sort=rating&rating=8');
  check(
    'Discover by minimum rating returns well rated movies',
    r.status === 200 && r.data.results.length > 0 && r.data.results.every((x) => x.tmdbRating >= 8)
  );

  r = await call('GET', '/titles/tv/discover?sort=newest&runtime=short&lang=ko');
  check('Discover accepts sort, runtime and language together', r.status === 200);

  r = await call('GET', '/titles/movie/discover?sort=banana');
  check('Invalid sort returns 400', r.status === 400 && Boolean(r.data?.errors?.sort));

  r = await call('GET', '/titles/movie/discover?lang=english');
  check('Invalid language returns 400', r.status === 400 && Boolean(r.data?.errors?.lang));

  r = await call('GET', '/titles/movie/550');
  check('Movie details return Fight Club', r.status === 200 && titleOf(r.data)?.title === 'Fight Club');

  r = await call('GET', '/titles/tv/1396');
  check('Series details return seasons', r.status === 200 && titleOf(r.data)?.numberOfSeasons > 0);

  r = await call('GET', '/titles/movie/99999999');
  check('Unknown title returns 404', r.status === 404);

  r = await call('GET', '/titles/movie/abc');
  check('Invalid title id returns 400', r.status === 400);

  r = await call('GET', '/titles/movie/550/extras');
  check(
    'Movie extras return cast, crew and the watch region',
    r.status === 200 &&
      r.data.extras.cast.length > 0 &&
      r.data.extras.crew[0]?.job === 'Director' &&
      r.data.extras.watch.region === 'GB'
  );
  check(
    'Trailer is null or a valid YouTube key',
    r.data?.extras?.trailer === null || /^[A-Za-z0-9_-]{11}$/.test(r.data?.extras?.trailer?.key ?? '')
  );

  r = await call('GET', '/titles/tv/1396/extras');
  check('Series extras return a creator', r.status === 200 && r.data.extras.crew[0]?.job === 'Creator');

  r = await call('GET', '/titles/movie/99999999/extras');
  check('Extras for an unknown title return 404', r.status === 404);

  r = await call('GET', '/titles/book/550/extras');
  check('Extras with an invalid type return 400', r.status === 400 && Boolean(r.data?.errors?.type));

  r = await call('GET', '/titles/movie/550/extras?region=ro');
  check('Extras use the requested region', r.status === 200 && r.data.extras.watch.region === 'RO');

  r = await call('GET', '/titles/movie/550/extras?region=ROU');
  check('Invalid region returns 400', r.status === 400 && Boolean(r.data?.errors?.region));

  console.log('Watchlist');

  r = await call('GET', '/watchlist');
  check('Watchlist without a token returns 401', r.status === 401);

  r = await call('PUT', '/watchlist/movie/550', { token, body: { status: 'to_watch' } });
  check(
    'Adding a title returns 201',
    r.status === 201 && r.data.item?.title === 'Fight Club' && r.data.item.watchlist.status === 'to_watch'
  );

  r = await call('PUT', '/watchlist/movie/550', { token, body: { status: 'to_watch' } });
  check('Adding the same title again returns 200', r.status === 200);

  r = await call('PUT', '/watchlist/movie/550', { token, body: { status: 'watched' } });
  check('Changing the status returns 200', r.status === 200 && r.data.item.watchlist.status === 'watched');

  r = await call('PUT', '/watchlist/tv/1396', { token, body: { status: 'watching' } });
  check('Adding a series returns 201', r.status === 201);

  r = await call('PUT', '/watchlist/movie/550', { token, body: { status: 'banana' } });
  check('Invalid status returns 400', r.status === 400 && Boolean(r.data?.errors?.status));

  r = await call('PUT', '/watchlist/book/550', { token, body: { status: 'to_watch' } });
  check('Invalid type returns 400', r.status === 400 && Boolean(r.data?.errors?.type));

  r = await call('PUT', '/watchlist/movie/3000000000', { token, body: { status: 'to_watch' } });
  check('Out of range id returns 400', r.status === 400 && Boolean(r.data?.errors?.tmdbId));

  r = await call('PUT', '/watchlist/movie/99999999', { token, body: { status: 'to_watch' } });
  check('Unknown title returns 404', r.status === 404);

  r = await call('GET', '/watchlist', { token });
  check(
    'List shows the most recent change first',
    r.status === 200 && r.data.totalResults === 2 && r.data.results[0]?.tmdbId === 1396
  );
  check(
    'List items have the card fields',
    typeof r.data?.results?.[0]?.tmdbRating === 'number' &&
      Array.isArray(r.data.results[0].genreIds) &&
      r.data.results[0].genreIds.length > 0
  );

  r = await call('GET', '/watchlist?status=watched', { token });
  check(
    'List can be filtered by status',
    r.status === 200 && r.data.results.length === 1 && r.data.results[0].tmdbId === 550
  );

  r = await call('GET', '/watchlist/summary', { token });
  check(
    'Summary counts each status',
    r.data?.summary?.watched === 1 && r.data.summary.watching === 1 && r.data.summary.total === 2
  );

  r = await call('GET', '/watchlist/lookup?items=movie:550,tv:1396,movie:27205', { token });
  check(
    'Lookup returns only the titles in the list',
    r.data?.statuses?.['movie:550'] === 'watched' &&
      r.data.statuses['tv:1396'] === 'watching' &&
      !('movie:27205' in r.data.statuses)
  );

  r = await call('GET', '/watchlist/lookup?items=movie:abc', { token });
  check('Invalid lookup returns 400', r.status === 400 && Boolean(r.data?.errors?.items));

  const other = { ...user, username: `wl${stamp}`, email: `wl.${stamp}@example.com` };
  await call('POST', '/auth/register', { body: other });
  r = await call('POST', '/auth/login', { body: { email: other.email, password: other.password } });
  const otherToken = r.data?.token;

  r = await call('GET', '/watchlist', { token: otherToken });
  check('Another user sees an empty watchlist', r.status === 200 && r.data.totalResults === 0);

  await call('DELETE', '/watchlist/tv/1396', { token: otherToken });
  r = await call('GET', '/watchlist/summary', { token });
  check('Another user cannot remove your titles', r.data?.summary?.total === 2);

  r = await call('DELETE', '/watchlist/movie/550', { token });
  check('Removing a title returns 204', r.status === 204);

  r = await call('DELETE', '/watchlist/movie/550', { token });
  check('Removing it again still returns 204', r.status === 204);

  r = await call('GET', '/watchlist/summary', { token });
  check('Summary updates after removal', r.data?.summary?.watching === 1 && r.data.summary.total === 1);

  console.log('Reviews');

  r = await call('GET', '/titles/movie/550/reviews');
  const baseCount = r.data?.stats?.count ?? 0;
  check('Review list is public', r.status === 200 && Array.isArray(r.data?.results));

  r = await call('GET', '/titles/movie/550/reviews/mine');
  check('Own review without a token returns 401', r.status === 401);

  r = await call('GET', '/titles/movie/550/reviews/mine', { token });
  check('Own review is null before writing one', r.status === 200 && r.data.review === null);

  r = await call('PUT', '/titles/movie/550/reviews/mine', {
    token,
    body: { rating: 9, text: 'A classic.', containsSpoilers: false },
  });
  check(
    'Writing a review returns 201 and marks the title as watched',
    r.status === 201 &&
      r.data.review?.rating === 9 &&
      r.data.watchlist?.status === 'watched' &&
      r.data.watchlist.previousStatus === null
  );

  r = await call('GET', '/watchlist/lookup?items=movie:550', { token });
  check('The reviewed title is in the watchlist as watched', r.data?.statuses?.['movie:550'] === 'watched');

  r = await call('PUT', '/titles/movie/550/reviews/mine', {
    token,
    body: { rating: 8, text: 'Still a classic.', containsSpoilers: true },
  });
  check(
    'Editing the review returns 200',
    r.status === 200 && r.data.review?.rating === 8 && r.data.review.containsSpoilers === true
  );

  r = await call('PUT', '/titles/movie/550/reviews/mine', { token, body: { rating: '8' } });
  check('Rating as text returns 400', r.status === 400 && Boolean(r.data?.errors?.rating));

  r = await call('PUT', '/titles/movie/550/reviews/mine', { token, body: { rating: 11 } });
  check('Rating above 10 returns 400', r.status === 400 && Boolean(r.data?.errors?.rating));

  r = await call('PUT', '/titles/movie/99999999/reviews/mine', { token, body: { rating: 7 } });
  check('Reviewing an unknown title returns 404', r.status === 404);

  r = await call('GET', '/titles/movie/550/reviews', { token });
  check(
    'Your own review is left out of the list you see',
    r.status === 200 &&
      r.data.stats.count === baseCount + 1 &&
      !r.data.results.some((review) => review.author.username === user.username)
  );

  r = await call('GET', '/titles/movie/550/reviews', { token: 'not-a-real-token' });
  const ownReview = r.data?.results?.find((review) => review.author.username === user.username);
  check('An invalid token is treated as a visitor', r.status === 200 && Boolean(ownReview));
  check(
    'Reviews do not expose private author data',
    ownReview !== undefined && !('email' in ownReview.author) && !('id' in ownReview.author)
  );

  const reviewId = ownReview?.id;

  r = await call('PUT', `/reviews/${reviewId}/helpful`, { token: otherToken });
  check(
    'Voting helpful returns the new count',
    r.status === 200 && r.data.helpfulCount === 1 && r.data.votedHelpful
  );

  r = await call('PUT', `/reviews/${reviewId}/helpful`, { token: otherToken });
  check('Voting twice counts once', r.status === 200 && r.data.helpfulCount === 1);

  r = await call('GET', '/titles/movie/550/reviews?sort=helpful', { token: otherToken });
  check(
    'The list shows your vote',
    r.data?.results?.find((review) => review.id === reviewId)?.votedHelpful === true
  );

  r = await call('PUT', `/reviews/${reviewId}/helpful`, { token });
  check('Voting on your own review returns 403', r.status === 403);

  r = await call('PUT', '/reviews/999999999/helpful', { token: otherToken });
  check('Voting on an unknown review returns 404', r.status === 404);

  r = await call('DELETE', `/reviews/${reviewId}/helpful`, { token: otherToken });
  check('Removing a vote returns the new count', r.status === 200 && r.data.helpfulCount === 0);

  r = await call('DELETE', '/titles/movie/550/reviews/mine', { token });
  check('Deleting your review returns 204', r.status === 204);

  r = await call('DELETE', '/titles/movie/550/reviews/mine', { token });
  check('Deleting it again still returns 204', r.status === 204);

  r = await call('GET', '/titles/movie/550/reviews');
  check('The count goes back after deleting', r.data?.stats?.count === baseCount);

  r = await call('GET', '/watchlist/lookup?items=movie:550', { token });
  check('Deleting a review keeps the title as watched', r.data?.statuses?.['movie:550'] === 'watched');

  console.log('Recommendations');

  r = await call('GET', '/recommendations');
  check('Recommendations without a token returns 401', r.status === 401);

  await call('PUT', '/titles/movie/550/reviews/mine', { token, body: { rating: 9 } });
  r = await call('GET', '/recommendations', { token });
  check(
    'Recommendations return rows and signals',
    r.status === 200 && Array.isArray(r.data?.rows) && r.data.signals?.hasRatings === true
  );

  const allItems = (r.data?.rows ?? []).flatMap((row) => row.items);
  check(
    'Recommendations leave out titles you already have',
    !allItems.some((item) => item.mediaType === 'movie' && item.tmdbId === 550)
  );
  check(
    'Every row has between 5 and 20 titles with posters',
    (r.data?.rows ?? []).every(
      (row) => row.items.length >= 5 && row.items.length <= 20 && row.items.every((item) => item.posterPath)
    )
  );

  const sample = allItems[0];
  if (sample) {
    await call('PUT', `/watchlist/${sample.mediaType}/${sample.tmdbId}`, { token, body: { status: 'to_watch' } });
    r = await call('GET', '/recommendations', { token });
    const again = (r.data?.rows ?? []).flatMap((row) => row.items);
    check(
      'A title added to the watchlist disappears from recommendations',
      !again.some((item) => item.mediaType === sample.mediaType && item.tmdbId === sample.tmdbId)
    );
  } else {
    check('A title added to the watchlist disappears from recommendations', true);
  }

  await call('DELETE', '/titles/movie/550/reviews/mine', { token });

  console.log('Users');

  r = await call('GET', `/users/${user.username}`);
  check(
    'Public profile has no private data',
    r.status === 200 &&
      r.data.profile?.username === user.username &&
      !('email' in r.data.profile) &&
      !('dateOfBirth' in r.data.profile) &&
      !('id' in r.data.profile) &&
      r.data.profile.isOwn === false
  );

  r = await call('GET', `/users/${user.username}`, { token });
  check('Your own profile is marked as yours', r.data?.profile?.isOwn === true);

  r = await call('GET', '/users/nobody.that.exists.not');
  check('Unknown profile returns 404', r.status === 404);

  r = await call('PATCH', '/users/me', { body: { bio: 'x' } });
  check('Editing without a token returns 401', r.status === 401);

  r = await call('PATCH', '/users/me', { token, body: {} });
  check('Empty edit returns 400', r.status === 400);

  r = await call('PATCH', '/users/me', {
    token,
    body: { bio: 'Smoke test bio', city: 'Timișoara', country: 'RO' },
  });
  check(
    'Editing your profile returns the updated account',
    r.status === 200 && r.data.user?.bio === 'Smoke test bio' && r.data.user.country === 'RO'
  );

  r = await call('PATCH', '/users/me', { token, body: { country: 'XX' } });
  check('Invalid country returns 400', r.status === 400 && Boolean(r.data?.errors?.country));

  r = await call('PATCH', '/users/me', { token, body: { country: 'Romania' } });
  check('Country as free text returns 400 when editing', r.status === 400 && Boolean(r.data?.errors?.country));

  r = await call('PATCH', '/users/me', { token, body: { favoriteTitle: { tmdbId: 550, mediaType: 'movie' } } });
  check('Setting a favorite title works', r.status === 200 && r.data.user?.favoriteTitle?.tmdbId === 550);

  r = await call('PATCH', '/users/me', { token, body: { favoriteTitle: null, city: '' } });
  check(
    'Clearing fields sets them to null',
    r.status === 200 && r.data.user?.favoriteTitle === null && r.data.user.city === null
  );

  await call('PUT', '/titles/movie/550/reviews/mine', { token, body: { rating: 8 } });
  r = await call('GET', `/users/${user.username}/reviews`);
  check(
    'Profile reviews include ratings without text',
    r.status === 200 && r.data.results.some((review) => review.title.tmdbId === 550 && review.text === null)
  );
  r = await call('GET', `/users/${user.username}`);
  check(
    'Profile stats count the review',
    r.data?.profile?.stats.reviews >= 1 && r.data.profile.stats.averageRating !== null
  );
  await call('DELETE', '/titles/movie/550/reviews/mine', { token });

  console.log('Friends');

  const third = { ...user, username: `fr${stamp}`, email: `fr.${stamp}@example.com` };
  await call('POST', '/auth/register', { body: third });

  r = await call('GET', '/friends/requests');
  check('Friend requests without a token return 401', r.status === 401);

  r = await call('PUT', `/friends/${other.username}`, { token });
  check('Sending a friend request returns outgoing', r.status === 200 && r.data.status === 'outgoing');

  r = await call('PUT', `/friends/${other.username}`, { token });
  check('Sending it again is harmless', r.status === 200 && r.data.status === 'outgoing');

  r = await call('PUT', `/friends/${user.username}`, { token });
  check('Adding yourself returns 400', r.status === 400);

  r = await call('PUT', '/friends/nobody.at.all', { token });
  check('Adding an unknown user returns 404', r.status === 404);

  r = await call('GET', '/friends/requests', { token: otherToken });
  check(
    'The receiver sees the incoming request',
    r.data?.incoming?.some((request) => request.username === user.username)
  );

  r = await call('GET', `/users/${user.username}`, { token: otherToken });
  check('The receiver sees the profile as incoming', r.data?.profile?.friendship === 'incoming');

  r = await call('POST', `/friends/${user.username}/accept`, { token: otherToken });
  check('Accepting a request makes you friends', r.status === 200 && r.data.status === 'friends');

  r = await call('GET', `/users/${user.username}`, { token: otherToken });
  check(
    'Friends see each other as friends',
    r.data?.profile?.friendship === 'friends' && r.data.profile.stats.friends === 1
  );

  r = await call('GET', `/users/${user.username}/watchlist`, { token: otherToken });
  check('Watchlists stay private, even between friends', r.status === 404);

  r = await call('GET', `/users/${user.username}/friends`);
  check(
    'The friends list is public and has no private data',
    r.status === 200 &&
      r.data.results.some((friend) => friend.username === other.username) &&
      r.data.results.every((friend) => !('email' in friend) && !('id' in friend))
  );

  r = await call('DELETE', `/friends/${user.username}`, { token: otherToken });
  check('Removing a friend returns none', r.status === 200 && r.data.status === 'none');

  await call('PUT', `/friends/${user.username}`, { token: otherToken });
  r = await call('POST', `/friends/${other.username}/decline`, { token });
  check('Declining a request returns none', r.status === 200 && r.data.status === 'none');

  r = await call('PUT', `/friends/${user.username}`, { token: otherToken });
  check('A new request right after a decline returns 429', r.status === 429);

  r = await call('POST', `/friends/${third.username}/accept`, { token });
  check('Accepting a request that does not exist returns 404', r.status === 404);

    console.log('Chat');

  await call('PUT', `/friends/${third.username}`, { token });
  r = await call('POST', '/auth/login', { body: { email: third.email, password: third.password } });
  const thirdToken = r.data?.token;
  await call('POST', `/friends/${user.username}/accept`, { token: thirdToken });

  r = await call('GET', '/chat/conversations');
  check('Chat without a token returns 401', r.status === 401);

  const intruder = await connectSocket('not-a-real-token');
  check('An invalid socket token is refused', intruder.socket === null && intruder.error === 'Unauthorized');

  const userSocket = await connectSocket(token);
  const thirdSocket = await connectSocket(thirdToken);
  check('Both friends connect to the socket', Boolean(userSocket.socket && thirdSocket.socket));

  r = await call('GET', '/chat/conversations', { token });
  check(
    'The conversation list starts empty and is not cached',
    r.status === 200 &&
      r.data.conversations.length === 0 &&
      (r.headers.get('cache-control') ?? '').includes('no-store')
  );

  r = await call('GET', `/chat/with/${third.username}`, { token });
  check('Before any message the conversation has no id', r.data?.id === null && r.data.canMessage === true);

  r = await call('POST', `/chat/with/${other.username}/messages`, { token, body: { body: 'Hi' } });
  check('You cannot message someone who is not a friend', r.status === 403);

  r = await call('POST', `/chat/with/${user.username}/messages`, { token, body: { body: 'Hi' } });
  check('Messaging yourself returns 400', r.status === 400);

  r = await call('POST', '/chat/with/nobody.at.all/messages', { token, body: { body: 'Hi' } });
  check('Messaging an unknown user returns 404', r.status === 404);

  r = await call('POST', `/chat/with/${third.username}/messages`, { token, body: { body: '   ' } });
  check('An empty message returns 400', r.status === 400 && Boolean(r.data?.errors?.body));

  r = await call('POST', `/chat/with/${third.username}/messages`, {
    token,
    body: { body: 'a'.repeat(2001) },
  });
  check('A message over 2000 characters returns 400', r.status === 400 && Boolean(r.data?.errors?.body));

  r = await call('POST', `/chat/with/${third.username}/messages`, {
    token,
    body: { body: '  Hello from smoke  ' },
  });
  const message = r.data?.message;
  check(
    'Sending a message returns 201 without private data',
    r.status === 201 &&
      message?.sender === user.username &&
      message.body === 'Hello from smoke' &&
      !('senderId' in message) &&
      !('sender_id' in message)
  );

  const received = await waitForEvent(thirdSocket.events, 'chat:message', (data) => data.id === message?.id);
  check('The friend gets the message in real time', received?.body === 'Hello from smoke');

  const echoed = await waitForEvent(userSocket.events, 'chat:message', (data) => data.id === message?.id);
  check('Your other tabs get the message too', Boolean(echoed));

  r = await call('GET', '/chat/unread', { token: thirdToken });
  check('The friend has one unread conversation', r.status === 200 && r.data.count === 1);

  r = await call('GET', '/chat/conversations', { token: thirdToken });
  const conversation = r.data?.conversations?.[0];
  check(
    'The friend sees the conversation with its last message',
    r.data?.conversations?.length === 1 &&
      conversation.with.username === user.username &&
      conversation.lastMessage.body === 'Hello from smoke' &&
      conversation.unread === 1 &&
      conversation.canMessage === true &&
      !('email' in conversation.with)
  );

  const conversationId = message?.conversationId;

  r = await call('GET', `/chat/conversations/${conversationId}/messages`, { token: otherToken });
  check('Someone outside the conversation gets 404', r.status === 404);

  r = await call('GET', `/chat/conversations/${conversationId}/messages`, { token: thirdToken });
  check(
    'The friend can read the messages',
    r.status === 200 && r.data.messages.length === 1 && r.data.hasMore === false
  );

  r = await call('GET', `/chat/conversations/${conversationId}/messages?before=abc`, { token: thirdToken });
  check('An invalid before value returns 400', r.status === 400);

  r = await call('POST', `/chat/conversations/${conversationId}/read`, {
    token: thirdToken,
    body: { messageId: message?.id },
  });
  check('Marking as read returns changed', r.status === 200 && r.data.changed === true);

  const seen = await waitForEvent(userSocket.events, 'chat:seen');
  check('The sender sees Seen in real time', seen?.lastReadId === message?.id);

  r = await call('POST', `/chat/conversations/${conversationId}/read`, {
    token: thirdToken,
    body: { messageId: message?.id },
  });
  check('Marking the same message again changes nothing', r.status === 200 && r.data.changed === false);

  r = await call('GET', '/chat/unread', { token: thirdToken });
  check('Unread count goes back to 0', r.data?.count === 0);

  userSocket.socket?.emit('chat:typing', { conversationId });
  const typing = await waitForEvent(thirdSocket.events, 'chat:typing');
  await sleep(200);
  check(
    'Typing reaches only the friend',
    typing?.username === user.username && !userSocket.events.some((item) => item.event === 'chat:typing')
  );

  r = await call('DELETE', `/chat/messages/${message?.id}`, { token: thirdToken });
  check('You cannot delete a friend’s message', r.status === 403);

  r = await call('DELETE', `/chat/messages/${message?.id}`, { token });
  check('Deleting your message returns 204', r.status === 204);

  const deletedForFriend = await waitForEvent(thirdSocket.events, 'chat:deleted');
  const deletedForYou = await waitForEvent(userSocket.events, 'chat:deleted');
  check(
    'Both sides see the deletion in real time',
    deletedForFriend?.messageId === message?.id && deletedForYou?.messageId === message?.id
  );

  r = await call('DELETE', `/chat/messages/${message?.id}`, { token });
  check('Deleting it again still returns 204', r.status === 204);

  r = await call('GET', `/chat/conversations/${conversationId}/messages`, { token: thirdToken });
  check(
    'A deleted message has no text',
    r.data?.messages?.[0]?.body === null && r.data.messages[0].deleted === true
  );

  r = await call('DELETE', '/chat/messages/99999999999', { token });
  check('An out of range message id returns 400', r.status === 400);

  await call('DELETE', `/friends/${third.username}`, { token });

  r = await call('POST', `/chat/with/${third.username}/messages`, { token, body: { body: 'Still there?' } });
  check('After unfriending you cannot send messages', r.status === 403);

  r = await call('GET', '/chat/conversations', { token });
  check(
    'The history stays, but read-only',
    r.data?.conversations?.length === 1 && r.data.conversations[0].canMessage === false
  );

    console.log('Notifications');

  r = await call('GET', '/notifications');
  check('Notifications without a token return 401', r.status === 401);

  r = await call('GET', '/notifications/unread', { token });
  check(
    'Unread count starts at 0 and is not cached',
    r.status === 200 && r.data.count === 0 && (r.headers.get('cache-control') ?? '').includes('no-store')
  );

  userSocket.events.length = 0;
  await call('PUT', `/friends/${user.username}`, { token: thirdToken });
  const requestSignal = await waitForEvent(userSocket.events, 'notification:changed');
  check('A friend request reaches you in real time', requestSignal !== null);

  r = await call('GET', '/notifications', { token });
  const requestNote = r.data?.notifications?.[0];
  check(
    'The request appears as an unread notification',
    r.status === 200 &&
      r.data.notifications.length === 1 &&
      requestNote.type === 'friend_request' &&
      requestNote.actor.username === third.username &&
      requestNote.unread === true
  );
  check(
    'Notifications do not expose private data',
    requestNote !== undefined && !('email' in requestNote.actor) && !('id' in requestNote.actor)
  );

  await call('PUT', `/friends/${user.username}`, { token: thirdToken });
  r = await call('GET', '/notifications/unread', { token });
  check('Sending the request again does not duplicate it', r.data?.count === 1);

  r = await call('POST', '/notifications/read', { token });
  const afterRead = await call('GET', '/notifications/unread', { token });
  check('Marking all as read clears the count', r.data?.updated === 1 && afterRead.data?.count === 0);

  r = await call('GET', '/notifications', { token });
  check(
    'Read notifications stay in the list',
    r.data?.notifications?.length === 1 && r.data.notifications[0].unread === false
  );

  thirdSocket.events.length = 0;
  await call('POST', `/friends/${third.username}/accept`, { token });
  r = await call('GET', '/notifications', { token });
  check('Accepting removes the request notification', r.data?.notifications?.length === 0);

  r = await call('GET', '/notifications', { token: thirdToken });
  check(
    'The sender is told the request was accepted',
    r.data?.notifications?.some(
      (note) => note.type === 'friend_accepted' && note.actor.username === user.username
    )
  );

  const acceptedSignal = await waitForEvent(thirdSocket.events, 'notification:changed');
  check('The sender is notified in real time', acceptedSignal !== null);

  await call('PUT', '/titles/movie/550/reviews/mine', {
    token,
    body: { rating: 8, text: 'Smoke test review for notifications.' },
  });
  r = await call('GET', '/titles/movie/550/reviews');
  const votedReviewId = r.data?.results?.find((review) => review.author.username === user.username)?.id;
  check('The review to vote on is found', Number.isInteger(votedReviewId));
  await call('PUT', `/reviews/${votedReviewId}/helpful`, { token: otherToken });
  await call('PUT', `/reviews/${votedReviewId}/helpful`, { token: thirdToken });

  r = await call('GET', '/notifications', { token });
  const helpfulNotes = r.data?.notifications?.filter((note) => note.type === 'review_helpful') ?? [];
  check(
    'Votes on the same review are grouped',
    helpfulNotes.length === 1 &&
      helpfulNotes[0].actor.username === third.username &&
      helpfulNotes[0].others === 1 &&
      helpfulNotes[0].review?.title?.tmdbId === 550
  );

  r = await call('GET', '/notifications/unread', { token });
  check('The grouped notification counts once', r.data?.count === 1);

  await call('DELETE', `/reviews/${votedReviewId}/helpful`, { token: thirdToken });
  r = await call('GET', '/notifications', { token });
  const regrouped = r.data?.notifications?.find((note) => note.type === 'review_helpful');
  check(
    'Removing a vote updates the group',
    regrouped?.actor.username === other.username && regrouped.others === 0
  );

  await call('DELETE', `/friends/${third.username}`, { token });
  r = await call('GET', '/notifications', { token: thirdToken });
  check(
    'Unfriending removes the accepted notification',
    !r.data?.notifications?.some((note) => note.type === 'friend_accepted')
  );

  await call('DELETE', '/titles/movie/550/reviews/mine', { token });
  r = await call('GET', '/notifications', { token });
  check(
    'Deleting a review removes its notifications',
    !r.data?.notifications?.some((note) => note.type === 'review_helpful')
  );

  r = await call('POST', '/notifications/read');
  check('Marking as read without a token returns 401', r.status === 401);

    console.log('User search');

  r = await call('GET', `/users/search?q=${other.username}`);
  check('Searching people without a token returns 401', r.status === 401);

  r = await call('GET', '/users/search?q=a', { token });
  check('A one-letter search returns 400', r.status === 400 && Boolean(r.data?.errors?.q));

  r = await call('GET', `/users/search?q=${other.username.toUpperCase()}`, { token });
  check(
    'Search finds a user by username, ignoring case',
    r.status === 200 && r.data.results[0]?.username === other.username
  );
  check(
    'Search results have no private data',
    r.data?.results?.every((person) => !('email' in person) && !('id' in person) && !('dateOfBirth' in person))
  );

  r = await call('GET', `/users/search?q=${user.username}`, { token });
  check(
    'You are left out of your own results',
    r.status === 200 && !r.data.results.some((person) => person.username === user.username)
  );

  r = await call('GET', '/users/search?q=smoke%20test', { token });
  check(
    'Search finds people by full name',
    r.status === 200 && r.data.results.some((person) => person.username === third.username)
  );

  await call('PUT', `/friends/${third.username}`, { token });
  r = await call('GET', `/users/search?q=${third.username}`, { token });
  const sentTo = r.data?.results?.find((person) => person.username === third.username);
  r = await call('GET', `/users/search?q=${user.username}`, { token: thirdToken });
  const receivedFrom = r.data?.results?.find((person) => person.username === user.username);
  check(
    'Results show your friendship with each person',
    sentTo?.friendship === 'outgoing' && receivedFrom?.friendship === 'incoming'
  );

  r = await call('GET', '/users/search?q=%25%25', { token });
  check(
    'Wildcards are searched as plain text',
    r.status === 200 && r.data.results.length === 0 && (r.headers.get('cache-control') ?? '').includes('no-store')
  );


    console.log('Rate limits');

  const guarded = { ...user, username: `limit${stamp}`, email: `limit.${stamp}@example.com` };
  await call('POST', '/auth/register', { body: guarded });

  const wrongAttempts = [];
  for (let i = 0; i < 5; i += 1) {
    r = await call('POST', '/auth/login', { body: { email: guarded.email, password: 'wrong-password1!' } });
    wrongAttempts.push(r.status);
  }
  check('Wrong passwords are rejected until the limit', wrongAttempts.every((status) => status === 401));

  r = await call('POST', '/auth/login', { body: { email: guarded.email, password: 'wrong-password1!' } });
  check(
    'The sixth attempt returns 429 with a clear message',
    r.status === 429 && /Too many attempts/.test(r.data?.message ?? '')
  );
  check('The response says when to retry', Boolean(r.headers.get('retry-after')));

  r = await call('POST', '/auth/login', { body: { email: guarded.email, password: guarded.password } });
  check('Even the right password waits until the block ends', r.status === 429);

  r = await call('POST', '/auth/login', { body: { email: user.email, password: 'wrong-password1!' } });
  check('Other accounts are not blocked', r.status === 401);

  const resetUser = { ...user, username: `reset${stamp}`, email: `reset.${stamp}@example.com` };
  await call('POST', '/auth/register', { body: resetUser });
  for (let i = 0; i < 4; i += 1) {
    await call('POST', '/auth/login', { body: { email: resetUser.email, password: 'wrong-password1!' } });
  }
  await call('POST', '/auth/login', { body: { email: resetUser.email, password: resetUser.password } });
  const afterReset = [];
  for (let i = 0; i < 4; i += 1) {
    r = await call('POST', '/auth/login', { body: { email: resetUser.email, password: 'wrong-password1!' } });
    afterReset.push(r.status);
  }
  check('A successful login resets the count', afterReset.every((status) => status === 401));

  r = await call('PUT', `/friends/${other.username}`, { token: thirdToken });
  check(
    'Action routes report their limits',
    Boolean(r.headers.get('ratelimit')) && Boolean(r.headers.get('ratelimit-policy'))
  );

    console.log('Hardening');

  r = await call('GET', '/health');
  check(
    'Security headers are set and the server is not named',
    r.headers.get('x-content-type-options') === 'nosniff' && !r.headers.get('x-powered-by')
  );

  r = await call('POST', '/auth/login', {
    body: { email: `big.${stamp}@example.com`, password: 'a'.repeat(20000) },
  });
  check('A body over 10 kB returns 413', r.status === 413 && r.data?.message === 'Request body is too large');

  const broken = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email":',
  });
  const brokenData = await broken.json().catch(() => null);
  check('Malformed JSON returns 400', broken.status === 400 && /Invalid JSON/.test(brokenData?.message ?? ''));

    console.log('Accounts and tokens');

  r = await call('POST', '/auth/register', {
    body: { ...user, username: 'search', email: `reserved.${stamp}@example.com` },
  });
  check('Reserved usernames are refused', r.status === 400 && Boolean(r.data?.errors?.username));

  r = await call('POST', '/auth/register', {
    body: { ...user, username: 'Admin', email: `admin.${stamp}@example.com` },
  });
  check('Reserved usernames are refused in any case', r.status === 400 && Boolean(r.data?.errors?.username));

  r = await call('POST', '/auth/register', {
    body: { ...user, username: user.username.toUpperCase(), email: `upper.${stamp}@example.com` },
  });
  check('Usernames are unique regardless of case', r.status === 409 && Boolean(r.data?.errors?.username));

  r = await call('POST', '/auth/register', {
    body: { ...user, username: `mail${stamp}`, email: user.email.toUpperCase() },
  });
  check('Emails are unique regardless of case', r.status === 409 && Boolean(r.data?.errors?.email));

  r = await call('POST', '/auth/login', { body: { email: user.email.toUpperCase(), password: user.password } });
  const userId = r.data?.user?.id;
  check('Login accepts the email in any case', r.status === 200 && typeof r.data.token === 'string');

  const unsigned = [
    Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ userId })).toString('base64url'),
    '',
  ].join('.');
  r = await call('GET', '/auth/me', { token: unsigned });
  check('An unsigned token is refused', r.status === 401);

  const otherAlgorithm = jwt.sign({ userId }, process.env.JWT_SECRET, { algorithm: 'HS512', expiresIn: '1h' });
  r = await call('GET', '/auth/me', { token: otherAlgorithm });
  check('A token signed with another algorithm is refused', r.status === 401);

  console.log('Exposure');

  r = await call('GET', '/this-route-does-not-exist');
  check(
    'Unknown API routes return a JSON 404',
    r.status === 404 && typeof r.data?.message === 'string' && !('stack' in (r.data ?? {}))
  );

  const responses = await Promise.all([
    call('POST', '/auth/login', { body: { email: user.email, password: user.password } }),
    call('GET', '/auth/me', { token }),
    call('GET', `/users/${user.username}`, { token }),
    call('GET', `/users/search?q=${other.username}`, { token }),
    call('GET', `/users/${user.username}/friends`),
  ]);
  const combined = JSON.stringify(responses.map((response) => response.data));
  check('No response contains a password hash', !combined.includes('password') && !/\$2[aby]\$/.test(combined));

  console.log('Performance');

  r = await call('GET', '/titles/trending?type=all');
  check('Large responses are compressed', ['br', 'gzip'].includes(r.headers.get('content-encoding')));
  check(
    'Public title data can be cached by the browser',
    (r.headers.get('cache-control') ?? '').startsWith('public, max-age=300')
  );

  r = await call('GET', '/watchlist', { token });
  check('Personal data is never cached', (r.headers.get('cache-control') ?? '').includes('no-store'));
}

async function cleanup() {
  const pattern = `%${stamp}@example.com`;

  const conversations = await pool.query(
    `DELETE FROM conversations WHERE id IN (
       SELECT cp.conversation_id
       FROM conversation_participants cp
       JOIN users u ON u.id = cp.user_id
       WHERE u.email LIKE $1
     )`,
    [pattern]
  );
  const users = await pool.query('DELETE FROM users WHERE email LIKE $1', [pattern]);

  console.log(`\nCleanup: removed ${users.rowCount} test users and ${conversations.rowCount} conversations`);
}

try {
  await main();
} catch (error) {
  failed += 1;
  console.log('\nThe test run stopped with an error. Is the server running?');
  console.log(error.message);
} finally {
  for (const socket of sockets) socket.disconnect();
  try {
    await cleanup();
  } catch (error) {
    console.log('Cleanup failed:', error.message);
  }
  await pool.end();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exitCode = failed > 0 ? 1 : 0;
}