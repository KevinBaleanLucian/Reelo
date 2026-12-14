import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkEnv } from './env.js';

const VALID = {
  NODE_ENV: 'test',
  PORT: '5001',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'x'.repeat(40),
  DB_HOST: 'localhost',
  DB_NAME: 'movie_app',
  DB_USER: 'postgres',
  DB_PASSWORD: 'not-a-real-password',
  TMDB_API_KEY: 'not-a-real-key',
  WATCH_REGION: 'GB',
};

describe('checkEnv', () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries(VALID)) vi.stubEnv(name, value);
    vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('process.exit');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('accepts a complete configuration', () => {
    expect(() => checkEnv()).not.toThrow();
  });

  it('refuses a short JWT_SECRET', () => {
    vi.stubEnv('JWT_SECRET', 'secret123');
    expect(() => checkEnv()).toThrow('process.exit');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('JWT_SECRET'));
  });

  it('refuses a missing required variable', () => {
    vi.stubEnv('TMDB_API_KEY', '');
    expect(() => checkEnv()).toThrow('process.exit');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('TMDB_API_KEY: missing'));
  });

  it('refuses a country code that is not two capital letters', () => {
    vi.stubEnv('WATCH_REGION', 'uk');
    expect(() => checkEnv()).toThrow('process.exit');
  });

  it('accepts DATABASE_URL instead of the separate database variables', () => {
    for (const name of ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) vi.stubEnv(name, '');
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@db.example.com/reelo?sslmode=verify-full');
    expect(() => checkEnv()).not.toThrow();
  });
});