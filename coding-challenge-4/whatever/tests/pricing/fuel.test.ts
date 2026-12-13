import { describe, expect, it } from 'vitest';
import { surcharge, total } from '../../src/pricing/fuel.js';
import { dataSet, FEES } from './fixtures.js';

/** One board with this petrol price. Reference 10,000, 4% per step, cap 10%. */
const petrol = (price: number) =>
  dataSet({ fuelBoards: [{ effective_from: '2025-01-01', petrol: price, diesel: 0 }] });

describe('surcharge (AC-03)', () => {
  it.each([
    ['below the reference', 5000, 0],
    ['at the reference', 10000, 0],
    ['just under a full step', 10999, 0],
    ['exactly one step', 11000, 4000],
    ['just under two steps', 11999, 4000],
    ['two steps', 12000, 8000],
    ['three steps, 12% capped at 10%', 13000, 10000],
    ['far above the cap', 99000, 10000],
  ])('%s', (_name, price, expected) => {
    expect(surcharge(100000, 'motorbike', '2025-06-30', petrol(price))).toBe(expected);
  });

  it('rounds down to a dong', () => {
    // 4% of 12,345 = 493.8
    expect(surcharge(12345, 'motorbike', '2025-06-30', petrol(11000))).toBe(493);
  });

  it('follows the fuel of the vehicle', () => {
    // Board of 06-20: petrol under its reference, diesel 2,500 over its own.
    expect(surcharge(100000, 'motorbike', '2025-06-20', dataSet())).toBe(0);
    expect(surcharge(100000, 'truck', '2025-06-20', dataSet())).toBe(8000);
  });

  it('uses the board in force on the order date', () => {
    expect(surcharge(100000, 'motorbike', '2025-06-19', dataSet())).toBe(4000);
    expect(surcharge(100000, 'motorbike', '2025-06-20', dataSet())).toBe(0);
  });

  it('works for a vehicle that only the data knows', () => {
    const fees = { ...FEES, fuel: { ...FEES.fuel, drone: { type: 'electricity', reference_price: 1000 } } };
    const fuelBoards = [{ effective_from: '2025-01-01', electricity: 2000 }];
    expect(surcharge(100000, 'drone', '2025-06-30', dataSet({ fees, fuelBoards }))).toBe(4000);
  });

  it('fails loudly when the data has no price, rather than quoting NaN', () => {
    expect(() => surcharge(100000, 'drone', '2025-06-30', dataSet())).toThrow(/drone/);
    expect(() => surcharge(100000, 'motorbike', '2025-01-01', dataSet())).toThrow(/petrol/);
  });
});

describe('total (AC-03)', () => {
  it.each([
    [35000, 1050, 36000],
    [35000, 499, 35000],
    [35000, 500, 36000],
    [35000, 0, 35000],
    [15000, 450, 15000],
  ])('rounds %i + %i half up to %i', (base, fuel, expected) => {
    expect(total(base, fuel)).toBe(expected);
  });
});
