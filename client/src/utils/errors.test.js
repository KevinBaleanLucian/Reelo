import { describe, expect, it } from 'vitest';
import { errorMessage, isRateLimited } from './errors.js';

const rateLimited = (message) => ({ response: { status: 429, data: message ? { message } : undefined } });

describe('errorMessage', () => {
  it('shows the server message for rate limits', () => {
    expect(errorMessage(rateLimited('Too many attempts. Try again in 3 minutes.'), 'Fallback')).toBe(
      'Too many attempts. Try again in 3 minutes.'
    );
  });

  it('has a default message when a rate limit has no text', () => {
    expect(errorMessage(rateLimited(), 'Fallback')).toMatch(/Too many requests/);
  });

  it('uses the fallback for other errors', () => {
    expect(errorMessage({ response: { status: 500, data: { message: 'Internal' } } }, 'Fallback')).toBe('Fallback');
  });

  it('uses the fallback when there is no response at all', () => {
    expect(errorMessage(new Error('Network Error'), 'Fallback')).toBe('Fallback');
  });
});

describe('isRateLimited', () => {
  it('is true only for 429', () => {
    expect(isRateLimited(rateLimited())).toBe(true);
    expect(isRateLimited({ response: { status: 403 } })).toBe(false);
    expect(isRateLimited(undefined)).toBe(false);
  });
});