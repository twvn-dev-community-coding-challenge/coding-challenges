// Owner: A (Pricing). AC-02.
import type { FeesFile, Lane, Order } from '../types.js';

/** cm3 per gram of volume weight. Fixed by the brief's formula (2.2 step 2), not by a data file. */
const CM3_PER_GRAM = 5;

/** max(weight_g, volume_g), volume_g = l x w x h / 5 rounded up. Call only after validateInput. */
export function chargeableWeight(order: Order): number {
  // validateInput has checked these: the weight is a whole number, the dimensions are all there or all absent.
  const weight_g = order.weight_g as number;
  if (order.length_cm == null) return weight_g;
  const volume_cm3 = (order.length_cm as number) * (order.width_cm as number) * (order.height_cm as number);
  return Math.max(weight_g, Math.ceil(volume_cm3 / CM3_PER_GRAM));
}

/** first_block for the first block, plus per_extra_block for every started extra block. */
export function baseFee(lane: Lane, chargeable_g: number, fees: FeesFile): number {
  const { first_block, per_extra_block } = fees.lanes[lane];
  const extra_g = Math.max(0, chargeable_g - fees.first_block_g);
  return first_block + Math.ceil(extra_g / fees.extra_block_g) * per_extra_block;
}
