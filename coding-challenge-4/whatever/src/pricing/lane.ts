// Owner: A (Pricing). AC-01.
import type { Lane, ResolvedAddress } from '../types.js';

/** Same province? same region? same locality? `localityKey` already holds district or ward. */
export function laneOf(from: ResolvedAddress, to: ResolvedAddress): Lane {
  if (from.province !== to.province) {
    return from.region === to.region ? 'SAME_REGION' : 'CROSS_REGION';
  }
  return from.localityKey === to.localityKey ? 'LOCAL' : 'SAME_PROVINCE';
}
