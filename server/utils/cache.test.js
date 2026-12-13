import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCache } from './cache.js';

describe('createCache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the cached value until it expires', async () => {
    const cache = createCache();
    const load = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');

    expect(await cache.remember('trending', 1000, load)).toBe('first');
    expect(await cache.remember('trending', 1000, load)).toBe('first');

    vi.advanceTimersByTime(1001);

    expect(await cache.remember('trending', 1000, load)).toBe('second');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not keep errors', async () => {
    const cache = createCache();
    const load = vi.fn().mockRejectedValueOnce(new Error('TMDB is down')).mockResolvedValueOnce('ok');

    await expect(cache.remember('title', 1000, load)).rejects.toThrow('TMDB is down');
    expect(await cache.remember('title', 1000, load)).toBe('ok');
  });

  it('shares one request between callers that ask at the same time', async () => {
    const cache = createCache();
    let finish;
    const load = vi.fn(() => new Promise((resolve) => (finish = resolve)));

    const first = cache.remember('popular', 1000, load);
    const second = cache.remember('popular', 1000, load);
    finish('value');

    expect(await Promise.all([first, second])).toEqual(['value', 'value']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('drops the least recently used entry when it is full', () => {
    const cache = createCache({ maxEntries: 2 });

    cache.set('a', 1, 1000);
    cache.set('b', 2, 1000);
    cache.get('a');
    cache.set('c', 3, 1000);

    expect(cache.get('a')).toBe(1);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
  });
});