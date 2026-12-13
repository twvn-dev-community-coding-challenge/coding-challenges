import type { Address } from '../types.js';
import { normalise } from './normalise.js';

/** False for the new address format: district absent, null, empty or only spaces. */
export function hasDistrict(address: Address): boolean {
  const district = address.district;
  return typeof district === 'string' && normalise(district) !== '';
}
