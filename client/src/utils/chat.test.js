import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayLabel, isSameDay, messageTime } from './chat.js';

describe('chat dates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('labels today and yesterday', () => {
    expect(dayLabel(new Date(2026, 11, 13, 0, 30))).toBe('Today');
    expect(dayLabel(new Date(2026, 11, 12, 23, 59))).toBe('Yesterday');
  });

  it('shows the day and month for older dates this year', () => {
    expect(dayLabel(new Date(2026, 11, 5, 10, 0))).toBe('5 December');
  });

  it('adds the year for dates in other years', () => {
    expect(dayLabel(new Date(2025, 0, 2, 10, 0))).toBe('2 January 2025');
  });

  it('compares days in local time, not by 24-hour distance', () => {
    expect(isSameDay(new Date(2026, 11, 13, 0, 1), new Date(2026, 11, 13, 23, 59))).toBe(true);
    expect(isSameDay(new Date(2026, 11, 13, 23, 59), new Date(2026, 11, 14, 0, 1))).toBe(false);
  });

  it('formats message times with two digits', () => {
    expect(messageTime(new Date(2026, 11, 13, 9, 5))).toBe('09:05');
  });
});