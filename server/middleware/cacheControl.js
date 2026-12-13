export function cachePublic(maxAgeSeconds, staleSeconds = maxAgeSeconds * 2) {
  const value = `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${staleSeconds}`;
  return (req, res, next) => {
    if (req.method === 'GET') res.set('Cache-Control', value);
    next();
  };
}