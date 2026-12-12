const RESERVED = new Set([
  'about', 'admin', 'administrator', 'api', 'auth', 'chat', 'friends', 'help',
  'login', 'logout', 'me', 'moderator', 'notifications', 'null', 'official',
  'privacy', 'profile', 'reelo', 'register', 'root', 'search', 'security',
  'settings', 'signup', 'staff', 'support', 'system', 'terms', 'undefined', 'watchlist',
]);

export function isReservedUsername(username) {
  return RESERVED.has(String(username).trim().toLowerCase());
}