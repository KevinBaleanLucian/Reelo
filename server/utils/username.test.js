import { describe, expect, it } from 'vitest';
import { isReservedUsername } from './username.js';

describe('isReservedUsername', () => {
  it('reserves route names and names that suggest authority, in any case', () => {
    expect(isReservedUsername('search')).toBe(true);
    expect(isReservedUsername('Admin')).toBe(true);
    expect(isReservedUsername('  ME  ')).toBe(true);
  });

  it('allows ordinary usernames', () => {
    expect(isReservedUsername('dianavoro2')).toBe(false);
    expect(isReservedUsername('kevlarthebig')).toBe(false);
  });

  it('only reserves exact names, not names that contain them', () => {
    expect(isReservedUsername('admin_fan')).toBe(false);
    expect(isReservedUsername('searchlight')).toBe(false);
  });
});