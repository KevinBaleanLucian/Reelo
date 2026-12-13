import { describe, expect, it, vi } from 'vitest';
import { getPending, subscribe, track } from './routeLoading.js';

describe('routeLoading', () => {
  it('counts a loading page and notifies listeners', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);

    let finish;
    const loading = track(new Promise((resolve) => (finish = resolve)));

    expect(getPending()).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);

    finish('page');
    await expect(loading).resolves.toBe('page');

    expect(getPending()).toBe(0);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it('stops counting even when the page fails to load', async () => {
    await expect(track(Promise.reject(new Error('offline')))).rejects.toThrow('offline');
    expect(getPending()).toBe(0);
  });

  it('stops notifying after unsubscribing', async () => {
    const listener = vi.fn();
    subscribe(listener)();

    await track(Promise.resolve());
    expect(listener).not.toHaveBeenCalled();
  });
});