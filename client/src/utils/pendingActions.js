const TITLE_KEY = /^(movie|tv):[1-9]\d{0,9}$/;
const USERNAME = /^[a-z0-9._]{3,30}$/;

export function titleKeyOf(type, id) {
  return `${type}:${id}`;
}

export function readPendingAction(value) {
  if (!value || typeof value !== 'object') return null;

  const { kind, titleKey } = value;
  if (typeof titleKey !== 'string' || !TITLE_KEY.test(titleKey)) return null;

  if (kind === 'rate') {
    return { kind, titleKey };
  }

  if (kind === 'helpful') {
    const { reviewId, authorUsername } = value;
    const validId = Number.isInteger(reviewId) && reviewId > 0 && reviewId <= 2147483647;
    const validAuthor = typeof authorUsername === 'string' && USERNAME.test(authorUsername);
    return validId && validAuthor ? { kind, titleKey, reviewId, authorUsername } : null;
  }

  return null;
}