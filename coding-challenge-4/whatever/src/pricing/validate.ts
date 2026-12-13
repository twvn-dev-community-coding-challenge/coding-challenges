// Owner: A (Pricing). AC-04.
import { hasDistrict } from '../core/address.js';
import { boardOn } from '../core/boards.js';
import { isOnOrAfter } from '../core/dates.js';
import { normalise } from '../core/normalise.js';
import type { Address, DataSet, Order, Reason } from '../types.js';

const isPositiveWhole = (value: unknown): boolean => Number.isInteger(value) && (value as number) > 0;

/**
 * Input checks, in this order, each on both addresses before the next runs:
 * NO_PRICE_BOARD, UNKNOWN_PROVINCE, MISSING_DISTRICT (only before the merger), BAD_WEIGHT, BAD_DIMENSIONS.
 * Returns the first failing reason, or null when the order passes.
 */
export function validateInput(order: Order, data: DataSet): Reason | null {
  const { created_at, from, to } = order;

  if (!boardOn(data.fuelBoards, created_at)) return 'NO_PRICE_BOARD';

  const isKnown = (address: Address) => data.provinceByKey.has(normalise(address.province));
  if (!isKnown(from) || !isKnown(to)) return 'UNKNOWN_PROVINCE';

  const beforeMerger = !isOnOrAfter(created_at, data.mergerDate);
  if (beforeMerger && !(hasDistrict(from) && hasDistrict(to))) return 'MISSING_DISTRICT';

  if (!isPositiveWhole(order.weight_g)) return 'BAD_WEIGHT';

  // A null dimension counts as missing: none at all is fine, some but not all three is not.
  const dimensions = [order.length_cm, order.width_cm, order.height_cm];
  if (dimensions.some((d) => d != null) && !dimensions.every(isPositiveWhole)) return 'BAD_DIMENSIONS';

  return null;
}
