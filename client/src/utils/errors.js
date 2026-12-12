export function isRateLimited(error) {
  return error?.response?.status === 429;
}

export function errorMessage(error, fallback) {
  if (isRateLimited(error)) {
    return error.response.data?.message ?? 'Too many requests. Please wait a moment and try again.';
  }
  return fallback;
}