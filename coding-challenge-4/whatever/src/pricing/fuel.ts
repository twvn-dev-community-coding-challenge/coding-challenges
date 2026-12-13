// Owner: A (Pricing). AC-03.
import { boardOn } from '../core/boards.js';
import type { DataSet, IsoDate, Vehicle } from '../types.js';

/** The brief's fixed units (2.2 steps 3 and 4). The percentages and references are data. */
const STEP_VND = 1000;
const ROUND_TO_VND = 1000;

/** Steps of 1,000 VND above the reference, capped, rounded down. Fuel board by order date. */
export function surcharge(base: number, vehicle: Vehicle, date: IsoDate, data: DataSet): number {
  const { fuel, surcharge_percent_per_step, cap_percent } = data.fees;
  const setting = fuel[vehicle];
  if (!setting) throw new Error(`fees.json: no fuel setting for vehicle ${vehicle}`);

  // validateInput has already rejected a date before the first board, so a miss here is bad data.
  const price = boardOn(data.fuelBoards, date)?.[setting.type];
  if (typeof price !== 'number') throw new Error(`fuel-prices.json: no ${setting.type} price on ${date}`);

  const steps = Math.max(0, Math.floor((price - setting.reference_price) / STEP_VND));
  const percent = Math.min(steps * surcharge_percent_per_step, cap_percent);
  return Math.floor((base * percent) / 100);
}

/** base + surcharge, rounded to the nearest 1,000 VND, half up. */
export function total(base: number, surcharge: number): number {
  return Math.floor((base + surcharge + ROUND_TO_VND / 2) / ROUND_TO_VND) * ROUND_TO_VND;
}
