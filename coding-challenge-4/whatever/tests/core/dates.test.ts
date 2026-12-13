import { describe, expect, it } from 'vitest';
import { addDays, compare, fromEpochDay, isOnOrAfter, toEpochDay } from '../../src/core/dates.js';

describe('dates', () => {
  it('converts to and from epoch days', () => {
    expect(toEpochDay('1970-01-01')).toBe(0);
    expect(toEpochDay('2025-07-01')).toBe(20270);
    expect(fromEpochDay(20270)).toBe('2025-07-01');
    expect(fromEpochDay(-1)).toBe('1969-12-31');
  });

  it('round-trips every day across several years, leap days included', () => {
    for (let epochDay = toEpochDay('2023-12-25'); epochDay <= toEpochDay('2028-03-05'); epochDay++) {
      expect(toEpochDay(fromEpochDay(epochDay))).toBe(epochDay);
    }
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2025-06-30', 2)).toBe('2025-07-02');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2025-07-01', 0)).toBe('2025-07-01');
    expect(addDays('2025-07-01', -1)).toBe('2025-06-30');
  });

  it('compares and checks rule start dates', () => {
    expect(compare('2025-06-30', '2025-07-01')).toBeLessThan(0);
    expect(compare('2025-07-01', '2025-07-01')).toBe(0);
    expect(isOnOrAfter('2025-07-01', '2025-07-01')).toBe(true);
    expect(isOnOrAfter('2025-06-30', '2025-07-01')).toBe(false);
  });

  it('rejects malformed dates', () => {
    expect(() => toEpochDay('2025-7-1')).toThrow();
  });
});
