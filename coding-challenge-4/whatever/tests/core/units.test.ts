import { describe, expect, it } from 'vitest';
import { kilogramsToGrams } from '../../src/core/units.js';

describe('mass units', () => {
  it('converts kilograms to grams', () => {
    expect(kilogramsToGrams(0)).toBe(0);
    expect(kilogramsToGrams(60)).toBe(60000);
    expect(kilogramsToGrams(0.5)).toBe(500);
  });

  it('rounds fractional kilograms to whole grams', () => {
    expect(kilogramsToGrams(2.01)).toBe(2010);
    expect(kilogramsToGrams(1.005)).toBe(1005);
  });
});
