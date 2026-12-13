import { describe, expect, it } from 'vitest';
import { personInitials, personName } from './people.js';

describe('personName', () => {
  it('joins first and last name', () => {
    expect(personName({ username: 'diana', firstName: 'Diana', lastName: 'Voroneanu' })).toBe('Diana Voroneanu');
  });

  it('works with only a first name', () => {
    expect(personName({ username: 'diana', firstName: 'Diana', lastName: null })).toBe('Diana');
  });

  it('falls back to the username', () => {
    expect(personName({ username: 'diana', firstName: null, lastName: null })).toBe('diana');
  });
});

describe('personInitials', () => {
  it('uses the first letters of the names, in capitals', () => {
    expect(personInitials({ username: 'diana', firstName: 'diana', lastName: 'voroneanu' })).toBe('DV');
  });

  it('falls back to the first letter of the username', () => {
    expect(personInitials({ username: 'kevlar', firstName: null, lastName: null })).toBe('K');
  });
});