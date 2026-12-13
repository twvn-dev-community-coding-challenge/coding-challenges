import { describe, expect, it } from 'vitest';
import { hasDistrict } from '../../src/core/address.js';

describe('hasDistrict', () => {
  it('is true for a real district', () => {
    expect(hasDistrict({ province: 'Hồ Chí Minh', district: 'Quận 1' })).toBe(true);
  });

  it.each([
    ['missing', { province: 'Hồ Chí Minh' }],
    ['null', { province: 'Hồ Chí Minh', district: null }],
    ['empty', { province: 'Hồ Chí Minh', district: '' }],
    ['only spaces', { province: 'Hồ Chí Minh', district: '   ' }],
  ])('is false when the district is %s', (_label, address) => {
    expect(hasDistrict(address)).toBe(false);
  });
});
