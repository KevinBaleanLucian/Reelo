const RETRY_STATUSES = new Set([502, 503, 504]);
const DELAYS = [1000, 2000, 4000, 8000];

export const MAX_RETRY_TIME = 60_000;

export function shouldRetry(error) {
  const config = error?.config;
  if (!config) return false;
  if ((config.method ?? 'get').toLowerCase() !== 'get') return false;
  if (error.code === 'ERR_CANCELED') return false;
  if (!error.response) return true;
  return RETRY_STATUSES.has(error.response.status);
}

export function retryDelay(attempt) {
  return DELAYS[Math.min(attempt, DELAYS.length - 1)];
}