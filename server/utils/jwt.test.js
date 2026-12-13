import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken, verifyToken } from './jwt.js';

const SECRET = 'a-test-secret-that-is-long-enough-for-hs256';

describe('jwt', () => {
  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reads back the user id from its own tokens', () => {
    expect(verifyToken(signToken(42, '1h')).userId).toBe(42);
  });

  it('refuses tokens signed with another algorithm, even with the right secret', () => {
    const token = jwt.sign({ userId: 42 }, SECRET, { algorithm: 'HS512' });
    expect(() => verifyToken(token)).toThrow();
  });

  it('refuses tokens signed with another secret', () => {
    const token = jwt.sign({ userId: 42 }, 'some-other-secret-of-the-same-length-xx', { algorithm: 'HS256' });
    expect(() => verifyToken(token)).toThrow();
  });

  it('refuses tokens without a valid user id', () => {
    const token = jwt.sign({ userId: 'abc' }, SECRET, { algorithm: 'HS256' });
    expect(() => verifyToken(token)).toThrow('Invalid token payload');
  });

  it('refuses expired tokens', () => {
    const token = jwt.sign({ userId: 1, exp: Math.floor(Date.now() / 1000) - 10 }, SECRET, { algorithm: 'HS256' });
    expect(() => verifyToken(token)).toThrow(/expired/);
  });
});