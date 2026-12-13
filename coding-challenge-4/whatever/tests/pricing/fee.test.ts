import { describe, expect, it } from 'vitest';
import { baseFee, chargeableWeight } from '../../src/pricing/fee.js';
import type { FeesFile } from '../../src/types.js';
import { FEES, order } from './fixtures.js';

describe('chargeableWeight (AC-02)', () => {
  it('is the actual weight when there are no dimensions', () => {
    expect(chargeableWeight(order({ weight_g: 1500 }))).toBe(1500);
  });

  it('treats null dimensions as missing', () => {
    const o = order({ weight_g: 1500, length_cm: null, width_cm: null, height_cm: null });
    expect(chargeableWeight(o)).toBe(1500);
  });

  it('is the volume weight when that is larger', () => {
    const o = order({ weight_g: 800, length_cm: 30, width_cm: 20, height_cm: 20 });
    expect(chargeableWeight(o)).toBe(2400);
  });

  it('is the actual weight when that is larger', () => {
    const o = order({ weight_g: 5000, length_cm: 30, width_cm: 20, height_cm: 20 });
    expect(chargeableWeight(o)).toBe(5000);
  });

  it('rounds the volume weight up to a gram', () => {
    // 11 x 11 x 11 / 5 = 266.2
    const o = order({ weight_g: 1, length_cm: 11, width_cm: 11, height_cm: 11 });
    expect(chargeableWeight(o)).toBe(267);
  });
});

describe('baseFee (AC-02)', () => {
  it.each([
    [1, 12000],
    [1999, 12000],
    [2000, 12000],
    [2001, 14000],
    [2300, 14000],
    [2301, 16000],
  ])('charges every started extra block: %i g = %i', (grams, fee) => {
    expect(baseFee('SAME_PROVINCE', grams, FEES)).toBe(fee);
  });

  it('uses the fees of the lane', () => {
    expect(baseFee('LOCAL', 2001, FEES)).toBe(12000);
    expect(baseFee('SAME_REGION', 2001, FEES)).toBe(16000);
    expect(baseFee('CROSS_REGION', 2001, FEES)).toBe(18000);
  });

  it("matches the brief's 2,200 g example: first block + 3 extra blocks", () => {
    const fees: FeesFile = { ...FEES, first_block_g: 1000, extra_block_g: 500 };
    expect(baseFee('SAME_PROVINCE', 2200, fees)).toBe(12000 + 3 * 2000);
  });
});
