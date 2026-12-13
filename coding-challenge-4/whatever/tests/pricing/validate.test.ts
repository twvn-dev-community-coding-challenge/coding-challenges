import { describe, expect, it } from 'vitest';
import { validateInput } from '../../src/pricing/validate.js';
import type { Address, Order } from '../../src/types.js';
import { dataSet, order } from './fixtures.js';

// First fuel board 2025-06-10, merger 2025-07-15.
const data = dataSet();
const check = (overrides: Partial<Order> = {}) => validateInput(order(overrides), data);

const noDistrict: Address = { province: 'Bình Dương', ward: 'Phú Cường' };
const unknown: Address = { province: 'Atlantis', district: 'Quận 1' };

describe('validateInput (AC-04)', () => {
  it('passes a good order', () => {
    expect(check()).toBeNull();
  });

  it('NO_PRICE_BOARD: only before the first fuel board', () => {
    expect(check({ created_at: '2025-06-09' })).toBe('NO_PRICE_BOARD');
    expect(check({ created_at: '2025-06-10' })).toBeNull();
  });

  it('UNKNOWN_PROVINCE: on either address', () => {
    expect(check({ from: unknown })).toBe('UNKNOWN_PROVINCE');
    expect(check({ to: unknown })).toBe('UNKNOWN_PROVINCE');
  });

  it('compares provinces by normalised name, and knows no nicknames', () => {
    expect(check({ to: { province: ' tp.  hồ chí  MINH', district: 'Quận 1' } })).toBeNull();
    expect(check({ to: { province: 'HCM', district: 'Quận 1' } })).toBe('UNKNOWN_PROVINCE');
  });

  it.each([[undefined], [null], [''], ['   ']])('MISSING_DISTRICT before the merger: %j', (district) => {
    const address = { province: 'Bình Dương', ward: 'Phú Cường', district };
    expect(check({ from: address })).toBe('MISSING_DISTRICT');
    expect(check({ to: address })).toBe('MISSING_DISTRICT');
  });

  it('needs no district from the merger date on', () => {
    expect(check({ from: noDistrict, created_at: '2025-07-14' })).toBe('MISSING_DISTRICT');
    expect(check({ from: noDistrict, created_at: '2025-07-15' })).toBeNull();
  });

  it('does not look at the ward', () => {
    expect(check({ from: { province: 'Bình Dương', district: 'Thủ Dầu Một' } })).toBeNull();
  });

  it.each([[undefined], [null], ['1500'], [true], [1.5], [0], [-1], [[1500]], [{}]])(
    'BAD_WEIGHT: %j',
    (weight_g) => {
      expect(check({ weight_g })).toBe('BAD_WEIGHT');
    },
  );

  it('reads 1500.0 as the whole number 1500', () => {
    expect(check({ weight_g: JSON.parse('1500.0') })).toBeNull();
  });

  it('accepts all three dimensions, or none, or all null', () => {
    expect(check({ length_cm: 30, width_cm: 20, height_cm: 20 })).toBeNull();
    expect(check({ length_cm: null, width_cm: null, height_cm: null })).toBeNull();
  });

  it.each([
    ['one alone', { height_cm: 20 }],
    ['two alone', { length_cm: 30, width_cm: 20 }],
    ['null beside two', { length_cm: null, width_cm: 20, height_cm: 20 }],
    ['zero', { length_cm: 0, width_cm: 20, height_cm: 20 }],
    ['negative', { length_cm: 30, width_cm: -20, height_cm: 20 }],
    ['fraction', { length_cm: 30, width_cm: 20, height_cm: 1.5 }],
    ['string', { length_cm: '30', width_cm: 20, height_cm: 20 }],
    ['false alone', { length_cm: false }],
  ])('BAD_DIMENSIONS: %s', (_name, dimensions) => {
    expect(check(dimensions)).toBe('BAD_DIMENSIONS');
  });
});

describe('the order of the checks (AC-04)', () => {
  // Every fault at once; fixing them one by one must reveal the next reason.
  const everyFault: Partial<Order> = {
    created_at: '2025-06-09',
    from: noDistrict,
    to: unknown,
    weight_g: 0,
    length_cm: 30,
  };

  it('returns the first failure', () => {
    const faults = { ...everyFault };
    expect(check(faults)).toBe('NO_PRICE_BOARD');
    faults.created_at = '2025-06-30';
    // `from` has no district and `to` is unknown: one check sees both addresses before the next runs.
    expect(check(faults)).toBe('UNKNOWN_PROVINCE');
    faults.to = { province: 'Hồ Chí Minh', district: 'Quận 1' };
    expect(check(faults)).toBe('MISSING_DISTRICT');
    faults.from = { province: 'Bình Dương', district: 'Thủ Dầu Một' };
    expect(check(faults)).toBe('BAD_WEIGHT');
    faults.weight_g = 1500;
    expect(check(faults)).toBe('BAD_DIMENSIONS');
    delete faults.length_cm;
    expect(check(faults)).toBeNull();
  });
});
