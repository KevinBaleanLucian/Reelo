import { describe, expect, it } from 'vitest';
import { retryDelay, shouldRetry } from './retry.js';

const get = { method: 'get' };

describe('shouldRetry', () => {
  it('retries a read that got no answer', () => {
    expect(shouldRetry({ config: get, code: 'ERR_NETWORK' })).toBe(true);
  });

  it('retries a read that timed out', () => {
    expect(shouldRetry({ config: get, code: 'ECONNABORTED' })).toBe(true);
  });

  it('retries while the server is not running', () => {
    for (const status of [502, 503, 504]) {
      expect(shouldRetry({ config: get, response: { status } })).toBe(true);
    }
  });

  it('does not retry real answers from the server', () => {
    for (const status of [400, 401, 404, 429, 500]) {
      expect(shouldRetry({ config: get, response: { status } })).toBe(false);
    }
  });

  it('never retries requests that change data', () => {
    for (const method of ['post', 'put', 'patch', 'delete']) {
      expect(shouldRetry({ config: { method }, code: 'ERR_NETWORK' })).toBe(false);
    }
  });

  it('does not retry cancelled requests', () => {
    expect(shouldRetry({ config: get, code: 'ERR_CANCELED' })).toBe(false);
  });
});

describe('retryDelay', () => {
  it('waits longer each time, up to 8 seconds', () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelay)).toEqual([1000, 2000, 4000, 8000, 8000, 8000]);
  });
});